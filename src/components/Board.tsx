import { Chess } from 'chess.js'
import { Piece } from './Piece'

const FILES = 'abcdefgh'
const SIZE = 45

const center = (square: string) => ({
  x: (FILES.indexOf(square[0]!) + 0.5) * SIZE,
  y: (8 - Number(square[1]) + 0.5) * SIZE,
})

export function Board({ fen, move }: { fen: string; move?: string }) {
  const board = new Chess(fen).board()
  const from = move?.slice(0, 2)
  const to = move?.slice(2, 4)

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
        (piece) =>
          piece && (
            <g key={piece.square} transform={`translate(${center(piece.square).x - SIZE / 2} ${center(piece.square).y - SIZE / 2})`}>
              <Piece type={piece.type} color={piece.color} />
            </g>
          ),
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
