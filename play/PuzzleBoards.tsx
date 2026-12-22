import { useState } from 'react'
import { Circle, Heart, Star, Triangle } from 'lucide-react'
import { animals, pairs } from './puzzles'
import type { Triple, Animal, MemoryGame } from './puzzles'
import type { Side, Move, Grid, Base } from './catalog'
import { chime } from './sounds'

type Props<T> = { s: T & Base; me: Side; move: (m: Move) => void }
export function FiveBoard({ s, me, move }: Props<Grid>) {
  return (
    <>
      <small className="puzzle-note">
        <i className={'stone stone-' + (me + 1)} />
        Connect five of your stones
      </small>
      <div className="five-grid">
        {s.cells.map((v, i) => (
          <button
            key={i}
            aria-label={
              String.fromCharCode(65 + (i % 9)) +
              (Math.floor(i / 9) + 1) +
              ', ' +
              (v ? (v === me + 1 ? 'your stone' : 'opponent stone') : 'empty')
            }
            className={s.win?.includes(i) ? 'in-line' : s.last === i ? 'new-stone' : ''}
            disabled={!!s.result || s.turn !== me || !!v}
            onClick={() => move({ cell: i })}
          >
            {v !== 0 && <i className={'stone stone-' + v} />}
          </button>
        ))}
      </div>
    </>
  )
}
export function AnimalBoard({ s, me, move }: Props<Animal>) {
  const last = s.solved.at(-1)
  return (
    <>
      <div className="puzzle-clues" aria-live="polite">
        <small>
          {last === undefined
            ? 'Who am I?'
            : 'Solved · ' + animals[last][1] + (s.result ? '' : '  /  Next animal')}
        </small>
        <strong>{s.clues.join(' ')}</strong>
      </div>
      <div className="puzzle-grid animals">
        {animals.map(([face, name], i) => {
          const gone = s.solved.includes(i) || s.misses.includes(i)
          return (
            <button
              key={name}
              disabled={!!s.result || s.turn !== me || gone}
              onClick={() => move({ cell: i })}
              className={s.solved.includes(i) ? 'found' : gone ? 'missed' : ''}
            >
              <span aria-hidden="true">{face}</span>
              {name}
            </button>
          )
        })}
      </div>
    </>
  )
}
export function MemoryBoard({ s, me, move }: Props<MemoryGame>) {
  return (
    <>
      <small className="puzzle-note" role="status">
        {s.result
          ? 'All cards revealed'
          : s.open.length === 2
            ? 'No pair · Pick any free card'
            : s.open.length
              ? 'Find its twin'
              : 'Flip two cards · Match to go again'}
      </small>
      <div className="puzzle-grid memory-grid">
        {s.deck.map((face, i) => {
          const owner = s.owners[i]
          const label = owner
            ? owner === me + 1
              ? 'Your pair'
              : 'Opponent’s pair'
            : face < 0
              ? 'Face down'
              : 'Face up'
          return (
            <button
              key={i}
              aria-label={'Card ' + (i + 1) + ' · ' + label + (face >= 0 ? ' ' + pairs[face] : '')}
              className={
                owner
                  ? owner === me + 1
                    ? 'found'
                    : 'theirs'
                  : face >= 0
                    ? 'shown'
                    : 'hidden-card'
              }
              disabled={
                !!s.result ||
                s.turn !== me ||
                !!owner ||
                (s.open.length === 1 && s.open.includes(i))
              }
              onClick={() => move({ cell: i })}
            >
              <span key={face}>{face < 0 ? '?' : pairs[face]}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}
const shapes = [Circle, Star, Triangle, Heart]
const names = ['circle', 'star', 'triangle', 'heart']
const colors = ['coral', 'blue', 'gold']
export function TripleBoard({ s, me, move }: Props<Triple>) {
  const [selection, select] = useState<number[]>([])
  const [wrong, error] = useState(false)
  function tap(i: number) {
    error(false)
    if (selection.includes(i)) {
      select(selection.filter((x) => x !== i))
      return
    }
    const trio = [...selection, i]
    if (trio.length < 3) {
      select(trio)
      chime(380 + trio.length * 90)
      return
    }
    select([])
    if (!trio.every((x) => s.tiles[x] === s.tiles[i])) {
      error(true)
      chime(300, 210)
      return
    }
    move({ trio, stage: s.stage })
  }
  return (
    <>
      <div className="puzzle-clues" role="status">
        <small>
          {s.last === undefined
            ? 'First to five'
            : s.last === me
              ? 'You found a triple!'
              : 'Opponent found a triple'}
        </small>
        <strong>
          {wrong
            ? 'Try again · Same shape and colour'
            : s.result
              ? 'Round over'
              : 'Find three identical tiles · ' + selection.length + '/3'}
        </strong>
      </div>
      <div className="puzzle-grid triple-grid">
        {s.tiles.map((tile, i) => {
          const Icon = shapes[tile % 4],
            color = colors[Math.floor(tile / 4)]
          return (
            <button
              key={i}
              className={color}
              disabled={!!s.result}
              aria-pressed={selection.includes(i)}
              aria-label={color + ' ' + names[tile % 4] + ' · tile ' + (i + 1)}
              onClick={() => tap(i)}
            >
              <Icon fill="currentColor" strokeWidth={1.7} />
            </button>
          )
        })}
      </div>
    </>
  )
}
