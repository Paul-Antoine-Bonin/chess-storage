import { Chess, DEFAULT_POSITION } from 'chess.js'
import { bitsToBytes } from './bits'
import { legalMoves, type LegalMove } from './legal'
import { buildMapping } from './mapping'
import { parsePgn, type ParsedGame } from './pgn'
import { CodecError, type DecodeResult, type Step } from './types'

export function decodePgn(pgn: string): DecodeResult {
  const warnings: string[] = []
  const parsed = checkCompleteness(parsePgn(pgn), warnings)
  if (parsed.some((game) => game.hasVariations)) {
    warnings.push('Variations were ignored. Only the main line of each game was read.')
  }

  const games = parsed.map((game, index) => ({ steps: replay(game, index + 1) }))
  // Join every game before looking at padding: a byte can span two games.
  const bits = games.flatMap((game) => game.steps.map((step) => step.bits)).join('')

  const paddingBits = bits.length % 8
  const padding = bits.slice(bits.length - paddingBits)
  if (padding.includes('1')) {
    throw new CodecError(
      'nonzero-padding',
      `The last ${paddingBits} bits (${padding}) should all be zero. The PGN was changed, cut, or not made by this codec.`,
    )
  }

  const bytes = bitsToBytes(bits)
  return { bytes, text: decodeUtf8(bytes), games, paddingBits, warnings }
}

function decodeUtf8(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    throw new CodecError('invalid-utf8', 'The moves are valid, but the bytes they carry are not UTF-8 text.')
  }
}

function replay(game: ParsedGame, gameNumber: number): Step[] {
  const fen = game.headers.get('FEN')
  if (fen !== undefined && fen !== DEFAULT_POSITION) {
    throw new CodecError('unreadable-pgn', `Cannot read this PGN: game ${gameNumber} does not start from the normal position.`)
  }

  const chess = new Chess()
  return game.moves.map((written, ply) => {
    const where = `Game ${gameNumber}, move ${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? '.' : '...'} ${written}`
    const legal = legalMoves(chess)
    const candidates = findMoves(written, legal)
    if (candidates.length === 0) throw new CodecError('illegal-move', `${where}: illegal move.`)
    if (candidates.length > 1) {
      throw new CodecError('unreadable-pgn', `${where}: ambiguous move, several pieces can play it.`)
    }

    const chosen = candidates[0]!
    const mapping = buildMapping(legal.map((candidate) => candidate.uci))
    const entry = mapping.entries.find((candidate) => candidate.uci === chosen.uci)
    if (!entry) {
      throw new CodecError(
        'unmapped-move',
        `${where}: legal, but not one of the ${mapping.entries.length} moves that carry data here. This game was not made by this codec.`,
      )
    }

    const move = chess.move(chosen)
    return {
      fenBefore: move.before,
      fenAfter: move.after,
      uci: move.lan,
      san: move.san,
      bits: entry.bits,
      legalCount: mapping.legalCount,
    }
  })
}

/** Every legal move compatible with the notation, so that ambiguity is visible. */
function findMoves(written: string, legal: LegalMove[]): LegalMove[] {
  const san = written.replace(/[+#]$/, '').replace(/0/g, 'O')
  if (san.startsWith('O')) {
    const file = san === 'O-O' ? 'g' : 'c'
    return legal.filter((move) => move.piece === 'k' && move.from[0] === 'e' && move.to[0] === file)
  }

  const [, piece, file, rank, to, promotion] =
    /^([KQRBN])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBN]))?$/.exec(san)!
  return legal.filter(
    (move) =>
      move.piece === (piece ?? 'P').toLowerCase() &&
      move.to === to &&
      (!file || move.from[0] === file) &&
      (!rank || move.from[1] === rank) &&
      move.promotion === promotion?.toLowerCase(),
  )
}

/** Uses our neutral headers, when they survived, to detect cut, missing or shuffled games. */
function checkCompleteness(games: ParsedGame[], warnings: string[]): ParsedGame[] {
  const incomplete = (message: string) => new CodecError('incomplete-pgn', message)

  games.forEach((game, index) => {
    const plyCount = game.headers.get('PlyCount')
    if (plyCount && /^\d+$/.test(plyCount) && Number(plyCount) !== game.moves.length) {
      throw incomplete(`Game ${index + 1} has ${game.moves.length} half-moves, but its header announces ${plyCount}.`)
    }
  })

  const played = games.filter((game) => game.moves.length > 0)
  if (played.length === 0) return []

  const total = Number(played[0]!.headers.get('SegmentCount'))
  const verifiable = played.every((game) =>
    ['SegmentCount', 'Round', 'PlyCount'].every((name) => /^[1-9]\d*$/.test(game.headers.get(name) ?? '')),
  )
  if (!verifiable) {
    warnings.push('The control headers are missing, so there is no way to check that the games are complete and in order.')
    return games
  }

  if (played.some((game) => Number(game.headers.get('SegmentCount')) !== total)) {
    throw incomplete('These games come from different messages.')
  }
  const round = (game: ParsedGame) => Number(game.headers.get('Round'))
  const rounds = new Set(played.map(round))
  if (rounds.size < played.length) throw incomplete('The same game appears more than once.')
  if (played.some((game) => round(game) > total)) throw incomplete('A game number is higher than the announced total.')
  if (rounds.size < total) {
    const missing = Array.from({ length: Math.min(total, 10_000) }, (_, i) => i + 1).filter((n) => !rounds.has(n))
    throw incomplete(`${total - rounds.size} of ${total} games missing, starting with game ${missing[0]}.`)
  }

  const sorted = [...played].sort((a, b) => round(a) - round(b))
  if (sorted.some((game, index) => game !== played[index])) {
    warnings.push('The games were out of order. They were put back in order using their numbers.')
  }
  return sorted
}
