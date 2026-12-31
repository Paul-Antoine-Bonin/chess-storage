import { useState } from 'react'
import { DEFAULT_MAX_PLIES, encodeText } from '../codec/encode'
import { CodecError, type EncodeResult } from '../codec/types'
import { ReplayViewer } from './ReplayViewer'

/** About three seconds of work. Beyond that the page would freeze for too long. */
const MAX_BYTES = 10_000

const format = (value: number) => value.toLocaleString('en-US')

export function EncodePanel() {
  const [text, setText] = useState('hello world!')
  const [maxPlies, setMaxPlies] = useState(String(DEFAULT_MAX_PLIES))
  const [result, setResult] = useState<EncodeResult | null>(null)
  const [error, setError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')

  const byteCount = new TextEncoder().encode(text).length

  /** The PGN on screen must always match the text and settings above it. */
  const reset = () => {
    setResult(null)
    setError('')
    setCopyStatus('')
  }

  const encode = () => {
    reset()
    const limit = Number(maxPlies)
    if (!Number.isInteger(limit) || limit < 1) {
      setError('The game length must be a whole number of at least 1 half-move.')
      return
    }
    if (byteCount > MAX_BYTES) {
      setError(`This text is ${format(byteCount)} bytes. The limit is ${format(MAX_BYTES)}, which already takes about 100 games.`)
      return
    }
    try {
      setResult(encodeText(text, { maxPlies: limit }))
    } catch (cause) {
      if (!(cause instanceof CodecError)) throw cause
      setError(cause.message)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result!.pgn)
      setCopyStatus('Copied')
    } catch {
      setCopyStatus('Copy blocked by the browser. Select the PGN and copy it by hand.')
    }
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([result!.pgn], { type: 'application/x-chess-pgn' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'chess-storage.pgn'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const plies = result?.games.reduce((sum, game) => sum + game.steps.length, 0) ?? 0
  const bits = (result?.bytes.length ?? 0) * 8

  return (
    <div className="workspace">
      <div className="column">
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            encode()
          }}
        >
          <label className="field">
            <span>Text</span>
            <textarea
              rows={5}
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                reset()
              }}
            />
          </label>
          <div className="row">
            <button type="submit" className="primary">Encode</button>
            <label className="inline-field">
              New game after
              <input
                type="number"
                min={1}
                step={1}
                value={maxPlies}
                onChange={(event) => {
                  setMaxPlies(event.target.value)
                  reset()
                }}
              />
              half-moves
            </label>
          </div>
        </form>

        {error && <p className="message error" role="alert">{error}</p>}
        {result && result.games.length === 0 && (
          <p className="message" role="status">Empty text needs no move, so the PGN is empty.</p>
        )}

        {result && result.games.length > 0 && (
          <>
            <dl className="stats">
              <div><dt>UTF-8 bytes</dt><dd>{format(result.bytes.length)}</dd></div>
              <div><dt>Bits</dt><dd>{format(bits)}</dd></div>
              <div><dt>Half-moves</dt><dd>{format(plies)}</dd></div>
              <div><dt>Games</dt><dd>{format(result.games.length)}</dd></div>
              <div><dt>Bits per half-move</dt><dd>{(bits / plies).toFixed(2)}</dd></div>
              <div><dt>PGN / text size</dt><dd>{Math.round(result.pgn.length / result.bytes.length)}x</dd></div>
            </dl>
            <label className="field">
              <span>PGN</span>
              <textarea className="mono" rows={12} readOnly value={result.pgn} />
            </label>
            <div className="row">
              <button type="button" onClick={copy}>Copy PGN</button>
              <button type="button" onClick={download}>Download .pgn</button>
              <span role="status">{copyStatus}</span>
            </div>
          </>
        )}
      </div>

      {result && result.games.length > 0 ? (
        <ReplayViewer key={result.pgn} mode="encode" games={result.games} bytes={result.bytes} />
      ) : (
        <p className="placeholder">Encode some text to replay the game and see which bits each move carries.</p>
      )}
    </div>
  )
}
