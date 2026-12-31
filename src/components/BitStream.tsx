interface Props {
  bits: string
  bytes: Uint8Array
  /** Position of the first bit of the current move. */
  offset: number
  /** Bits carried by the current move. */
  length: number
  revealFuture: boolean
}

const BYTES_SHOWN = 8

const label = (byte: number) =>
  byte === 0x20 ? 'space' : byte > 0x20 && byte < 0x7f ? String.fromCharCode(byte) : byte.toString(16).toUpperCase().padStart(2, '0')

/** Eight bytes are 64 bits, so the message fills up like a second chessboard. */
export function BitStream({ bits, bytes, offset, length, revealFuture }: Props) {
  const lastByte = Math.ceil(bits.length / 8) - 1
  const page = Math.floor(Math.min(Math.floor(offset / 8), lastByte) / BYTES_SHOWN)
  // Keep the last bits of a move visible when it straddles two pages.
  const first = page * BYTES_SHOWN
  const straddles = offset + length > (first + BYTES_SHOWN) * 8
  const count = Math.min(BYTES_SHOWN + (straddles ? 1 : 0), lastByte - first + 1)
  const known = offset + length

  return (
    <div>
      <h3>{bytes.length > BYTES_SHOWN ? `Message, bytes ${first + 1} to ${first + count}` : 'Message, one byte per row'}</h3>
      <div className="bit-board">
        {Array.from({ length: count }, (_, i) => first + i).map((index) => {
          const isPadding = index >= bytes.length
          const visible = revealFuture || known >= (index + 1) * 8
          return (
            <div key={index} className="byte">
              {[...bits.slice(index * 8, index * 8 + 8)].map((bit, i) => {
                const at = index * 8 + i
                const state = at < offset ? 'past' : at < known ? 'current' : 'future'
                return (
                  <span key={i} className={`${state} bit-${bit}`}>
                    {state === 'future' && !revealFuture ? '·' : bit}
                  </span>
                )
              })}
              <span className="byte-label">{isPadding ? 'pad' : visible ? label(bytes[index]!) : ''}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
