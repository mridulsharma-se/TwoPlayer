import { CheckerBoard, MancalaBoard, WordBoard, SlidingBoard } from './ClassicsBoards'
import { FiveBoard, AnimalBoard, MemoryBoard, TripleBoard } from './PuzzleBoards'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { Chess } from 'chess.js'
import type { Square } from 'chess.js'
import {
  Check,
  Lightbulb,
  PencilLine,
  Timer,
  Star,
  Eraser,
  Hand,
  HandFist,
  LockKeyhole,
  Scissors,
  Shuffle,
  Trash2,
  Undo2,
} from 'lucide-react'
import { other, palette } from './catalog'
import type { Draw, Line, Move, Rps, Ships, Side, State, TypeState, ChessState } from './catalog'

type Props = {
  guess: (text: string) => void
  latest?: string
  state: State
  me: Side
  move: (m: Move) => void
  myTurn: boolean
  offset: number
}
const indices = (n: number) => Array.from({ length: n }, (_, i) => i)
const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', q: 'queen', k: 'king', r: 'rook' }
const piecePaths = {
  p: <path d="M13 36Q13 30 19 25L18 21C9 15 16 6 24 6S39 15 30 21L29 25Q35 30 35 36Z" />,
  r: <path d="M13 36L15 19L10 15V6H16V11H21V6H27V11H32V6H38V15L33 19L35 36ZM15 20H33" />,
  n: (
    <>
      <path d="M13 36C14 28 26 27 24 19L14 25L8 20L16 10L15 4L23 8Q38 8 37 36Z" />
      <path d="M20 14h.7M27 13Q33 18 32 29" fill="none" />
    </>
  ),
  b: (
    <>
      <path d="M12 36L19 25C9 19 16 12 24 5L29 11L23 18L31 13Q38 20 29 25L36 36ZM18 26H30" />
      <circle cx="24" cy="5" r="2.5" />
    </>
  ),
  k: (
    <>
      <path d="M24 3V13M19 7H29M14 37Q16 30 10 21C4 11 16 10 24 17C32 10 44 11 38 21Q32 30 34 37ZM24 17V26M14 29Q24 26 34 29" />
    </>
  ),
  q: (
    <>
      <path d="M14 36L8 14L18 23L24 9L30 23L40 14L34 36ZM14 30Q24 26 34 30" />
      <circle cx="8" cy="12" r="3" />
      <circle cx="24" cy="7" r="3" />
      <circle cx="40" cy="12" r="3" />
    </>
  ),
}
function Piece({ kind, white }: { kind: keyof typeof pieceNames; white: boolean }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill={white ? '#fffef3' : '#443536'}
      stroke="#261e21"
      strokeWidth={2.2}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {piecePaths[kind]}
      <path d="M12 35H36L40 42H8Z" />
    </svg>
  )
}
function ChessBoard({
  s,
  me,
  move,
  enabled,
}: {
  s: ChessState
  me: Side
  move: Props['move']
  enabled: boolean
}) {
  const game = useMemo(() => new Chess(s.fen), [s.fen])
  const [from, select] = useState<Square>()
  const [promote, ask] = useState<Square>()
  const moves = from ? game.moves({ square: from, verbose: true }) : []
  function choose(square: Square) {
    if (!enabled) return
    const target = moves.find((m) => m.to === square)
    if (from && target) {
      if (target.promotion) {
        ask(square)
        return
      }
      move({ from, to: square })
      select(undefined)
    } else select(square === from || game.get(square)?.color !== game.turn() ? undefined : square)
  }
  return (
    <div className="chess-wrap">
      <div className="chessboard">
        {indices(64).map((i) => {
          const j = me ? 63 - i : i
          const f = 'abcdefgh'[j % 8],
            rank = 8 - Math.floor(j / 8)
          const sq = (f + rank) as Square
          const piece = game.get(sq)
          const active = sq === from ? 'picked' : s.last?.includes(sq) ? 'recent' : ''
          const check = s.check && piece?.type === 'k' && piece.color === game.turn()
          return (
            <button
              key={sq}
              disabled={!enabled || !!promote}
              aria-label={
                sq +
                (piece
                  ? ' ' + (piece.color === 'w' ? 'white ' : 'black ') + pieceNames[piece.type]
                  : '')
              }
              onClick={() => choose(sq)}
              className={
                (((j % 8) + rank) % 2 ? 'brown ' : 'ivory ') +
                active +
                (check ? ' check' : '') +
                (moves.some((m) => m.to === sq) ? (piece ? ' capture' : ' option') : '')
              }
            >
              {piece && <Piece kind={piece.type} white={piece.color === 'w'} />}
              {i % 8 === 0 && <em>{rank}</em>}
              {i > 55 && <i>{f}</i>}
            </button>
          )
        })}
      </div>
      {promote && from && (
        <div className="promote panel">
          <b>Promote to</b>
          <div className="row">
            {(['q', 'r', 'b', 'n'] as const).map((piece) => (
              <button
                aria-label={pieceNames[piece]}
                key={piece}
                onClick={() => {
                  move({ from, to: promote, promotion: piece })
                  select(undefined)
                  ask(undefined)
                }}
              >
                <Piece kind={piece} white={me === 0} />
              </button>
            ))}
          </div>
          <button onClick={() => ask(undefined)}>Cancel</button>
        </div>
      )}
    </div>
  )
}

