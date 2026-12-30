'use client'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Ban,
  ChartNoAxesColumn,
  CircleHelp,
  Flag,
  Gamepad2,
  HandHeart,
  Lightbulb,
  LockKeyhole,
  LogOut,
  MessageCircle,
  Moon,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Shuffle,
  Smile,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { catalog, ids, other, reasons } from './catalog'
import type { Action, Game, RoomView, View } from './catalog'
import { useStats, StatsPanel } from './Stats'
import { Buddies, Seats, Confetti, WaitingExtras } from './Arcade'
import { chime, enableSound, playMove } from './sounds'
import { useArena } from './useArena'
import { Board } from './Board'

type DialogKind =
  | 'stats'
  | 'help'
  | 'privacy'
  | 'safety'
  | 'rules'
  | 'leave'
  | 'block'
  | 'report'
  | 'resign'
  | 'next'
type Show = (name: DialogKind) => void
type Send = (a: Action) => void
function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = box.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={box}
      onCancel={close}
      onClick={(e) => {
        if (e.target === box.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="row between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function How() {
  return (
    <div className="explain">
      <div>
        <Gamepad2 />
        <p>
          <b>Pick a game</b>Choose any card. The count includes people waiting and people playing
          that game.
        </p>
      </div>
      <div>
        <Users />
        <p>
          <b>Meet one opponent</b>We’ll look for a stranger first. If nobody is available, a computer
          opponent can play with you. Each opponent has a nickname.
        </p>
      </div>
      <div>
        <MessageCircle />
        <p>
          <b>Play and chat</b>Send messages during or after a game. You can request a rematch, find
          a new opponent or leave at any time.
        </p>
      </div>
    </div>
  )
}
function Home({ view, choose, show }: { view?: View; choose: (g: Game) => void; show: Show }) {
  function surprise() {
    const queued = ids.filter((g) => view?.waiting[g])
    const options = queued.length ? queued : ids
    choose(options[Math.floor(Math.random() * options.length)])
  }
  return (
    <main className="home">
      <section className="intro">
        <h1>
          Find your <span>player two.</span>
        </h1>
        <p>Pick a game. Match with a stranger or play against the computer.</p>
        {!!view?.practice?.online && <p>{view.practice.online} computer opponents online</p>}
      </section>
      <section className="games" aria-label="Choose a game">
        {ids.map((g) => {
          const count = view?.active[g]
          return (
            <button key={g} className={'card ' + g} onClick={() => choose(g)}>
              <span className="picture">
                <img draggable={false} alt="" src={'/games/' + g + '.webp'} />
              </span>
              <span className="card-body">
                <span>
                  <strong>{catalog[g].name}</strong>
                  <small>
                    <span className={'dot ' + (count ? '' : 'quiet')} />
                    {view?.practice?.online
                      ? `${count ?? 0} people · ${view.practice.active[g]} practice`
                      : `${count?.toLocaleString() ?? '–'} ${count === 1 ? 'active player' : 'active players'}`}
                  </small>
                </span>
                <span className="play">
                  <Play size={18} strokeWidth={2.5} fill="currentColor" />
                </span>
              </span>
            </button>
          )
        })}
      </section>
      <div className="quick">
        <button className="primary shuffle" onClick={surprise}>
          <Shuffle />
          Surprise me
        </button>
        <button className="secondary stats-button" onClick={() => show('stats')}>
          <ChartNoAxesColumn />
          My stats
        </button>
      </div>
      <footer>
        <button onClick={() => show('help')}>
          <CircleHelp />
          How it works
        </button>
        <i />
        <button onClick={() => show('safety')}>
          <ShieldCheck />
          Safety
        </button>
        <i />
        <button onClick={() => show('privacy')}>
          <LockKeyhole />
          Privacy
        </button>
      </footer>
    </main>
  )
}
function Waiting({
  game,
  cancel,
  active,
  view,
  send,
}: {
  view?: View
  send: Send
  game: Game
  cancel: () => void
  active: number
}) {
  const [seconds, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <main className="waiting">
      <div className={'wait-card panel ' + game}>
        <div className="match-title">
          <img src={'/games/' + game + '.webp'} alt="" />
          <h2>{view?.flexible ? 'Any game' : catalog[game].name}</h2>
        </div>
        <Seats />
        <p role="status" className="searching">
          {view?.queue ? 'Finding an opponent' : 'Connecting'}
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </p>
        <div className="meta">
          <span className="dot" />
          {view?.flexible
            ? 'All 8 games'
            : active + ' active ' + (active === 1 ? 'player' : 'players')}{' '}
          · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </div>
        {!!view?.practice?.online && (
          <small className="estimate">Human matches first · computer fallback available</small>
        )}
        {view?.typicalWait !== undefined && (
          <small className="estimate">
            Typical wait · {view.typicalWait < 5 ? 'under 5s' : 'about ' + view.typicalWait + 's'}
          </small>
        )}
        <div className="search-controls">
          <label>
            <input
              type="checkbox"
              checked={!!view?.flexible}
              disabled={!view?.queue}
              onChange={(e) => send({ type: 'flex', accept: e.target.checked })}
            />
            Accept any game
          </label>
          <button onClick={cancel} className="secondary">
            Cancel search
          </button>
        </div>
        <WaitingExtras />
        <details className="wait-rules">
          <summary>How to play {catalog[game].name}</summary>
          <p>{catalog[game].rules}</p>
        </details>
      </div>
    </main>
  )
}
const smiles = ['👋', '😂', '👏', '🤔', '😅', '🙌', '🤝', '🎉', '😎', '❤️', '😮', '👍']
function Chat({
  r,
  send,
  show,
  visible,
}: {
  visible: boolean
  r: RoomView
  send: Send
  show: Show
}) {
  const [input, set] = useState('')
  const [emojis, showEmojis] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const typing = useRef(0)
  const last = r.messages.at(-1)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [last?.at, r.left, r.typing, visible])
  const guess =
    r.state.kind === 'draw' && r.me !== r.state.turn && !r.state.reveal && !r.state.result
  return (
    <aside className="panel chat" aria-label="Chat panel">
      <div className="row between chathead">
        <h2 className="row">
          <MessageCircle />
          Chat
        </h2>
        <small>
          <LockKeyhole size={15} />
          Private room
        </small>
      </div>
      <div ref={log} className="messages" role="log" aria-label="Messages">
        <p className="match-text">
          You matched with <b>{r.names[other(r.me)]}</b>.<br />
          {r.computer ? 'Computer opponent · game-only chat' : 'Say hello!'}
        </p>
        {r.messages.map((m, i) => (
          <div key={m.at + '-' + i} className={'message ' + (r.me === m.from ? 'mine' : 'theirs')}>
            <div>{m.text}</div>
          </div>
        ))}
        {r.left ? (
          <p className="match-text">Your opponent left.</p>
        ) : !r.present ? (
          <p className="match-text">Your opponent is reconnecting…</p>
        ) : (
          r.typing && (
            <small className="typing">
              {r.names[other(r.me)]} is typing
              <span aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </small>
          )
        )}
      </div>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          if (input.trim() && !r.left) {
            send({ type: 'chat', text: input.trim() })
            set('')
            showEmojis(false)
            field.current?.focus()
          }
        }}
      >
        {emojis && (
          <div className="emojis">
            {smiles.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  set((x) => (x + s).slice(0, 300))
                  showEmojis(false)
                  field.current?.focus()
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <input
          autoComplete="off"
          enterKeyHint="send"
          aria-label="Chat message"
          ref={field}
          placeholder={r.left ? 'Chat ended' : guess ? 'Type a guess…' : 'Type a message…'}
          value={input}
          disabled={r.left}
          maxLength={300}
          onFocus={() => showEmojis(false)}
          onChange={(e) => {
            set(e.target.value)
            if (Date.now() - typing.current > 1500) {
              send({ type: 'typing' })
              typing.current = Date.now()
            }
          }}
        />
        <button
          type="button"
          className="bare"
          aria-label="Emoji"
          aria-expanded={emojis}
          disabled={r.left}
          onClick={() => showEmojis((x) => !x)}
        >
          <Smile />
        </button>
        <button
          aria-label="Send message"
          className="icon primary"
          disabled={!input.trim() || r.left}
        >
          <Send size={18} />
        </button>
      </form>
      <div className="safety-actions">
        {!r.computer && (
          <button disabled={r.reported} onClick={() => show('report')}>
            <Flag />
            {r.reported ? 'Reported' : 'Report'}
          </button>
        )}
        <button onClick={() => show('block')}>
          <Ban />
          Block
        </button>
      </div>
    </aside>
  )
}
function Room({ r, send, show, offset }: { r: RoomView; send: Send; show: Show; offset: number }) {
  const { me, state } = r,
    opp = other(me),
    result = state.result
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 840px)').matches)
  const [chat, setChat] = useState(false)
  const [readAt, setReadAt] = useState(0)
  const switcher = useRef<HTMLDivElement>(null)
  const latest = r.messages.at(-1)?.at ?? 0
  const unread = r.messages.filter((m) => m.from !== me && m.at > readAt).length
  const guessing = state.kind === 'draw' && me !== state.turn && !state.reveal && !result && !r.left
  useEffect(() => {
    const media = window.matchMedia('(max-width: 840px)')
    const update = () => setCompact(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!compact || chat) setReadAt(latest)
  }, [latest, compact, chat])
  const sketchTurn = state.kind === 'draw' ? (state.reveal ? 'reveal' : state.turn) : undefined
  useEffect(() => setChat(false), [r.round, sketchTurn])
  const recent = r.messages.at(-1)
  useEffect(() => {
    if (!compact) return
    const viewport = window.visualViewport
    const resize = () => {
      const height = viewport?.height ?? window.innerHeight
      switcher.current?.parentElement?.style.setProperty('--visible-height', height + 'px')
      const field = document.activeElement
      if (field?.matches('.composer input, .race textarea, .sketch-answer input')) {
        field.scrollIntoView({ block: 'nearest' })
      }
    }
    resize()
    viewport?.addEventListener('resize', resize)
    return () => viewport?.removeEventListener('resize', resize)
  }, [compact])
  function selectChat(open: boolean) {
    setChat(open)
    requestAnimationFrame(() => switcher.current?.scrollIntoView({ block: 'start' }))
  }
  const next = () => (result || r.left ? send({ type: 'next' }) : show('next'))
  const needsPick = state.kind === 'rps' && state.picks[me] === null && !result && !r.left
  const ownTurn =
    !result &&
    !r.left &&
    state.turn === me &&
    !['draw', 'type', 'rps'].includes(state.kind) &&
    (state.kind !== 'ships' || state.ready.every(Boolean))
  return (
    <main className="room">
      {(result?.winner === me || result?.winner === 'both') && <Confetti key={r.round} />}
      <div className="room-bar row between">
        <div className="row">
          <h1>{catalog[r.game].name}</h1>
          <button onClick={() => show('rules')} className="bare" aria-label="How to play">
            <CircleHelp />
          </button>
        </div>
        <button
          className="secondary disconnect"
          onClick={() => (r.left ? send({ type: 'leave' }) : show('leave'))}
        >
          <LogOut />
          {r.left ? 'All games' : 'Disconnect'}
        </button>
      </div>
      {compact && (
        <div ref={switcher} className="room-switch" role="group" aria-label="Room view">
          <button
            className={chat && needsPick ? 'pick-needed' : undefined}
            aria-pressed={!chat}
            onClick={() => selectChat(false)}
          >
            <Gamepad2 size={19} />
            {chat && (result || r.left)
              ? 'Result'
              : chat && needsPick
                ? 'Your move'
                : chat && ownTurn
                  ? 'Your turn'
                  : 'Game'}
          </button>
          <button aria-pressed={chat} onClick={() => selectChat(true)}>
            <MessageCircle size={17} />
            {guessing ? 'Guess & chat' : 'Chat'}
            {!chat && unread > 0 && <b aria-label={unread + ' unread'}>{unread}</b>}
          </button>
        </div>
      )}
      <div
        className={
          'room-content' + (compact && chat ? ' chatting' : '') + (guessing ? ' guessing' : '')
        }
      >
        <section className="panel table">
          <div className="players">
            {[me, opp].map((side, i) => (
              <div className="player" key={side}>
                <span className={'avatar side' + side}>
                  <Smile />
                </span>
                <div>
                  <strong>
                    {r.names[side]}
                    {i === 0 ? ' (you)' : r.computer ? ' (computer)' : ''}
                  </strong>
                  <small>
                    {i === 1 && r.left
                      ? 'Left'
                      : i === 1 && !r.present
                        ? 'Reconnecting'
                        : state.kind === 'chess'
                          ? side
                            ? 'Black'
                            : 'White'
                          : state.kind === 'tic'
                            ? side
                              ? 'O'
                              : 'X'
                            : state.kind === 'four'
                              ? side
                                ? 'Yellow'
                                : 'Red'
                              : state.kind === 'draw'
                                ? side !== state.turn
                                  ? 'Guesser'
                                  : 'Artist'
                                : state.kind === 'rps' || state.kind === 'dots'
                                  ? state.scores[side] + (state.scores[side] === 1 ? ' pt' : ' pts')
                                  : state.kind === 'type'
                                    ? Math.floor(
                                        (100 * state.progress[side]) / state.passage.length,
                                      ) + '%'
                                    : state.kind === 'ships' && state.ready[side]
                                      ? 'Ready'
                                      : 'Setting up'}
                  </small>
                </div>
              </div>
            ))}
            <span className="versus">vs</span>
          </div>
          {(r.left || result) && (
            <div className="result" role="status">
              <Buddies
                mood={
                  r.left
                    ? 'wave'
                    : result?.winner === me || result?.winner === 'both'
                      ? 'win'
                      : result?.winner === 'tie'
                        ? 'tie'
                        : 'loss'
                }
              />
              <strong>
                {result && <Trophy size={20} />}
                {result
                  ? result.winner === 'both'
                    ? 'You both won!'
                    : result.winner === 'tie'
                      ? 'It’s a draw'
                      : result.winner === 'none'
                        ? 'Round over'
                        : result.winner === me
                          ? 'You won!'
                          : 'You lost'
                  : 'Opponent disconnected'}
              </strong>
              <span>
                {result?.detail}{' '}
                {r.left
                  ? 'Your opponent left the room.'
                  : r.rematch[opp]
                    ? 'They want a rematch!'
                    : ''}
              </span>
              <div className="row">
                {!r.left && (
                  <button
                    className="primary"
                    onClick={() => send({ type: 'rematch' })}
                    disabled={r.rematch[me]}
                  >
                    <RefreshCw />
                    {r.rematch[me] ? 'Requested' : r.rematch[opp] ? 'Accept rematch' : 'Rematch'}
                  </button>
                )}
                <button className={r.left ? 'primary' : 'secondary'} onClick={next}>
                  <Shuffle />
                  New opponent
                </button>
              </div>
            </div>
          )}
          {!r.left && (
            <div className="board-space">
              <Board
                key={r.round}
                guess={(text) => send({ type: 'chat', text })}
                latest={
                  state.kind === 'draw' && recent && recent.at >= state.until - 60000
                    ? (recent.from === me ? 'You: ' : r.names[recent.from] + ': ') + recent.text
                    : undefined
                }
                state={state}
                me={me}
                move={(move) => send({ type: 'move', move })}
                offset={offset}
                myTurn={ownTurn}
              />
            </div>
          )}
          {!result && !r.left && (
            <div className="table-actions between row">
              <button onClick={() => show('resign')}>
                <Flag />
                Resign
              </button>
              <button onClick={next}>
                <Shuffle />
                New opponent
              </button>
            </div>
          )}
        </section>
        <Chat visible={!compact || chat} r={r} send={send} show={show} />
      </div>
    </main>
  )
}

export default function App() {
  const { view, send, online, notice, clock } = useArena()
  const [dialog, show] = useState<DialogKind>()
  const [dark, setDark] = useState(false),
    [sound, setSound] = useState(true)
  const [reason, select] = useState(reasons[0])
  const r = view?.room,
    queue = view?.queue
  useStats(r, online)
  const last = r?.messages.at(-1)
  const was = useRef<RoomView | undefined>(undefined)
  const [choice, setChoice] = useState<Game>()
  useEffect(() => {
    try {
      setDark(localStorage.getItem('tp.theme') === 'dark')
      const audible = localStorage.getItem('tp.sound') !== 'off'
      enableSound(audible)
      setSound(audible)
    } catch {
      /* Storage can be disabled. */
    }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    if (online && choice) {
      send({ type: 'join', game: choice })
      setChoice(undefined)
    }
  }, [online, choice, send])
  useEffect(() => {
    const prev = was.current
    if (r && (!prev || prev.id !== r.id || prev.round !== r.round)) chime(524, 784)
    else if (
      r?.state.kind === 'draw' &&
      prev?.state.kind === 'draw' &&
      r.state.reveal &&
      !prev.state.reveal
    ) {
      if (r.state.first?.earned) chime(587, 784, 988)
      else chime(392, 294)
    } else if (
      r?.state.kind === 'draw' &&
      prev?.state.kind === 'draw' &&
      r.state.turn !== prev.state.turn
    )
      chime(524, 784)
    else if (r?.state.result && !prev?.state.result) {
      if (r.state.result.winner === r.me || r.state.result.winner === 'both')
        chime(523, 659, 784, 1047)
      else chime(440, 330)
    } else if (r && last && last.from !== r.me && prev?.messages.at(-1)?.at !== last.at) chime(740)
    else if (r && prev) playMove(prev, r)
    was.current = r
  }, [r, last])
  useEffect(() => {
    show(undefined)
    window.scrollTo(0, 0)
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]') && queue)
        send({ type: 'cancel' })
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [r?.id, queue, send])
  const exit = () => {
    if (r && !r.left) show('leave')
    else if (r) send({ type: 'leave' })
    else if (queue) send({ type: 'cancel' })
    else {
      setChoice(undefined)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }
  function confirm(cmd: Action) {
    send(cmd)
    show(undefined)
  }
  const titles = {
    stats: 'My stats',
    help: 'How it works',
    safety: 'Play safely',
    privacy: 'Privacy',
    rules: 'How to play',
    report: 'Report player',
    block: 'Block this player?',
    leave: 'Leave the room?',
    resign: 'Resign this game?',
    next: 'Find a new opponent?',
  }
  return (
    <div className="shell">
      <header className="between row">
        <button className="brand row" aria-label="TwoPlayers home" onClick={exit}>
          <Buddies
            mood={
              r?.left
                ? 'wave'
                : r?.state.result
                  ? 'cheer'
                  : queue || choice
                    ? 'search'
                    : view?.online === 1
                      ? 'sleep'
                      : 'idle'
            }
          />
          TwoPlayers
        </button>
        <div className="row tools">
          <div className="total" role="status">
            <span className={'dot ' + (online ? '' : 'quiet')} />
            {online
              ? view?.online.toLocaleString() + ' online'
              : view
                ? 'Reconnecting'
                : 'Connecting'}
          </div>
          <button
            className="icon"
            aria-label={sound ? 'Mute sound' : 'Enable sound'}
            title={sound ? 'Mute sound' : 'Enable sound'}
            onClick={() => {
              enableSound(!sound)
              setSound(!sound)
              try {
                localStorage.setItem('tp.sound', sound ? 'off' : 'on')
              } catch {}
              if (!sound) chime(580, 730)
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className="icon"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => {
              setDark(!dark)
              try {
                localStorage.setItem('tp.theme', dark ? 'light' : 'dark')
              } catch {}
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      {r ? (
        <Room key={r.id} r={r} send={send} show={show} offset={clock.current} />
      ) : queue || choice ? (
        <Waiting
          view={online ? view : undefined}
          send={send}
          game={(queue || choice)!}
          cancel={() => {
            setChoice(undefined)
            if (online) send({ type: 'cancel' })
          }}
          active={view?.active[(queue || choice)!] ?? 0}
        />
      ) : (
        <Home
          view={online ? view : undefined}
          show={show}
          choose={(game) => {
            chime(480)
            if (online) send({ type: 'join', game })
            else setChoice(game)
          }}
        />
      )}
      {dialog && (
        <Modal title={titles[dialog]} close={() => show(undefined)}>
          {dialog === 'stats' && <StatsPanel />}
          {dialog === 'help' && <How />}
          {dialog === 'safety' && (
            <div className="explain">
              <div>
                <HandHeart />
                <p>
                  <b>Keep it friendly</b>Don’t harass others or share sexual content, personal
                  details or links. Chat filters can miss things.
                </p>
              </div>
              <div>
                <Flag />
                <p>
                  <b>Report a problem</b>Choose Report below the chat to flag a player with the last
                  12 messages for review.
                </p>
              </div>
              <div>
                <Ban />
                <p>
                  <b>You’re in control</b>Disconnect anytime. Block ends the match and avoids that
                  browser in future matches.
                </p>
              </div>
            </div>
          )}
          {dialog === 'privacy' && (
            <>
              <p>
                Matches use random nicknames. Your browser stores an anonymous device key for
                blocks, a session key for reconnecting, your sound and theme settings, and your
                local play statistics.
              </p>
              <p>
                The server processes game moves and chat for your room. Only the two players see the
                live chat. A report saves the reason, anonymous identifiers and up to 12 recent
                messages for review.
              </p>
              <p>
                Blocks depend on browser storage. Clearing it or switching browsers can reset them.
                Never share private information.
              </p>
            </>
          )}
          {dialog === 'rules' && r && (
            <div className="explain">
              <div>
                <Lightbulb />
                <p>
                  <b>{catalog[r.game].name}</b>
                  {catalog[r.game].rules}
                </p>
              </div>
            </div>
          )}
          {dialog === 'report' && (
            <>
              <p>Choose a reason. Up to 12 recent chat messages will be included.</p>
              {reasons.map((x) => (
                <label className="reason" key={x}>
                  <input
                    type="radio"
                    name="reason"
                    checked={reason === x}
                    onChange={() => select(x)}
                  />
                  {x}
                </label>
              ))}
              <button className="primary wide" onClick={() => confirm({ type: 'report', reason })}>
                Submit report
              </button>
            </>
          )}
          {(dialog === 'leave' ||
            dialog === 'next' ||
            dialog === 'resign' ||
            dialog === 'block') && (
            <>
              <p>
                {
                  {
                    leave: 'This will close your game and chat with this player.',
                    next: 'Your current game and chat will close. We’ll look for someone else to play the same game.',
                    resign: 'Your opponent will win this round. You can still chat or play again.',
                    block: 'You’ll leave this room and won’t be matched with this browser again.',
                  }[dialog]
                }
              </p>
              <div className="row confirm">
                <button className="secondary" onClick={() => show(undefined)}>
                  Cancel
                </button>
                <button
                  className={dialog === 'block' ? 'danger' : 'primary'}
                  onClick={() => confirm({ type: dialog })}
                >
                  {
                    {
                      leave: 'Disconnect',
                      next: 'Find opponent',
                      resign: 'Resign',
                      block: 'Block player',
                    }[dialog]
                  }
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
