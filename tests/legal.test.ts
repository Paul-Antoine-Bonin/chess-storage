import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { legalMoves } from '../src/codec/legal'

const expectSameMoves = (chess: Chess) => {
  const reference = chess.moves({ verbose: true }).map((m) => `${m.piece} ${m.lan}`).sort()
  expect(legalMoves(chess).map((m) => `${m.piece} ${m.uci}`).sort()).toEqual(reference)
}

it.each([
  ['castling both sides', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'],
  ['black castling', 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'],
  ['promotions, with and without capture', '1n2k3/P7/8/8/8/8/7p/4K1N1 w - - 0 1'],
  ['en passant', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'],
  ['two knights on the same square', '4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1'],
  ['check evasions', '4k3/8/8/8/8/8/4r3/4K2R w K - 0 1'],
])('matches chess.js move for move: %s', (_name, fen) => {
  expectSameMoves(new Chess(fen))
})

it('matches chess.js throughout varied games', () => {
  for (let game = 1; game <= 6; game++) {
    const chess = new Chess()
    for (let ply = 0; ply < 80 && !chess.isGameOver(); ply++) {
      expectSameMoves(chess)
      const moves = chess.moves()
      chess.move(moves[(ply * 31 + game * 17) % moves.length]!)
    }
  }
})