const hands = ['Rock', 'Paper', 'Scissors']
const icons = [HandFist, Hand, Scissors]
function Hands({ s, me, move, done }: { s: Rps; me: Side; move: Props['move']; done: boolean }) {
  const their = other(me)
  const pick = s.picks[me]
  const waiting = pick !== null
  const opponentReady = s.picks[their] !== null
  const last = s.last
  const outcome = !last
    ? ''
    : last[me] === last[their]
      ? 'Tie'
      : (last[me] - last[their] + 3) % 3 === 1
        ? 'You won'
        : 'They won'
  const StatusIcon = waiting ? LockKeyhole : Hand
  return (
    <div className="hands">
      {!done && (
        <>
          <div
            className={'hand-prompt' + (waiting ? ' locked' : '')}
            role="status"
            aria-atomic="true"
          >
            <span>Hand {s.hands + 1} · First to 2 wins</span>
            <h2 key={s.hands}>
              <StatusIcon aria-hidden="true" size={22} />
              {waiting ? hands[pick] + ' locked in' : 'Your move'}
            </h2>
            <p>
              {waiting
                ? 'Waiting for your opponent to choose…'
                : opponentReady
                  ? 'Your opponent is ready. Choose now!'
                  : s.hands
                    ? 'Pick again for the next hand.'
                    : 'Choose a card. Both picks stay secret.'}
            </p>
          </div>
          <div className="hand-options" role="group" aria-label="Choose your move">
            {icons.map((Icon, i) => (
              <button
                key={i}
                aria-pressed={pick === i}
                disabled={waiting}
                onClick={() => move({ choice: i })}
              >
                <Icon aria-hidden="true" />
                {hands[i]}
                <small>
                  {pick === i ? '✓ Locked' : 'Beats ' + hands[(i + 2) % 3].toLowerCase()}
                </small>
              </button>
            ))}
          </div>
        </>
      )}
      {last && (
        <div className="hand-history" key={s.hands} role="status">
          {[me, their].map((side, i) => {
            const Icon = icons[last[side]]
            return (
              <div key={side}>
                <Icon aria-hidden="true" size={24} />
                <small>{i ? 'They' : 'You'} picked</small>
                <b>{hands[last[side]]}</b>
              </div>
            )
          })}
          <div className="hand-outcome">
            <small>Hand {s.hands}</small>
            <strong>{outcome}</strong>
          </div>
        </div>
      )}
    </div>
  )
}

