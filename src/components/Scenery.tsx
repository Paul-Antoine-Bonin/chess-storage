import type { ReactNode } from 'react'

const CLOUD = 'M20 60a20 20 0 0 1 4-39 30 30 0 0 1 56-6 24 24 0 0 1 40 12 17 17 0 0 1 0 33z'

/** Sky behind the tool: slow clouds, two far islands and a cloud bank at the bottom. */
export function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      {[1, 2, 3, 4].map((n) => (
        <svg key={n} className={`cloud cloud-${n}`} viewBox="0 -12 142 74"><path d={CLOUD} /></svg>
      ))}
      {[1, 2].map((n) => (
        <svg key={n} className={`far-island far-island-${n}`} viewBox="0 0 120 80">
          <path className="rock" d="M8 26h104L88 52l-10 4-14 22-16-20-18-4z" />
          <path className="rock-shade" d="M60 26h52L88 52l-10 4-14 22z" />
          <rect className="grass" x="2" y="16" width="116" height="14" rx="7" />
          {n === 1
            ? <path className="tower" d="M44 18V2h7v4h6V2h7v4h6V2h7v16z" />
            : <path className="tower" d="M50 18c4-4 6-6 5-9a7 7 0 1 1 10 0c-1 3 1 5 5 9z" />}
        </svg>
      ))}
      <svg className="cloud-bank" viewBox="0 0 1440 80" preserveAspectRatio="xMidYMax slice">
        <path d="M0 80V44q50-34 110-8 60-40 140-6 70-26 130 8 80-44 170-6 70-30 140 4 60-34 140-6 80-36 160 4 70-32 150-2 80-30 150 6 80-26 150 4V80z" />
      </svg>
    </div>
  )
}

/** The floating island that carries the board. */
export function Island({ children }: { children: ReactNode }) {
  return (
    <div className="island">
      <div className="ground">{children}</div>
      <svg className="island-rock" viewBox="0 0 520 150" preserveAspectRatio="none" aria-hidden="true">
        <path className="rock" d="M14 0h492l-34 46-52 12-40 42-58 8-54 42-62-46-60-6-38-40-60-14z" />
        <path className="rock-shade" d="M300 0h206l-34 46-52 12-40 42-58 8-54 42 26-70z" />
        <path className="rock-light" d="M14 0h110l-22 34-16 24-38-14z" />
      </svg>
    </div>
  )
}
