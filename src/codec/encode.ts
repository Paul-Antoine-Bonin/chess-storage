import { Chess } from 'chess.js'
import { bytesToBits } from './bits'
import { legalMoves } from './legal'
import { buildMapping } from './mapping'
import { CodecError, type EncodedGame, type EncodeResult, type GameResult, type Step } from './types'

export const DEFAULT_MAX_PLIES = 200

export interface EncodeOptions {
  /** Longest game to produce, in half-moves. The decoder does not need to know it. */
  maxPlies?: number
}

export function encodeText(text: string, options: EncodeOptions = {}): EncodeResult {
  const bytes = new TextEncoder().encode(text)
  // TextEncoder silently replaces lone surrogates, which would break the round trip.
  if (new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes) !== text) {
    throw new CodecError('invalid-text', 'This text contains a broken character (half of an emoji, for example) that UTF-8 cannot store.')
  }
  return encodeBytes(bytes, options)
}

export function encodeBytes(bytes: Uint8Array, options: EncodeOptions = {}): EncodeResult {
  const maxPlies = options.maxPlies ?? DEFAULT_MAX_PLIES
  if (!(maxPlies >= 1)) throw new RangeError('maxPlies must be at least 1.')

  const bits = bytesToBits(bytes)
  const games: EncodedGame[] = []
  let position = 0
  let paddingBits = 0

  while (position < bits.length) {
    const chess = new Chess()
    const steps: Step[] = []

    while (position < bits.length && steps.length < maxPlies && !chess.isGameOver()) {
      const moves = legalMoves(chess)
      const { k, entries, legalCount } = buildMapping(moves.map((move) => move.uci))
      const chunk = bits.slice(position, position + k).padEnd(k, '0')
      const chosen = entries.find((entry) => entry.bits === chunk)!
      const move = chess.move(moves.find((candidate) => candidate.uci === chosen.uci)!)

      steps.push({
        fenBefore: move.before,
        fenAfter: move.after,
        uci: move.lan,
        san: move.san,
        bits: chunk,
        legalCount,
      })
      position += k
    }

    paddingBits = Math.max(0, position - bits.length)
    games.push({ steps, movetext: toMovetext(steps), result: resultOf(chess) })
  }

  const pgn = games.map((game, index) => toPgn(game, index + 1, games.length)).join('\n')
  return { bytes, games, pgn, paddingBits }
}

function resultOf(chess: Chess): GameResult {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? '0-1' : '1-0'
  return chess.isDraw() ? '1/2-1/2' : '*'
}

function toMovetext(steps: Step[]): string {
  return steps.map((step, ply) => (ply % 2 === 0 ? `${ply / 2 + 1}. ${step.san}` : step.san)).join(' ')
}

/** PlyCount and SegmentCount let the decoder notice cut or missing games. */
function toPgn(game: EncodedGame, segment: number, total: number): string {
  const headers = [
    ['Event', 'Chess Storage'],
    ['Site', '?'],
    ['Date', '????.??.??'],
    ['Round', segment],
    ['White', '?'],
    ['Black', '?'],
    ['Result', game.result],
    ['PlyCount', game.steps.length],
    ['SegmentCount', total],
  ].map(([name, value]) => `[${name} "${value}"]`)
  return `${headers.join('\n')}\n\n${wrap(`${game.movetext} ${game.result}`)}\n`
}

/** PGN export format asks for lines shorter than 80 characters. */
function wrap(text: string): string {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && line.length + 1 + word.length > 79) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  return [...lines, line].join('\n')
}