function useClock(offset: number, stop: boolean) {
  const [t, set] = useState(() => Date.now() + offset)
  useEffect(() => {
    if (stop) return
    const interval = setInterval(() => set(Date.now() + offset), 160)
    return () => clearInterval(interval)
  }, [offset, stop])
  return t
}
function Race({
  s,
  me,
  move,
  offset,
  done,
}: {
  s: TypeState
  me: Side
  move: Props['move']
  offset: number
  done: boolean
}) {
  const [entered, set] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const time = useClock(offset, done)
  const seconds = Math.ceil((s.start - time) / 1000)
  const canType = seconds <= 0 && !done
  useEffect(() => {
    if (canType && document.activeElement === document.body) field.current?.focus()
  }, [canType])
  useEffect(() => {
    if (canType && entered === s.passage && s.progress[me] < entered.length) {
      const t = setTimeout(
        () => move({ text: entered }),
        Math.max(150, s.start + entered.length / 0.03 - Date.now() - offset + 100),
      )
      return () => clearTimeout(t)
    }
  }, [canType, entered, s.passage, s.start, s.progress, me, move, offset])
  return (
    <section className="race">
      <h2>{done ? 'Finish line' : seconds > 0 ? 'Starting in ' + seconds : 'Go!'}</h2>
      {[me, other(me)].map((side, i) => (
        <div key={side} className={'track side' + side}>
          <span>{i ? 'Them' : 'You'}</span>
          <progress
            aria-label={i ? 'Opponent progress' : 'Your progress'}
            value={s.progress[side]}
            max={s.passage.length}
          />
        </div>
      ))}
      <p className="passage">
        {s.passage.split('').map((c, i) => (
          <span
            key={i}
            className={
              i === entered.length
                ? 'cursor'
                : i < entered.length
                  ? c === entered[i]
                    ? 'correct'
                    : 'incorrect'
                  : ''
            }
          >
            {c}
          </span>
        ))}
      </p>
      <textarea
        aria-label="Race text"
        value={entered}
        readOnly={!canType}
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        autoComplete="off"
        maxLength={s.passage.length}
        onDrop={(e) => e.preventDefault()}
        onPaste={(e) => e.preventDefault()}
        onChange={(e) => {
          const text = e.target.value
          set(text)
          move({ text })
        }}
        placeholder="Type the passage here…"
      />
    </section>
  )
}

function Navy({
  s,
  move,
  me,
  done,
}: {
  s: Ships & { turn: Side }
  move: Props['move']
  me: Side
  done: boolean
}) {
  const them = other(me),
    ready = s.ready.every(Boolean)
  function grid(side: Side) {
    const mine = me === side,
      fleet = s.fleets[side].flat(),
      shots = s.shots[other(side)]
    return (
      <section className={'waters ' + (mine ? 'home-sea' : '')}>
        <h3>
          {mine ? 'Your fleet' : 'Enemy waters'}
          <small>{shots.filter((v) => v === 2).length}/9 hits</small>
        </h3>
        <div className="sea-grid">
          {shots.map((mark, i) => {
            const ship = fleet.includes(i)
            const name = 'ABCDEFG'[i % 7] + (Math.floor(i / 7) + 1)
            return (
              <button
                key={i}
                disabled={mine || !!mark || done || !ready || s.turn !== me}
                aria-label={
                  (mine ? 'Your ' : 'Fire at ') +
                  name +
                  ' ' +
                  (mark === 2 ? 'Hit' : mark ? 'Miss' : ship ? 'Ship' : '')
                }
                className={(ship ? 'vessel ' : '') + (mark === 2 ? 'hit' : mark ? 'miss' : '')}
                onClick={() => move({ cell: i })}
              >
                {mark === 2 ? '×' : mark ? '•' : ''}
              </button>
            )
          })}
        </div>
      </section>
    )
  }
  return (
    <>
      {!ready && !done && (
        <h3>{s.ready[me] ? 'Waiting for the other fleet…' : 'Choose your formation'}</h3>
      )}
      <div className={'navy ' + (ready ? '' : 'setup')}>
        {ready && grid(them)}
        {grid(me)}
      </div>
      {!s.ready[me] && !done ? (
        <div className="row setup-buttons">
          <button className="secondary" onClick={() => move({ shuffle: true })}>
            <Shuffle />
            Shuffle
          </button>
          <button className="primary" onClick={() => move({ ready: true })}>
            <Check />
            Ready
          </button>
        </div>
      ) : (
        ready && <small>× Hit &nbsp; · &nbsp; • Miss &nbsp; · &nbsp; Sink all three ships</small>
      )}
    </>
  )
}

