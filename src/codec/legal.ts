import type { Chess, PieceSymbol, Square } from 'chess.js'

export interface LegalMove {
  uci: string
  piece: PieceSymbol
  from: Square
  to: Square
  promotion?: PieceSymbol
}

/**
 * All legal moves with their UCI string.
 *
 * chess.moves({ verbose: true }) gives the same information, but builds two FEN
 * strings per move, which made long messages about eight times slower. Asking
 * square by square gives the origin for free; the rest is read from the SAN.
 */
export function legalMoves(chess: Chess): LegalMove[] {
  const color = chess.turn()
  const rank = color === 'w' ? '1' : '8'
  const found: LegalMove[] = []

  for (const piece of chess.board().flat()) {
    if (!piece || piece.color !== color) continue
    for (const san of chess.moves({ square: piece.square })) {
      const [, target, promoted] = /([a-h][1-8])(?:=([QRBN]))?[+#]?$/.exec(san) ?? []
      const to = (target ?? (san.startsWith('O-O-O') ? 'c' : 'g') + rank) as Square
      const promotion = promoted?.toLowerCase() as PieceSymbol | undefined
      found.push({
        uci: piece.square + to + (promotion ?? ''),
        piece: piece.type,
        from: piece.square,
        to,
        promotion,
      })
    }
  }
  return found
}
