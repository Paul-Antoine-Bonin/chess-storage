import type { Mapping, MappingEntry } from './types'

/** Plain code-unit comparison, descending. Never localeCompare: it depends on the machine. */
const descending = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0)

/**
 * Assigns bits to the legal moves of a position.
 *
 * Moves are sorted by descending UCI string, the first 2^k are kept, and they
 * receive the values 0, M-1, 1, M-2, 2, M-3... in that order.
 */
export function buildMapping(uciMoves: string[]): Mapping {
  const legalCount = uciMoves.length
  if (legalCount === 0) throw new RangeError('A finished position has no mapping.')

  const k = Math.floor(Math.log2(legalCount))
  const size = 2 ** k
  const entries: MappingEntry[] = [...uciMoves]
    .sort(descending)
    .slice(0, size)
    .map((uci, index) => {
      const value = index % 2 === 0 ? index / 2 : size - (index + 1) / 2
      return { uci, bits: k === 0 ? '' : value.toString(2).padStart(k, '0') }
    })

  return { legalCount, k, entries }
}
