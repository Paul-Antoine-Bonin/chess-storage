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
  byte > 0x20 && byte < 0x7f ? String.fromCharCode(byte) : byte.toString(16).toUpperCase().padStart(2, '0')

/** The eight bytes around the current move, with its bits highlighted. */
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
      <h3>Bit stream, from byte {first + 1}</h3>
      <div className="bytes">
        {Array.from({ length: count }, (_, i) => first + i).map((index) => {
          const isPadding = index >= bytes.length
          const visible = revealFuture || known >= (index + 1) * 8
          return (
            <div key={index} className="byte">
              <span className="byte-bits">
                {[...bits.slice(index * 8, index * 8 + 8)].map((bit, i) => {
                  const at = index * 8 + i
                  const state = at < offset ? 'past' : at < known ? 'current' : 'future'
                  return (
                    <span key={i} className={state}>{state === 'future' && !revealFuture ? '·' : bit}</span>
                  )
                })}
              </span>
              <span className="byte-label">{isPadding ? 'padding' : visible ? label(bytes[index]!) : ' '}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
