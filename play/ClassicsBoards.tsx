import { useState, useEffect } from 'react'
import { Crown } from 'lucide-react'
import { other } from './catalog'
import type { Side, Move, Base } from './catalog'
import { alphabet, correct, owner, pits, slideMoves, steps, store } from './classics'
import type { Checkers, Mancala, Slider, Letters } from './classics'

type Props<T> = { s: T & Base; me: Side; move: (m: Move) => void }

export function CheckerBoard({ s, me, move }: Props<Checkers>) {
  const [picked, select] = useState<number>()
  const enabled = !s.result && me === s.turn
  const legal = enabled ? steps(s, me) : []
  const from = s.chain ?? picked
  const jump = legal[0]?.jump !== undefined
  return (
    <>
      <small className="puzzle-note" role="status">
        {!enabled
          ? 'You play ' + (me ? 'black' : 'red')
          : s.chain !== undefined
            ? 'Keep jumping with the same piece'
            : jump
              ? 'Capture required · Jump a piece'
              : from !== undefined
                ? 'Choose a highlighted square'
                : 'Select a piece to move'}
      </small>
      <div className="checker-board">
        {s.pieces.map((_, index) => {
          const i = me ? 63 - index : index
          const piece = s.pieces[i]
          const dest = legal.find((x) => x.checker === from && x.landing === i)
          const canPick = legal.some((x) => x.checker === i)
          const label = 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8))
          return (
            <button
              key={i}
              aria-label={
                label +
                ' ' +
                (piece
                  ? (owner(piece) === me ? 'Your ' : 'Their ') + (piece > 2 ? 'king' : 'piece')
                  : dest
                    ? 'Move here'
                    : 'empty')
              }
              disabled={!canPick && !dest}
              className={[
                ((i % 8) + Math.floor(i / 8)) % 2 ? 'dark-square' : '',
                dest ? 'target' : '',
                from === i && enabled ? 'selected' : '',
                i === s.last ? 'previous' : '',
                canPick ? 'can-pick' : '',
              ].join(' ')}
              onClick={() => {
                if (dest) {
                  move({ checker: dest.checker, landing: i })
                  select(undefined)
                } else select(picked === i ? undefined : i)
              }}
            >
              {!!piece && (
                <i className={owner(piece) ? 'black-chip' : 'red-chip'}>
                  {piece > 2 && <Crown fill="currentColor" />}
                </i>
              )}
            </button>
          )
        })}
      </div>
    </>
  )
}

export function MancalaBoard({ s, me, move }: Props<Mancala>) {
  const them = other(me)
  function pit(i: number) {
    const n = s.pits[i],
      mine = pits(me).includes(i)
    return (
      <button
        key={i}
        className={s.last === i ? 'landed' : ''}
        aria-label={(mine ? 'Your' : 'Their') + ' pit ' + ((i % 7) + 1) + ', ' + n + ' stones'}
        disabled={!!s.result || s.turn !== me || !mine || !n}
        onClick={() => move({ cell: i })}
      >
        <span aria-hidden="true">
          {Array.from({ length: Math.min(n, 9) }, (_, k) => (
            <i key={k} />
          ))}
        </span>
        <b>{n}</b>
      </button>
    )
  }
  return (
    <>
      <small className="puzzle-note">
        {s.last === store(me) && !s.result
          ? 'Extra turn · Choose a pit'
          : 'Pick from your row · Sow towards the right'}
      </small>
      <div className="kalah">
        <div className="banks">
          <strong>Their store · {s.pits[store(them)]}</strong>
          <span>Opponent</span>
        </div>
        <div className="pits">
          {pits(them).reverse().map(pit)}
          {pits(me).map(pit)}
        </div>
        <div className="banks">
          <span>Your row →</span>
          <strong>Your store · {s.pits[store(me)]}</strong>
        </div>
      </div>
    </>
  )
}
export function WordBoard({ s, me, move }: Props<Letters>) {
  const last = s.previous.at(-1)
  return (
    <div className="word-board">
      <small>
        {s.category} · Word {Math.min(3, 1 + s.previous.length)} of 3
      </small>
      <div className="word-slots" aria-live="polite">
        {Array.from(s.word, (letter, i) => (
          <strong key={i}>{letter}</strong>
        ))}
      </div>
      <div className="letters-pad">
        {Array.from(alphabet, (letter, i) => (
          <button
            key={letter}
            className={!s.guesses.includes(i) ? '' : s.word.includes(letter) ? 'right' : 'wrong'}
            disabled={!!s.result || s.turn !== me || s.guesses.includes(i)}
            onClick={() => move({ cell: i })}
          >
            {letter}
          </button>
        ))}
      </div>
      <small role="status">
        {last && !s.result ? 'Last word · ' + last : '1 point per letter · +1 for the last guess'}
      </small>
    </div>
  )
}
export function SlidingBoard({ s, me, move, offset }: Props<Slider> & { offset: number }) {
  const [now, setNow] = useState(Date.now)
  const wait = Math.ceil((s.start - now - offset) / 1000)
  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(15, s.start - (Date.now() + offset) - (wait - 1) * 1000 + 10),
    )
    return () => clearTimeout(timer)
  }, [wait, s.start, offset])
  const board = s.boards[me]
  const choices = slideMoves(board)
  return (
    <>
      <div className="puzzle-clues" role="status">
        <small>
          You {correct(board)}/8 · Opponent {correct(s.boards[other(me)])}/8
        </small>
        <strong>
          {s.result
            ? 'Finished'
            : wait > 0
              ? 'Starting in ' + wait
              : 'Arrange 1–8 · Leave the last space empty'}
        </strong>
      </div>
      <div className="slide-grid">
        {board.map((tile, i) => (
          <button
            key={tile}
            disabled={wait > 0 || !!s.result || !choices.includes(i)}
            aria-label={tile ? 'Tile ' + tile : 'Empty space'}
            className={!tile ? 'gap' : tile === i + 1 ? 'placed' : ''}
            onClick={() => move({ cell: i })}
          >
            {tile || ''}
          </button>
        ))}
      </div>
      <small>{s.count[me]} moves · Tap a tile next to the gap</small>
    </>
  )
}
