import { useState, type KeyboardEvent } from 'react'
import { DecodePanel } from './components/DecodePanel'
import { EncodePanel } from './components/EncodePanel'

const TABS = ['encode', 'decode'] as const
type Tab = (typeof TABS)[number]

export function App() {
  const [tab, setTab] = useState<Tab>('encode')

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const next = tab === 'encode' ? 'decode' : 'encode'
    setTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <>
      <header className="masthead">
        <div>
          <h1>Chess Storage</h1>
          <p>Every legal move is a choice. Every choice stores a few bits.</p>
        </div>
        <div className="tabs" role="tablist" aria-label="Mode" onKeyDown={onKeyDown}>
          {TABS.map((name) => (
            <button
              key={name}
              id={`tab-${name}`}
              role="tab"
              aria-selected={tab === name}
              aria-controls={`panel-${name}`}
              tabIndex={tab === name ? 0 : -1}
              onClick={() => setTab(name)}
            >
              {name === 'encode' ? 'Encode' : 'Decode'}
            </button>
          ))}
        </div>
      </header>

      <p className="notice">
        <strong>Not encryption, not a backup.</strong> Anyone can decode these games. Do not store
        private information.
      </p>

      {/* Both panels stay mounted so that switching tabs never loses work. */}
      <main>
        <section id="panel-encode" role="tabpanel" aria-labelledby="tab-encode" hidden={tab !== 'encode'}>
          <EncodePanel />
        </section>
        <section id="panel-decode" role="tabpanel" aria-labelledby="tab-decode" hidden={tab !== 'decode'}>
          <DecodePanel />
        </section>
      </main>

      <footer>
        Everything runs in this page and nothing is sent anywhere. Idea by{' '}
        <a href="https://www.instagram.com/reel/DhuVJEryptL/">@softwarebyjoe</a>.
      </footer>
    </>
  )
}