function paint(ctx: CanvasRenderingContext2D, line: Line) {
  const p = line.points
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = palette[line.ink]
  ctx.lineWidth = line.size
  ctx.beginPath()
  ctx.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
  ctx.stroke()
}
function Sketch({
  guess,
  latest,
  s,
  me,
  move,
  offset,
  done,
}: {
  guess: Props['guess']
  latest?: string
  s: Draw
  me: Side
  move: Props['move']
  offset: number
  done: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pending = useRef<Line[]>([])
  const last = useRef(0)
  const line = useRef<Line | undefined>(undefined)
  const [ink, select] = useState(0),
    [size, resize] = useState(6)
  const now = useClock(offset, done)
  const canDraw = me === s.turn && !s.reveal && !done && s.lines.length < 600
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    pending.current.splice(0, Math.max(0, s.lines.length - last.current))
    last.current = s.lines.length
    ctx.clearRect(0, 0, 600, 360)
    for (const item of [...s.lines, ...pending.current]) paint(ctx, item)
    if (line.current) paint(ctx, line.current)
  }, [s.lines])
  function pos(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return [
      Math.max(0, Math.min(600, Math.round(((e.clientX - rect.left) * 600) / rect.width))),
      Math.max(0, Math.min(360, Math.round(((e.clientY - rect.top) * 360) / rect.height))),
    ]
  }
  function flush(keep = false) {
    const current = line.current
    if (!current) return
    if (current.points.length > 2 && canDraw) {
      pending.current.push(current)
      move({ line: current })
    }
    line.current = keep ? { ink, size: current.size, points: current.points.slice(-2) } : undefined
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!canDraw || !e.isPrimary) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = pos(e)
    line.current = { ink, size: ink === 6 ? 24 : size, points: [...p, ...p] }
    paint(e.currentTarget.getContext('2d')!, line.current)
  }
  function drag(e: PointerEvent<HTMLCanvasElement>) {
    if (!line.current || !canDraw || !e.isPrimary) return
    const p = pos(e),
      current = line.current
    const segment = { ...current, points: current.points.slice(-2).concat(p) }
    paint(e.currentTarget.getContext('2d')!, segment)
    current.points.push(...p)
    if (current.points.length >= 42) flush(true)
  }
  const artist = s.turn === me
  const active = !done && !s.reveal
  const seconds = Math.max(0, Math.ceil((s.until - now) / 1000))
  const [answer, setAnswer] = useState('')
  const [confirmClear, confirm] = useState(false)
  useEffect(() => {
    if (!confirmClear) return
    const t = setTimeout(() => confirm(false), 2500)
    return () => clearTimeout(t)
  }, [confirmClear])
  const hintAvailable = s.hints < Math.min(2, s.word.length - 2)
  return (
    <div className="drawing">
      <div className="sketch-head">
        <div className="sketch-meta">
          <span>Round {s.turn + 1} / 2</span>
          <span>
            <Star size={15} fill="currentColor" /> {s.points} pts
          </span>
          {!done && (
            <span className={seconds <= 10 ? 'urgent' : ''}>
              <Timer size={15} />
              {seconds}s
            </span>
          )}
        </div>
        {!done && (
          <div className="sketch-meter">
            <i
              className={seconds <= 10 ? 'urgent' : ''}
              style={{ width: Math.min(100, (100 * seconds) / (s.reveal ? 4 : 60)) + '%' }}
            />
          </div>
        )}
        <div className="sketch-prompt" role="status">
          <b>
            {done
              ? 'The word was'
              : s.reveal
                ? s.first?.earned
                  ? 'Solved! +' + s.first.earned + ' pts'
                  : 'Time’s up'
                : artist
                  ? 'Draw this'
                  : 'Guess the word'}
          </b>
          <div className="letters" aria-label={s.word}>
            {Array.from(s.word, (l, i) => (
              <span key={i}>{l}</span>
            ))}
          </div>
        </div>
        {s.reveal && !done && <p>Switching roles · You’ll {artist ? 'guess' : 'draw'} next</p>}
      </div>
      <div className="sketch-paper">
        <canvas
          ref={canvas}
          className={canDraw ? 'drawable' : ''}
          width="600"
          height="360"
          aria-label={artist ? 'Drawing canvas' : 'Opponent drawing'}
          onPointerDown={start}
          onPointerMove={drag}
          onPointerUp={() => flush()}
          onPointerCancel={() => flush()}
          onLostPointerCapture={() => flush()}
        />
        {active && !s.lines.length && (
          <div className="paper-tip" aria-hidden="true">
            <PencilLine size={30} />
            {artist ? 'Start sketching here' : 'Waiting for the first stroke…'}
          </div>
        )}
      </div>
      {active && artist && (
        <>
          <div className="brushes">
            {palette.map((color, i) => (
              <button
                aria-label={
                  [
                    'Black',
                    'Red',
                    'Yellow',
                    'Green',
                    'Blue',
                    'Purple',
                    'Eraser',
                    'Orange',
                    'Pink',
                    'Brown',
                  ][i]
                }
                aria-pressed={i === ink}
                key={i}
                style={{ background: color }}
                className={i === ink ? 'chosen' : ''}
                onClick={() => select(i)}
              >
                {i === 6 ? (
                  <Eraser />
                ) : i === ink ? (
                  <Check color={i === 2 ? '#211e45' : 'white'} />
                ) : null}
              </button>
            ))}
          </div>
          <div className="sketch-tools">
            {[3, 6, 12].map((n) => (
              <button
                key={n}
                aria-label={'Brush size ' + n}
                aria-pressed={ink !== 6 && size === n}
                onClick={() => {
                  resize(n)
                  if (ink === 6) select(0)
                }}
              >
                <i style={{ width: n + 3, height: n + 3 }} />
              </button>
            ))}
            <button
              disabled={!s.lines.length}
              aria-label="Undo stroke"
              onClick={() => move({ undo: true })}
            >
              <Undo2 />
            </button>
            <button
              disabled={!s.lines.length}
              aria-label="Clear drawing"
              onClick={() => {
                if (confirmClear) move({ clear: true })
                confirm(!confirmClear)
              }}
            >
              {confirmClear ? 'Clear?' : <Trash2 />}
            </button>
            {!s.swapped && !s.lines.length && !s.hints && (
              <button onClick={() => move({ swapWord: true })}>
                <Shuffle />
                Swap word
              </button>
            )}
          </div>
          {!canDraw && <small>Canvas full. Undo or clear to keep drawing.</small>}
        </>
      )}
      {active && !artist && (
        <form
          className="sketch-answer"
          onSubmit={(e) => {
            e.preventDefault()
            if (!answer.trim()) return
            guess(answer.trim())
            setAnswer('')
            e.currentTarget.querySelector('input')?.focus()
          }}
        >
          <input
            aria-label="Guess the word"
            placeholder="Type your guess…"
            value={answer}
            autoComplete="off"
            autoCorrect="off"
            maxLength={80}
            enterKeyHint="send"
            onChange={(e) => setAnswer(e.target.value)}
          />
          <button className="primary" disabled={!answer.trim()}>
            Guess
          </button>
          <button
            type="button"
            className="sketch-hint"
            disabled={!hintAvailable}
            onClick={() => move({ hint: true })}
          >
            <Lightbulb size={16} />
            {hintAvailable ? 'Reveal a letter (−20 pts)' : 'Hints used'}
          </button>
        </form>
      )}
      {active && (
        <small className="sketch-feedback" role="status">
          {latest
            ? latest
            : artist
              ? 'Draw without letters · Your teammate guesses'
              : 'Your guesses also appear in chat'}
        </small>
      )}
    </div>
  )
}

