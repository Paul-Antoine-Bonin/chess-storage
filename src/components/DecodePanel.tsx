import { useRef, useState } from 'react'
import { decodePgn } from '../codec/decode'
import { CodecError, type CodecErrorCode, type DecodeResult } from '../codec/types'
import { EmptyViewer, ReplayViewer } from './ReplayViewer'
import { Sky } from './Scenery'

const MAX_PGN_LENGTH = 300_000

const TITLES: Record<CodecErrorCode, string> = {
  'illegal-move': 'Illegal move',
  'unmapped-move': 'Move outside the mapping',
  'nonzero-padding': 'Non-zero padding',
  'invalid-utf8': 'Invalid UTF-8',
  'unreadable-pgn': 'Unreadable PGN',
  'incomplete-pgn': 'Incomplete PGN',
  'invalid-text': 'Invalid text',
}

export function DecodePanel() {
  const [pgn, setPgn] = useState('')
  const [result, setResult] = useState<DecodeResult | null>(null)
  const [error, setError] = useState<{ title: string; message: string } | null>(null)
  const [run, setRun] = useState(0)
  const fileInput = useRef<HTMLInputElement>(null)

  const change = (value: string) => {
    setPgn(value)
    setResult(null)
    setError(null)
  }

  const decode = (source: string) => {
    change(source)
    if (source.length > MAX_PGN_LENGTH) {
      setError({ title: 'PGN too large', message: `The limit is ${MAX_PGN_LENGTH.toLocaleString('en-US')} characters.` })
      return
    }
    try {
      setResult(decodePgn(source))
      setRun((value) => value + 1)
    } catch (cause) {
      if (!(cause instanceof CodecError)) throw cause
      setError({ title: TITLES[cause.code], message: cause.message })
    }
  }

  const importFile = async (file: File) => {
    try {
      decode(await file.text())
    } catch {
      setError({ title: 'Unreadable file', message: 'The browser could not read this file.' })
    }
  }

  const hasMoves = result?.games.some((game) => game.steps.length > 0)

  return (
    <div className="bench"><Sky /><div className="workspace">
      <div className="column">
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault()
            decode(pgn)
          }}
        >
          <label className="field">
            <span>PGN, one or more games</span>
            <textarea
              className="mono"
              rows={10}
              placeholder="1. e4 Nh6"
              spellCheck={false}
              value={pgn}
              onChange={(event) => change(event.target.value)}
            />
          </label>
          <div className="row">
            <button type="submit" className="primary">Decode</button>
            <button type="button" onClick={() => fileInput.current?.click()}>Open .pgn file</button>
            <input
              ref={fileInput}
              type="file"
              accept=".pgn,application/x-chess-pgn,text/plain"
              hidden
              aria-label="PGN file"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void importFile(file)
              }}
            />
          </div>
        </form>

        {error && (
          <p className="message error" role="alert">
            <strong>{error.title}.</strong> {error.message}
          </p>
        )}
        {result?.warnings.map((warning) => (
          <p key={warning} className="message warning" role="status">{warning}</p>
        ))}
        {result && (
          <div className="field" role="status">
            <span>Recovered text</span>
            {result.text ? <pre className="recovered">{result.text}</pre> : <p className="message">Empty text.</p>}
          </div>
        )}
      </div>

      {result && hasMoves ? (
        <ReplayViewer key={run} mode="decode" games={result.games} bytes={result.bytes} />
      ) : (
        <EmptyViewer title="No game yet">
          Paste a PGN and press Decode to watch the bits come back move by move.
        </EmptyViewer>
      )}
    </div></div>
  )
}
