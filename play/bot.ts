import { alphabet, distance, slide, slideMoves, steps, pits, sow, store } from './classics.ts'
import { Chess } from 'chess.js'
import { boxEdges } from './catalog.ts'
import type { Grid, State, Move } from './catalog.ts'
import { pick, winningLine } from '../server/games.ts'
import { candidates } from '../server/puzzles.ts'

function best(options: number[], score: (i: number) => number) {
  let best = -Infinity
  let choices: number[] = []
  for (const i of options) {
    const points = score(i)
    if (points > best) {
      choices = [i]
      best = points
    } else if (points === best) choices.push(i)
  }
  return pick(choices)
}
const empty = (xs: number[]) => xs.flatMap((v, i) => (v ? [] : [i]))
function grid(s: Grid) {
  const w = s.kind === 'tic' ? 3 : s.kind === 'five' ? 9 : 7
  const legal = empty(s.kind === 'four' ? s.cells.slice(0, 7) : s.cells)
  const copy = { ...s, cells: s.cells.slice() }
  return best(legal, (col) => {
    let i = col
    if (s.kind === 'four') while (copy.cells[i + 7] === 0) i += 7
    copy.cells[i] = 2
    const win = winningLine(copy, i)
    copy.cells[i] = 1
    const block = winningLine(copy, i)
    copy.cells[i] = 0
    if (win) return 100000
    if (block) return 50000
    const x = i % w,
      y = Math.floor(i / w),
      center = (w - 1) / 2
    let score = -Math.abs(x - center) - Math.abs(y - center)
    // Prefer extending continuous runs and interrupting threats.
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ]) {
      for (const mark of [1, 2]) {
        let count = 0
        for (const step of [1, -1]) {
          let a = x + dx * step,
            b = y + dy * step
          while (a >= 0 && a < w && s.cells[b * w + a] === mark) {
            count++
            a += dx * step
            b += dy * step
          }
        }
        score += (mark === 2 ? 1.2 : 1) * 4 ** count
      }
    }
    return score
  })
}

// The bot gets the same filtered board as a guest. Its memory only contains
// cards that have already been revealed to both players.
export function botMove(
  s: State,
  now: number,
  known = new Map<number, number>(),
): Move | undefined {
  if (s.result) return
  switch (s.kind) {
    case 'slide': {
      if (now < s.start) return
      const cell = slideHint(s.boards[1])
      return cell === undefined ? undefined : { cell }
    }
    case 'rps':
      return s.picks[1] === null ? { choice: pick([0, 1, 2]) } : undefined
    case 'type':
      return now >= s.start
        ? { text: s.passage.slice(0, Math.floor((now - s.start) / 300)) }
        : undefined
    case 'ships':
      if (!s.ready[1]) return { ready: true }
      if (!s.ready[0] || s.turn !== 1) return
      return {
        cell: best(
          empty(s.shots[1]),
          (i) =>
            [i - 7, i + 7, i % 7 ? i - 1 : -1, i % 7 < 6 ? i + 1 : -1].filter(
              (n) => s.shots[1][n] === 2,
            ).length,
        ),
      }
    case 'triple': {
      const target = s.tiles.find((v) => s.tiles.filter((t) => t === v).length === 3)
      return { stage: s.stage, trio: s.tiles.flatMap((v, i) => (v === target ? [i] : [])) }
    }
    case 'draw':
      return
  }
  if (s.turn !== 1) return
  switch (s.kind) {
    case 'four':
    case 'five':
    case 'tic':
      return { cell: grid(s) }
    case 'checkers': {
      const legal = steps(s, 1)
      if (!legal.length) return
      const promoting = legal.filter((m) => m.landing >= 56 && s.pieces[m.checker] === 2)
      return pick(promoting.length ? promoting : legal)
    }
    case 'mancala':
      return {
        cell: best(
          pits(1).filter((i) => s.pits[i]),
          (i) => {
            const { next, last } = sow(s.pits, 1, i)
            return next[store(1)] - next[store(0)] + (last === store(1) ? 2 : 0)
          },
        ),
      }
    case 'word': {
      const letters = Array.from('ETAOINSHRDLUCMFPGWYBVKXJQZ', (c) => alphabet.indexOf(c)).filter(
        (n) => !s.guesses.includes(n),
      )
      return { cell: pick(letters.slice(0, 5)) }
    }
    case 'chess': {
      const options = new Chess(s.fen).moves({ verbose: true })
      if (!options.length) return
      const values = { k: 0, q: 9, b: 3, n: 3, r: 5, p: 1 }
      const index = best(
        options.map((_, i) => i),
        (i) => {
          const m = options[i]
          return (
            (m.san.endsWith('#') ? 100 : 0) +
            (m.captured ? values[m.captured] : 0) +
            (m.promotion ? values[m.promotion] : 0) +
            (m.san.endsWith('+') ? 1 : 0) +
            (/[de][45]/.test(m.to) ? 0.7 : 0) +
            Math.random()
          )
        },
      )
      const { from, to, promotion } = options[index]
      return { from, to, promotion }
    }
    case 'dots':
      return {
        cell: best(empty(s.edges), (i) =>
          s.boxes.reduce((score, _, b) => {
            const edges = boxEdges(b)
            if (!edges.includes(i)) return score
            const filled = edges.filter((e) => s.edges[e]).length
            return score + (filled === 3 ? 4 : filled === 2 ? -1 : 0)
          }, 0),
        ),
      }
    case 'animal':
      return { cell: pick(candidates(s)) }
    case 'memory': {
      const first = s.open.length === 1 ? s.open[0] : -1
      const options = empty(s.owners).filter((i) => i !== first)
      const match = options.find(
        (i) =>
          known.has(i) &&
          (first >= 0
            ? known.get(i) === s.deck[first]
            : options.some((j) => i !== j && known.get(j) === known.get(i))),
      )
      const unseen = options.filter((i) => !known.has(i))
      return { cell: match ?? pick(unseen.length ? unseen : options) }
    }
  }
}

// The deal is at most 20 steps from the goal. Use the Manhattan lower
// bound to avoid building a search tree in memory on mobile.
export function slideHint(board: number[]) {
  function search(current: number[], left: number, avoid: number): number | undefined {
    if (distance(current) > left) return
    if (!left) return -1
    for (const i of slideMoves(current)) {
      if (i === avoid) continue
      const next = slide(current, i)
      if (distance(next) === 0 || search(next, left - 1, current.indexOf(0)) !== undefined) return i
    }
  }
  for (let n = distance(board); n <= 20; n += 2) {
    const hint = search(board, n, -1)
    if (hint !== undefined && hint >= 0) return hint
  }
}
