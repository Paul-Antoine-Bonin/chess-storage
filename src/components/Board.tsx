import { Chess } from 'chess.js'
import type { CSSProperties } from 'react'
import { Piece } from './Piece'

const FILES = 'abcdefgh'
const SIZE = 45

const center = (square: string) => ({
  x: (FILES.indexOf(square[0]!) + 0.5) * SIZE,
  y: (8 - Number(square[1]) + 0.5) * SIZE,
})

/** Squares the pieces come from, by arrival square. Castling also moves the rook. */
function arrivals(uci: string, board: ReturnType<Chess['board']>): Map<string, string> {
  const from = uci.slice(0, 2)
  const to = uci.slice(2, 4)
  const moves = new Map([[to, from]])
  const king = board.flat().find((piece) => piece?.square === to)?.type === 'k'
  if (king && from[0] === 'e' && to[0] === 'g') moves.set(`f${to[1]}`, `h${to[1]}`)
  if (king && from[0] === 'e' && to[0] === 'c') moves.set(`d${to[1]}`, `a${to[1]}`)
  return moves
}

interface Props {
  fen: string
  /** Move drawn as an arrow, about to be played. */
  move?: string
  /** Move that led here: its pieces slide in. */
  played?: string
}

export function Board({ fen, move, played }: Props) {
  const board = new Chess(fen).board()
  const from = move?.slice(0, 2)
  const to = move?.slice(2, 4)
  const slides = played ? arrivals(played, board) : new Map<string, string>()

  return (
    <svg
      className="board"
      viewBox={`0 0 ${SIZE * 8} ${SIZE * 8}`}
      role="img"
      aria-label={move ? `Chessboard, next move ${from} to ${to}` : 'Chessboard, final position'}
    >
      {board.map((row, y) =>
        row.map((_, x) => {
          const square = `${FILES[x]}${8 - y}`
          const dark = (x + y) % 2 === 1
          return (
            <g key={square} transform={`translate(${x * SIZE} ${y * SIZE})`}>
              <rect width={SIZE} height={SIZE} className={dark ? 'dark' : 'light'} />
              {(square === from || square === to) && <rect width={SIZE} height={SIZE} className="mark" />}
              {x === 0 && <text x={2.5} y={10} className={dark ? 'on-dark' : 'on-light'}>{8 - y}</text>}
              {y === 7 && <text x={SIZE - 2.5} y={SIZE - 3} textAnchor="end" className={dark ? 'on-dark' : 'on-light'}>{FILES[x]}</text>}
            </g>
          )
        }),
      )}
      {/* The arrow goes under the pieces, so it never hides one. */}
      {from && to && <Arrow from={from} to={to} />}
      {board.flat().map(
        (piece) => {
          if (!piece) return null
          const at = center(piece.square)
          const start = slides.get(piece.square)
          const slide = start && {
            '--dx': `${center(start).x - at.x}px`,
            '--dy': `${center(start).y - at.y}px`,
          }
          return (
            // The position is part of a sliding piece's key, so each move plays once.
            <g key={slide ? `${piece.square} ${fen}` : piece.square} transform={`translate(${at.x - SIZE / 2} ${at.y - SIZE / 2})`}>
              <g className={slide ? 'slide' : undefined} style={slide as CSSProperties | undefined}>
                <Piece type={piece.type} color={piece.color} />
              </g>
            </g>
          )
        },
      )}
    </svg>
  )
}

function Arrow({ from, to }: { from: string; to: string }) {
  const a = center(from)
  const b = center(to)
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  return (
    <path
      className="arrow"
      transform={`translate(${a.x} ${a.y}) rotate(${angle})`}
      d={`M0 -2.5H${length - 14}V-8L${length} 0L${length - 14} 8V2.5H0Z`}
    />
  )
}