export function Board({ guess, latest, state: s, me, move, myTurn, offset }: Props) {
  const done = !!s.result
  const turnGame =
    [
      'tic',
      'four',
      'five',
      'checkers',
      'mancala',
      'word',
      'memory',
      'animal',
      'dots',
      'chess',
    ].includes(s.kind) ||
    (s.kind === 'ships' && s.ready.every(Boolean))
  return (
    <>
      {!done && turnGame && (
        <div className={'turn ' + (myTurn ? 'mine' : '')} role="status">
          {s.kind === 'chess' && s.check ? 'Check! ' : ''}
          {myTurn ? 'Your turn' : 'Opponent’s turn'}
        </div>
      )}
      {s.kind === 'chess' && <ChessBoard s={s} me={me} move={move} enabled={myTurn} />}
      {s.kind === 'checkers' && <CheckerBoard s={s} me={me} move={move} />}
      {s.kind === 'mancala' && <MancalaBoard s={s} me={me} move={move} />}
      {s.kind === 'word' && <WordBoard s={s} me={me} move={move} />}
      {s.kind === 'slide' && <SlidingBoard s={s} me={me} move={move} offset={offset} />}
      {s.kind === 'five' && <FiveBoard s={s} me={me} move={move} />}
      {s.kind === 'animal' && <AnimalBoard s={s} me={me} move={move} />}
      {s.kind === 'memory' && <MemoryBoard s={s} me={me} move={move} />}
      {s.kind === 'triple' && <TripleBoard key={s.stage} s={s} me={me} move={move} />}
      {s.kind === 'tic' && (
        <div className="ttt">
          {s.cells.map((v, i) => (
            <button
              key={i}
              aria-label={'Square ' + (i + 1) + (v === 1 ? ' X' : v ? ' O' : '')}
              className={'piece' + v + (s.win?.includes(i) ? ' winning' : '')}
              disabled={!myTurn || !!v}
              onClick={() => move({ cell: i })}
            >
              {v !== 0 && (
                <svg viewBox="0 0 60 60">
                  {v === 1 ? (
                    <path d="M12 12L48 48M48 12L12 48" />
                  ) : (
                    <circle cx="30" cy="30" r="21" />
                  )}
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
      {s.kind === 'four' && (
        <div className={'four-grid side' + me}>
          {indices(7).map((col) => (
            <button
              key={col}
              aria-label={'Drop in column ' + (col + 1)}
              title={indices(6)
                .map((y) => ['Empty', 'Red', 'Yellow'][s.cells[y * 7 + col]])
                .join(', ')}
              disabled={!myTurn || !!s.cells[col]}
              onClick={() => move({ cell: col })}
            >
              {indices(6).map((row) => {
                const i = row * 7 + col
                return (
                  <span
                    key={i}
                    className={'disc' + s.cells[i] + (s.win?.includes(i) ? ' winning' : '')}
                  >
                    <i key={s.cells[i]} />
                  </span>
                )
              })}
            </button>
          ))}
        </div>
      )}
      {s.kind === 'dots' && (
        <div className="dots-board">
          {s.boxes.map((v, i) => (
            <div
              key={i}
              className={'box side' + (v - 1)}
              style={{ left: (i % 4) * 25 + '%', top: Math.floor(i / 4) * 25 + '%' }}
            >
              {!!v && (v === me + 1 ? 'You' : 'Them')}
            </div>
          ))}
          {s.edges.map((v, i) => {
            const horizontal = i < 20,
              x = horizontal ? i % 4 : (i - 20) % 5,
              y = horizontal ? Math.floor(i / 4) : Math.floor((i - 20) / 5)
            return (
              <button
                className={
                  (horizontal ? 'horizontal ' : 'vertical ') + (v ? 'line side' + (v - 1) : '')
                }
                key={i}
                disabled={!myTurn || !!v}
                aria-label={(horizontal ? 'Horizontal' : 'Vertical') + ' edge ' + ((i % 20) + 1)}
                onClick={() => move({ cell: i })}
                style={{ left: x * 25 + '%', top: y * 25 + '%' }}
              />
            )
          })}
          {indices(25).map((i) => (
            <i key={i} style={{ left: (i % 5) * 25 + '%', top: Math.floor(i / 5) * 25 + '%' }} />
          ))}
        </div>
      )}
      {s.kind === 'rps' && <Hands s={s} me={me} move={move} done={done} />}
      {s.kind === 'ships' && <Navy s={s} me={me} move={move} done={done} />}
      {s.kind === 'draw' && (
        <Sketch
          key={s.turn}
          guess={guess}
          latest={latest}
          s={s}
          me={me}
          move={move}
          offset={offset}
          done={done}
        />
      )}
      {s.kind === 'type' && <Race s={s} me={me} move={move} offset={offset} done={done} />}
    </>
  )
}
