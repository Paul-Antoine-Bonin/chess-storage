export interface MappingEntry {
  uci: string
  /** The value this move encodes, as exactly k binary digits. */
  bits: string
}

export interface Mapping {
  legalCount: number
  /** Bits carried by one move here: floor(log2(legalCount)). */
  k: number
  /** The 2^k kept moves, in descending UCI order. */
  entries: MappingEntry[]
}

/** One half-move, with everything needed to replay and explain it. */
export interface Step {
  fenBefore: string
  fenAfter: string
  uci: string
  san: string
  /** Bits carried by this move. Empty for a forced move. */
  bits: string
  legalCount: number
}

export type GameResult = '1-0' | '0-1' | '1/2-1/2' | '*'

export interface EncodedGame {
  steps: Step[]
  /** Moves only, without headers or result: "1. e4 Nh6". */
  movetext: string
  result: GameResult
}

export interface EncodeResult {
  bytes: Uint8Array
  games: EncodedGame[]
  pgn: string
  /** Zero bits appended to fill the last move. */
  paddingBits: number
}

export interface DecodedGame {
  steps: Step[]
}

export interface DecodeResult {
  bytes: Uint8Array
  text: string
  games: DecodedGame[]
  paddingBits: number
  /** Non-fatal remarks, ready to display. */
  warnings: string[]
}

export type CodecErrorCode =
  | 'illegal-move'
  | 'unmapped-move'
  | 'nonzero-padding'
  | 'invalid-utf8'
  | 'unreadable-pgn'
  | 'incomplete-pgn'
  | 'invalid-text'

export class CodecError extends Error {
  readonly code: CodecErrorCode

  constructor(code: CodecErrorCode, message: string) {
    super(message)
    this.name = 'CodecError'
    this.code = code
  }
}
