import type { Color, PieceSymbol } from 'chess.js'
import type { ReactNode } from 'react'

const BASE = 'M11 39v-3l3-4h17l3 4v3z'

/** Original drawings, on a 45 x 45 square. */
const SHAPES: Record<PieceSymbol, ReactNode> = {
  p: (
    <>
      <path d="M18 20h9c0 6 3 8 4 12H14c1-4 4-6 4-12z" />
      <circle cx="22.5" cy="14.5" r="6" />
    </>
  ),
  r: <path d="M12 8h5v4h3V8h5v4h3V8h5v8l-4 3v9l2 4H14l2-4v-9l-4-3z" />,
  b: (
    <>
      <path d="M22.5 9c6 4 9 9 8 13-.6 3-3 4-3 6l1.5 4h-13l1.5-4c0-2-2.4-3-3-6-1-4 2-9 8-13z" />
      <circle cx="22.5" cy="7.5" r="2.5" />
      <path className="detail" d="M22.5 15.5v8M19 19h7" />
    </>
  ),
  n: (
    <>
      <path d="M15 32c0-7 8-8 8-14-3 1-5 4-8 5l-4-3c2-4 4-8 8-10l1-5 4 4c8 1 11 10 9 23z" />
      <circle className="eye" cx="20" cy="13.5" r="1.2" />
    </>
  ),
  q: (
    <>
      <path d="M14 32 9 14l7 8 .5-12 6 11 6-11 .5 12 7-8-5 18z" />
      <circle cx="9" cy="12.5" r="2.2" />
      <circle cx="16.5" cy="8.5" r="2.2" />
      <circle cx="28.5" cy="8.5" r="2.2" />
      <circle cx="36" cy="12.5" r="2.2" />
    </>
  ),
  k: (
    <>
      <path d="M20.8 3.5h3.4v3h3v3.2h-3V15h-3.4V9.7h-3V6.5h3z" />
      <path d="M14 32c-1-4-5-6-5-11 0-6 8-7 11-3 0-3 1-5 2.5-6 1.5 1 2.5 3 2.5 6 3-4 11-3 11 3 0 5-4 7-5 11z" />
    </>
  ),
}

export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  return (
    <g className={`piece piece-${color}`}>
      {SHAPES[type]}
      <path d={BASE} />
    </g>
  )
}
