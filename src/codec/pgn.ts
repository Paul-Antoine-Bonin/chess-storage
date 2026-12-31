import { CodecError } from './types'

export interface ParsedGame {
  headers: Map<string, string>
  /** Main line only, as written. */
  moves: string[]
  hasVariations: boolean
}

const HEADER = /\[\s*(\w+)\s+"((?:[^"\\\r\n]|\\.)*)"\s*\]/y
const RESULT = /(?:1-0|0-1|1\/2-1\/2|\*)(?=[\s()[{;]|$)/y
const MOVE_NUMBER = /(\d+)\.+/y
const ANNOTATION = /\$\d+|[!?]+/y
const SAN =
  /(?:[O0]-[O0]-[O0]|[O0]-[O0]|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?)[+#]?(?=[\s(){};!?$]|$)/y

const unreadable = (message: string) => new CodecError('unreadable-pgn', `Cannot read this PGN: ${message}`)

/**
 * A small, strict PGN reader for one or more games.
 *
 * chess.js reads one game at a time, follows FEN headers and may guess when a
 * move is ambiguous. Here a wrong guess would silently corrupt the message.
 */
export function parsePgn(input: string): ParsedGame[] {
  const source = input.replace(/^\uFEFF/, '')
  const games: ParsedGame[] = []
  let game: ParsedGame | null = null
  let inMoves = false
  let depth = 0
  let position = 0

  const match = (pattern: RegExp) => {
    pattern.lastIndex = position
    const found = pattern.exec(source)
    if (found) position = pattern.lastIndex
    return found
  }
  const current = () => {
    if (!game) {
      game = { headers: new Map(), moves: [], hasVariations: false }
      games.push(game)
    }
    return game
  }

  while (position < source.length) {
    const char = source[position]!

    if (/\s/.test(char)) {
      position++
    } else if (char === ';' || (char === '%' && (position === 0 || source[position - 1] === '\n'))) {
      const end = source.indexOf('\n', position)
      position = end === -1 ? source.length : end
    } else if (char === '{') {
      const end = source.indexOf('}', position)
      if (end === -1) throw unreadable('a comment is never closed.')
      position = end + 1
    } else if (char === '(') {
      if (depth === 0 && current().moves.length === 0) throw unreadable('a variation starts before any move.')
      current().hasVariations = true
      depth++
      position++
    } else if (char === ')') {
      if (depth === 0) throw unreadable('unexpected ")".')
      depth--
      position++
    } else if (depth > 0) {
      // Inside a variation only the parentheses and comments matter.
      position++
    } else if (char === '[') {
      const header = match(HEADER)
      if (!header) throw unreadable('a header is malformed.')
      if (inMoves) {
        game = null
        inMoves = false
      }
      current().headers.set(header[1]!, header[2]!.replace(/\\(.)/g, '$1'))
    } else if (match(RESULT)) {
      current()
      game = null
      inMoves = false
    } else {
      const { moves } = current()
      inMoves = true
      const number = match(MOVE_NUMBER)
      if (number) {
        const expected = Math.floor(moves.length / 2) + 1
        if (Number(number[1]) !== expected) {
          throw unreadable(`found move number ${number[1]} where ${expected} was expected in game ${games.length}.`)
        }
        continue
      }
      if (match(ANNOTATION)) continue
      const san = match(SAN)
      if (!san) throw unreadable(`unexpected "${source.slice(position).split(/\s/, 1)[0]!.slice(0, 20)}".`)
      moves.push(san[0])
    }
  }

  if (depth > 0) throw unreadable('a variation is never closed.')
  return games
}
