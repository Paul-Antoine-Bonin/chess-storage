import { Chess } from 'chess.js'
import { useMemo, useState, type KeyboardEvent } from 'react'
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

export function ReplayViewer({ mode, games: allGames, bytes }: Props) {
  const games = useMemo(() => allGames.filter((game) => game.steps.length > 0), [allGames])
  const [cursor, setCursor] = useState<Cursor>({ game: 0, ply: 0 })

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

  const back = () => {
    if (cursor.ply > 0) setCursor({ ...cursor, ply: cursor.ply - 1 })
    else if (cursor.game > 0) {
      setCursor({ game: cursor.game - 1, ply: games[cursor.game - 1]!.steps.length })
    }
  }
  const forward = () => {
    if (cursor.ply < steps.length) setCursor({ ...cursor, ply: cursor.ply + 1 })
    else if (cursor.game < games.length - 1) setCursor({ game: cursor.game + 1, ply: 0 })
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLSelectElement) return
    if (event.key === 'ArrowLeft') back()
    else if (event.key === 'ArrowRight') forward()
    else return
    event.preventDefault()
  }

  const moveName = step
    ? `${Math.floor(cursor.ply / 2) + 1}${cursor.ply % 2 === 0 ? '.' : '...'} ${step.san}`
    : 'End of game'

  return (
    <div className="viewer" onKeyDown={onKeyDown}>
      <div className="board-column">
        <Board fen={step ? step.fenBefore : steps.at(-1)!.fenAfter} move={step?.uci} />
        <div className="controls">
          <button type="button" onClick={() => setCursor({ game: cursor.game, ply: 0 })} disabled={cursor.ply === 0} aria-label="Start of game">|&lt;</button>
          <button type="button" onClick={back} disabled={atStart} aria-label="Previous half-move">&lt;</button>
          <button type="button" onClick={forward} disabled={atEnd} aria-label="Next half-move">&gt;</button>
          <button type="button" onClick={() => setCursor({ game: cursor.game, ply: steps.length })} disabled={!step} aria-label="End of game">&gt;|</button>
        </div>
        <div className="position">
          {games.length > 1 && (
            <select
              aria-label="Game"
              value={cursor.game}
              onChange={(event) => setCursor({ game: Number(event.target.value), ply: 0 })}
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
        <div aria-live="polite">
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
        {step && <MappingTable step={step} />}
      </div>
    </div>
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

function MappingTable({ step }: { step: Step }) {
  const { entries, unused } = useMemo(() => {
    const all = legalMoves(new Chess(step.fenBefore)).map((move) => move.uci)
    const { entries } = buildMapping(all)
    const kept = new Set(entries.map((entry) => entry.uci))
    return { entries, unused: all.filter((uci) => !kept.has(uci)).sort().reverse() }
  }, [step.fenBefore])

  return (
    <div>
      <h3>Mapping for this position</h3>
      <ol className="mapping">
        {entries.map((entry) => (
          <li key={entry.uci} aria-current={entry.uci === step.uci || undefined}>
            <span>{entry.uci}</span>
            <span>{entry.bits || 'none'}</span>
          </li>
        ))}
      </ol>
      {unused.length > 0 && <p className="unused">Legal but unused: {unused.join(', ')}</p>}
    </div>
  )
}
