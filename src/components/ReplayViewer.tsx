import { Chess } from 'chess.js'
import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { legalMoves } from '../codec/legal'
import { buildMapping } from '../codec/mapping'
import type { Step } from '../codec/types'
import { BitStream } from './BitStream'
import { Board } from './Board'

interface Props {
  mode: 'encode' | 'decode'
  games: { steps: Step[] }[]
  bytes: Uint8Array
}

/** ply points at the move about to be played; ply === steps.length is the end of the game. */
interface Cursor {
  game: number
  ply: number
}

const START = new Chess().fen()
const PLAY_DELAY = 700

/** Shown before there is a game to replay. */
export function EmptyViewer({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty-viewer">
      <Board fen={START} />
      <div>
        <h2 className="move-name">{title}</h2>
        <p className="summary">{children}</p>
      </div>
    </div>
  )
}

export function ReplayViewer({ mode, games: allGames, bytes }: Props) {
  const games = useMemo(() => allGames.filter((game) => game.steps.length > 0), [allGames])
  const [cursor, setCursor] = useState<Cursor>({ game: 0, ply: 0 })
  const [playing, setPlaying] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)

  const steps = games[cursor.game]!.steps
  const step = steps[cursor.ply]

  const allBits = useMemo(
    () => games.map((game) => game.steps.map((s) => s.bits).join('')),
    [games],
  )
  const offset =
    allBits.slice(0, cursor.game).reduce((sum, bits) => sum + bits.length, 0) +
    steps.slice(0, cursor.ply).reduce((sum, s) => sum + s.bits.length, 0)

  const atStart = cursor.game === 0 && cursor.ply === 0
  const atEnd = cursor.game === games.length - 1 && cursor.ply === steps.length

  const go = (next: Cursor) => {
    setPreview(null)
    setCursor(next)
  }
  const jump = (next: Cursor) => {
    setPlaying(false)
    go(next)
  }
  const back = () => {
    setPlaying(false)
    if (cursor.ply > 0) go({ ...cursor, ply: cursor.ply - 1 })
    else if (cursor.game > 0) {
      go({ game: cursor.game - 1, ply: games[cursor.game - 1]!.steps.length })
    }
  }
  const forward = () => {
    if (cursor.ply < steps.length) go({ ...cursor, ply: cursor.ply + 1 })
    else if (cursor.game < games.length - 1) go({ game: cursor.game + 1, ply: 0 })
  }

  useEffect(() => {
    if (!playing) return
    if (atEnd) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(forward, PLAY_DELAY)
    return () => clearTimeout(timer)
  }, [playing, cursor])

  const togglePlay = () => {
    if (!playing && atEnd) go({ game: 0, ply: 0 })
    setPlaying(!playing)
  }
  const next = () => {
    setPlaying(false)
    forward()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLSelectElement) return
    if (event.key === 'ArrowLeft') back()
    else if (event.key === 'ArrowRight') next()
    else return
    event.preventDefault()
  }

  const moveName = step
    ? `${Math.floor(cursor.ply / 2) + 1}${cursor.ply % 2 === 0 ? '.' : '...'} ${step.san}`
    : 'End of game'

  return (
    <div className="viewer" onKeyDown={onKeyDown}>
      <div className="board-column">
        <Board fen={step ? step.fenBefore : steps.at(-1)!.fenAfter} move={preview ?? step?.uci} />
        <div className="controls">
          <button type="button" onClick={() => jump({ game: cursor.game, ply: 0 })} disabled={cursor.ply === 0} aria-label="Start of game"><Icon d="M7 5v14M18 5l-8 7 8 7z" /></button>
          <button type="button" onClick={back} disabled={atStart} aria-label="Previous half-move"><Icon d="M16 5l-8 7 8 7z" /></button>
          <button type="button" className="primary" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}><Icon d={playing ? 'M8 5v14M16 5v14' : 'M8 4l11 8-11 8z'} /></button>
          <button type="button" onClick={next} disabled={atEnd} aria-label="Next half-move"><Icon d="M8 5l8 7-8 7z" /></button>
          <button type="button" onClick={() => jump({ game: cursor.game, ply: steps.length })} disabled={!step} aria-label="End of game"><Icon d="M17 5v14M6 5l8 7-8 7z" /></button>
        </div>
        <div className="position">
          {games.length > 1 && (
            <select
              aria-label="Game"
              value={cursor.game}
              onChange={(event) => jump({ game: Number(event.target.value), ply: 0 })}
            >
              {games.map((_, index) => (
                <option key={index} value={index}>Game {index + 1} of {games.length}</option>
              ))}
            </select>
          )}
          <span>{step ? `Half-move ${cursor.ply + 1} of ${steps.length}` : `${steps.length} half-moves played`}</span>
        </div>
      </div>

      <div className="move-column">
        <div aria-live={playing ? 'off' : 'polite'}>
          <h2 className="move-name">{moveName}</h2>
          <MoveSummary step={step} mode={mode} />
        </div>
        <BitStream
          bits={allBits.join('')}
          bytes={bytes}
          offset={offset}
          length={step?.bits.length ?? 0}
          revealFuture={mode === 'encode'}
        />
        {step && <MappingTable step={step} onPreview={setPreview} />}
      </div>
    </div>
  )
}

function Icon({ d }: { d: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

function MoveSummary({ step, mode }: { step: Step | undefined; mode: Props['mode'] }) {
  if (!step) return <p className="summary">All the bits of this game have been read.</p>
  if (step.legalCount === 1) return <p className="summary">Only one legal move: it is forced and carries no bits.</p>
  const k = step.bits.length
  return (
    <p className="summary">
      {mode === 'encode' ? 'Writes' : 'Reads'} <code className="current-bits">{step.bits}</code>.{' '}
      {step.legalCount} legal moves, {2 ** k} kept, so k = {k} bits.
    </p>
  )
}

function MappingTable({ step, onPreview }: { step: Step; onPreview: (uci: string | null) => void }) {
  const { entries, unused } = useMemo(() => {
    const all = legalMoves(new Chess(step.fenBefore)).map((move) => move.uci)
    const { entries } = buildMapping(all)
    const kept = new Set(entries.map((entry) => entry.uci))
    return { entries, unused: all.filter((uci) => !kept.has(uci)).sort().reverse() }
  }, [step.fenBefore])

  return (
    <div>
      <h3>Mapping for this position</h3>
      <ol className="mapping" onPointerLeave={() => onPreview(null)}>
        {entries.map((entry) => (
          <li key={entry.uci} aria-current={entry.uci === step.uci || undefined} onPointerEnter={() => onPreview(entry.uci)}>
            <span>{entry.uci}</span>
            <span>{entry.bits || 'none'}</span>
          </li>
        ))}
      </ol>
      {unused.length > 0 && <p className="unused">Legal but unused: {unused.join(', ')}</p>}
    </div>
  )
}
