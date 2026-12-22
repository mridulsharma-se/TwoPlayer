import { useCallback, useEffect, useState } from 'react'
import { Bot, RefreshCw, Shuffle, ArrowLeft } from 'lucide-react'
import { catalog } from './catalog'
import type { Action, Game, Move, Side, State } from './catalog'
import { Board } from './Board'
import { Confetti } from './Arcade'
import { chime, playMove } from './sounds'
import { createGame, finishSketch, play, tick, visibleState } from '../server/games'
import { botMove } from './bot'
import { nextStroke, recognize, shapeWord, sketchWord } from './sketchBot'

type Props = { game: Game; send: (action: Action) => void }
export default function Practice({ game, send }: Props) {
  const [round, rematch] = useState(1)
  return (
    <main className="room practice">
      <div className="room-bar row between">
        <h1>{catalog[game].name}</h1>
        <button className="secondary" onClick={() => send({ type: 'cancel' })}>
          <ArrowLeft />
          Games
        </button>
      </div>
      <PracticeRound
        key={round}
        game={game}
        again={() => rematch((n) => n + 1)}
        find={() => send({ type: 'join', game })}
      />
    </main>
  )
}
function PracticeRound({ game, again, find }: { game: Game; again: () => void; find: () => void }) {
  // The local engine alone sees hidden cards, ships, choices and answers.
  const [engine] = useState(() => {
    const state = createGame(game, Date.now())
    if (state.kind === 'draw') state.word = shapeWord()
    return { state, known: new Map<number, number>() }
  })
  const [s, set] = useState(() => visibleState(engine.state, 0))
  const [feedback, tell] = useState('')
  const publish = useCallback(
    (next: State) => {
      const before = engine.state
      engine.state = next
      const visible = visibleState(next, 0)
      if (visible.kind === 'memory') {
        for (const i of visible.open) engine.known.set(i, visible.deck[i])
      }
      if (next.result) {
        if (next.result.winner === 0 || next.result.winner === 'both') chime(523, 659, 784, 1047)
        else chime(440, 330)
      } else playMove({ state: before }, { state: next, me: 0 })
      set(visible)
    },
    [engine],
  )
  const advance = useCallback(() => {
    const current = engine.state
    if (current.kind !== 'draw' || Date.now() < current.until || current.result) return false
    const next = structuredClone(current)
    if (!tick(next, Date.now())) return false
    if (current.reveal) {
      next.word = sketchWord()
      tell('')
    }
    publish(next)
    return true
  }, [engine, publish])
  const move = useCallback(
    (m: Move, side: Side = 0) => {
      if (advance()) return
      const next = structuredClone(engine.state)
      if (!play(next, side, m, Date.now())) return
      if (next.kind === 'draw' && 'swapWord' in m && engine.state.kind === 'draw')
        next.word = shapeWord(engine.state.word)
      if (next.kind === 'draw' && next.turn === 0) tell('')
      publish(next)
    },
    [engine, advance, publish],
  )
  const done = !!s.result
  // Race cadence and sketch deadlines must be independent of typing and brush input.
  useEffect(() => {
    if (done || (game !== 'type' && game !== 'slide')) return
    const id = setInterval(
      () => {
        const m = botMove(visibleState(engine.state, 1), Date.now())
        if (m) move(m, 1)
      },
      game === 'type' ? 300 : 1550,
    )
    return () => clearInterval(id)
  }, [engine, move, game, done])
  const deadline = s.kind === 'draw' ? s.until : 0
  useEffect(() => {
    if (!deadline || done) return
    const id = setTimeout(advance, Math.max(0, deadline - Date.now() + 10))
    return () => clearTimeout(id)
  }, [advance, deadline, done])
  useEffect(() => {
    if (s.result || s.kind === 'type' || s.kind === 'slide') return
    const current = engine.state
    if (current.kind === 'draw') {
      if (current.reveal) return
      if (current.turn === 0) {
        if (!current.lines.length) return
        const t = setTimeout(() => {
          if (advance() || engine.state !== current) return
          const answer = recognize(current.lines)
          if (answer === current.word) {
            const next = structuredClone(current)
            finishSketch(next, Date.now(), true)
            tell('')
            publish(next)
          } else
            tell(
              answer
                ? 'Bot guessed ' + answer + ' · Try refining your outline'
                : 'Bot needs a clearer outline',
            )
        }, 850)
        return () => clearTimeout(t)
      }
      const line = nextStroke(current.word, current.lines.length)
      if (!line) return
      const t = setTimeout(() => {
        if (engine.state === current) move({ line }, 1)
      }, 850)
      return () => clearTimeout(t)
    }
    const choice = botMove(visibleState(current, 1), Date.now(), engine.known)
    if (!choice) return
    const delay =
      current.kind === 'triple'
        ? 5500 + Math.random() * 2500
        : current.kind === 'memory'
          ? 1150
          : 750
    const t = setTimeout(() => {
      if (engine.state === current) move(choice, 1)
    }, delay)
    return () => clearTimeout(t)
  }, [s, engine, publish, advance, move])
  function guess(text: string) {
    if (advance()) return
    const next = structuredClone(engine.state)
    if (next.kind !== 'draw' || next.turn !== 1 || next.result) return
    if (text.toLowerCase().replace(/[^a-z]/g, '') !== next.word) {
      tell('“' + text + '” · Try again')
      return
    }
    finishSketch(next, Date.now(), true)
    publish(next)
  }
  const won = s.result?.winner === 0 || s.result?.winner === 'both'
  return (
    <section className="panel table">
      {won && <Confetti />}
      <div className="practice-header row between">
        <strong className="row">
          <Bot size={20} />
          Bot practice
        </strong>
        <span>
          {'scores' in s
            ? 'You ' + s.scores[0] + ' · Bot ' + s.scores[1]
            : game === 'chess'
              ? 'You play white'
              : game === 'tic'
                ? 'You play X'
                : game === 'four' || game === 'checkers'
                  ? 'You play red'
                  : 'You vs bot'}
        </span>
      </div>
      {s.result && (
        <div role="status" className="result">
          <strong>
            {won
              ? 'You won!'
              : s.result.winner === 'tie'
                ? 'It’s a draw'
                : s.result.winner === 'none'
                  ? 'Round over'
                  : 'Bot won'}
          </strong>
          <span>{s.result.detail}</span>
          <button className="primary" onClick={again}>
            <RefreshCw />
            Rematch
          </button>
        </div>
      )}
      <div className="board-space">
        <Board
          state={s}
          me={0}
          myTurn={!done && s.turn === 0}
          offset={0}
          move={move}
          guess={guess}
          latest={
            feedback ||
            (s.kind === 'draw' && s.turn === 0
              ? 'Draw one large outline for the bot to guess.'
              : 'Watch the bot draw and guess the word.')
          }
        />
      </div>
      <div className="table-actions row between">
        <details>
          <summary>How to play</summary>
          <p>
            {game === 'draw'
              ? 'Draw a simple shape. Pause for a moment so the bot can guess. In the second round you guess its drawing.'
              : catalog[game].rules}
          </p>
        </details>
        <button onClick={find}>
          <Shuffle />
          Find a player
        </button>
      </div>
    </section>
  )
}
