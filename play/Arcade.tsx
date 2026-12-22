import { useEffect, useState, type CSSProperties } from 'react'
import './arcade.css'

type Mood = 'idle' | 'sleep' | 'search' | 'cheer' | 'wave' | 'win' | 'loss' | 'tie'
export function Buddies({ mood = 'idle' }: { mood?: Mood }) {
  return (
    <svg className={'buddies ' + mood} aria-hidden="true" viewBox="0 0 32 26">
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(12 8)' : undefined}>
          <g className={i ? 'mint-buddy' : 'violet-buddy'}>
            <path
              fill={i ? '#51f3bb' : '#ab70ff'}
              stroke="#181344"
              strokeWidth="1.4"
              strokeLinejoin="round"
              d="M1 14V9H3V7H5V4H3V1H6V3H7V5H13V3H14V1H17V4H15V7H17V9H19V14H16V17H13V15H7V17H4V14Z"
            />
            <path
              className="eyes"
              fill="#181344"
              d={
                mood === 'sleep' || mood === 'tie'
                  ? 'M6 10h4v1H6zm5 0h4v1h-4z'
                  : mood === 'loss'
                    ? 'M6 8h1v1h3v2H7v-1H6zm5 1h3V8h1v2h-1v1h-3z'
                    : mood === 'win' || mood === 'cheer'
                      ? 'M6 11V9h1V8h2v1h1v2H9v-1H7v1zm5 0V9h1V8h2v1h1v2h-1v-1h-2v1z'
                      : 'M7 8h2v4H7zm5 0h2v4h-2z'
              }
            />
            {mood === 'wave' && i === 1 && (
              <path
                className="wave-hand"
                stroke="#181344"
                fill="#51f3bb"
                d="M17 13h4V9h2V5h-4v4h-2Z"
              />
            )}
          </g>
        </g>
      ))}
      {mood === 'sleep' && <path fill="var(--accent)" d="M23 0h6v2h-2v2h-2v1h4v2h-6V4h2V2h-2Z" />}
    </svg>
  )
}

export function Seats() {
  return (
    <div className="seats" aria-hidden="true">
      <div className="seat">
        <i />
        You
      </div>
      <div className="rally">
        <Buddies mood="search" />
        <span>VS</span>
      </div>
      <div className="seat">
        <i />
        Opponent
      </div>
    </div>
  )
}

export function Confetti() {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 1700)
    return () => clearTimeout(timer)
  }, [])
  if (!visible || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => (
        <i
          key={i}
          style={
            {
              '--dx': (((i * 17) % 25) - 12) * 3 + 'vw',
              '--dy': -(36 + ((i * 37) % 110)) + 'px',
              '--spin': (i % 2 ? 1 : -1) * (120 + i * 23) + 'deg',
              animationDelay: (i % 6) * 30 + 'ms',
              background: ['#8962ff', '#17ca9a', '#ffbb43', '#fb749d'][i % 4],
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

const icebreakers = [
  'Which game could you play for hours?',
  'What’s the last song you played on repeat?',
  'What snack would you bring to a game night?',
  'If you could live in one game world, which one?',
  'What’s a tiny thing you’re surprisingly good at?',
  'What’s the first game you remember playing?',
  'If we were a team, what would you name us?',
  'Which animal would make the best sidekick?',
]
const different = (i: number, n: number) => (i + 1 + Math.floor(Math.random() * (n - 1))) % n

function PixelGame() {
  const [spot, move] = useState(() => Math.floor(Math.random() * 5))
  const [score, count] = useState(0)
  const [start, begin] = useState(0)
  const [elapsed, finish] = useState(0)
  function catchPixel() {
    const now = performance.now()
    if (!score) begin(now)
    if (score === 9) finish((now - start) / 1000)
    count(score + 1)
    move(different(spot, 5))
  }
  return (
    <div className="pixel-game">
      {score === 10 ? (
        <>
          <b role="status">10 caught in {elapsed.toFixed(1)}s!</b>{' '}
          <button onClick={() => count(0)}>Play again</button>
        </>
      ) : (
        <>
          <div>Tap the alien · {score}/10</div>
          <div className="pixel-row">
            {Array.from({ length: 5 }, (_, i) => (
              <button
                key={i}
                disabled={i !== spot}
                aria-label={i === spot ? 'Catch alien' : 'Empty tile'}
                onClick={catchPixel}
              >
                {i === spot && (
                  <svg viewBox="0 0 20 18" aria-hidden="true">
                    <path
                      fill="#51f3bb"
                      stroke="#181344"
                      d="M1 14V9H3V7H5V4H3V1H6V3H7V5H13V3H14V1H17V4H15V7H17V9H19V14H16V17H13V15H7V17H4V14Z"
                    />
                    <path fill="#181344" d="M7 8h2v4H7zm5 0h2v4h-2z" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
export function WaitingExtras() {
  const [index, pick] = useState(() => Math.floor(Math.random() * icebreakers.length))
  const [open, toggle] = useState(false)
  return (
    <div className="extras">
      <div className="starter">
        <div>
          <b>Try asking</b>
          <p aria-live="polite">{icebreakers[index]}</p>
        </div>
        <button
          aria-label="Another conversation starter"
          onClick={() => pick(different(index, icebreakers.length))}
        >
          ↻
        </button>
      </div>
      <button className="mini-toggle" aria-expanded={open} onClick={() => toggle(!open)}>
        {open ? 'Close mini-game' : 'Play Pixel Catch while you wait'}
      </button>
      {open && <PixelGame />}
    </div>
  )
}
