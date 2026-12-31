import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { legalMoves } from '../codec/legal'
import { buildMapping } from '../codec/mapping'
import type { Step } from '../codec/types'
import { BitStream } from './BitStream'
import { Board } from './Board'
import { Piece } from './Piece'
import { Island } from './Scenery'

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
const PLAY_DELAY = 900
const TRAIL_LENGTH = 5

const moveName = (ply: number, san: string) => `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? '.' : '...'} ${san}`

/** Shown before there is a game to replay. */
export function EmptyViewer({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty-viewer">
      <Island><Board fen={START} /></Island>
      <div>
        <h2 className="move-name">{title}</h2>
        <Guide type="p" color="w"><p>{children}</p></Guide>
      </div>
    </div>
  )
}

export function ReplayViewer({ mode, games: allGames, bytes }: Props) {
  const games = useMemo(() => allGames.filter((game) => game.steps.length > 0), [allGames])
  const [cursor, setCursor] = useState<Cursor>({ game: 0, ply: 0 })
  const [playing, setPlaying] = useState(false)
  /** Set when the last action played a move, so that its piece slides. */
  const [played, setPlayed] = useState<string>()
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
    setPlayed(next.game === cursor.game && next.ply === cursor.ply + 1 ? step?.uci : undefined)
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

  const mover = step
    ? new Chess(step.fenBefore).get(step.uci.slice(0, 2) as Square)!
    : { type: 'k' as const, color: 'w' as const }

  return (
    <div className="viewer" onKeyDown={onKeyDown}>
      <Island>
        <Board fen={step ? step.fenBefore : steps.at(-1)!.fenAfter} move={preview ?? step?.uci} played={played} />
        <div className="controls">
          <button type="button" onClick={() => jump({ game: cursor.game, ply: 0 })} disabled={cursor.ply === 0} aria-label="Start of game"><Icon d="M7 5v14M18 5l-8 7 8 7z" /></button>
          <button type="button" onClick={back} disabled={atStart} aria-label="Previous half-move"><Icon d="M16 5l-8 7 8 7z" /></button>
          <button type="button" className="primary" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}><Icon d={playing ? 'M8 5v14M16 5v14' : 'M8 4l11 8-11 8z'} /></button>
          <button type="button" onClick={next} disabled={atEnd} aria-label="Next half-move"><Icon d="M8 5l8 7-8 7z" /></button>
          <button type="button" onClick={() => jump({ game: cursor.game, ply: steps.length })} disabled={!step} aria-label="End of game"><Icon d="M17 5v14M6 5l8 7-8 7z" /></button>
        </div>
        <Trail steps={steps} ply={cursor.ply} onSelect={(ply) => jump({ game: cursor.game, ply })} />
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
      </Island>

      <div className="move-column">
        <div aria-live={playing ? 'off' : 'polite'}>
          <h2 className="move-name">{step ? moveName(cursor.ply, step.san) : 'End of game'}</h2>
          <Guide type={mover.type} color={mover.color}><MoveSummary step={step} mode={mode} /></Guide>
        </div>
        <div className="sheet">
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
    </div>
  )
}

/** Five moves around the cursor, as stepping stones. */
function Trail({ steps, ply, onSelect }: { steps: Step[]; ply: number; onSelect: (ply: number) => void }) {
  const first = Math.max(0, Math.min(ply - 2, steps.length - TRAIL_LENGTH))
  return (
    <div className="trail" role="group" aria-label="Moves">
      {steps.slice(first, first + TRAIL_LENGTH).map((step, i) => {
        const at = first + i
        return (
          <button
            key={at}
            type="button"
            className={at < ply ? 'done' : undefined}
            aria-current={at === ply ? 'step' : undefined}
            aria-label={`Go to ${moveName(at, step.san)}`}
            onClick={() => onSelect(at)}
          >
            {step.san}
          </button>
        )
      })}
    </div>
  )
}

/** The piece about to move explains its own bits. */
function Guide({ type, color, children }: { type: PieceSymbol; color: Color; children: ReactNode }) {
  return (
    <div className="guide" data-piece={color + type}>
      <svg key={color + type} viewBox="6 2 33 39" aria-hidden="true"><Piece type={type} color={color} face /></svg>
      <div className="bubble">{children}</div>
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
  if (!step) return <p>All the bits of this game have been read.</p>
  if (step.legalCount === 1) return <p>Only one legal move: it is forced and carries no bits.</p>
  const k = step.bits.length
  return (
    <p>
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
