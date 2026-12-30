import { Chess } from 'chess.js'
import { boxEdges, other, type Grid, type Base, type Dots, type Ships, type Side } from '../play/catalog.ts'
import { pick } from './games.ts'

const gridLines = (w: number, h: number, n: number) => {
  const lines: number[][] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const xx = x + dx * (n - 1), yy = y + dy * (n - 1)
      if (xx < 0 || xx >= w || yy >= h) continue
      lines.push(Array.from({ length: n }, (_, i) => (y + dy * i) * w + x + dx * i))
    }
  }
  return lines
}
const ticLines = gridLines(3, 3, 3)
const fourLines = gridLines(7, 6, 4)
const empty = (xs: number[]) => xs.flatMap((x, i) => x ? [] : [i])

/** Bounded search: full tic-tac-toe tree; 3–4 plies in connect four. */
export function gridChoice(state: Grid & Base, me: Side, skill: number, fast = false) {
  const four = state.kind === 'four', board = [...state.cells]
  const lines = four ? fourLines : ticLines
  const own = me + 1, enemy = other(me) + 1
  const available = () => four ? [3, 2, 4, 1, 5, 0, 6].filter((c) => !board[c]) : empty(board)
  const drop = (column: number, mark: number) => {
    let i = column
    if (four) while (i + 7 < 42 && !board[i + 7]) i += 7
    board[i] = mark
    return i
  }
  const wins = (mark: number) => lines.some((line) => line.every((i) => board[i] === mark))
  const evaluate = () => {
    let score = 0
    for (const line of lines) {
      let ours = 0, theirs = 0
      for (const i of line) {
        if (board[i] === own) ours++
        if (board[i] === enemy) theirs++
      }
      const weights = [0, 1, 6, 35, 1000]
      if (!theirs) score += weights[ours]
      if (!ours) score -= weights[theirs] * 1.1
    }
    if (four) for (let i = 3; i < 42; i += 7) {
      score += board[i] === own ? 3 : board[i] === enemy ? -3 : 0
    }
    return score
  }
  const search = (mark: number, depth: number, alpha: number, beta: number): number => {
    if (wins(own)) return 10000 + depth
    if (wins(enemy)) return -10000 - depth
    const moves = available()
    if (!moves.length) return 0
    if (!depth) return evaluate()
    const maximize = mark === own
    let best = maximize ? -Infinity : Infinity
    for (const move of moves) {
      const i = drop(move, mark)
      const score = search(maximize ? enemy : own, depth - 1, alpha, beta)
      board[i] = 0
      best = maximize ? Math.max(best, score) : Math.min(best, score)
      if (maximize) alpha = Math.max(alpha, best)
      else beta = Math.min(beta, best)
      if (beta <= alpha) break
    }
    return best
  }
  const options = available()
  if (!options.length) return
  const occupied = board.filter(Boolean).length
  // Standard opening choices don't need an expensive empty-board search.
  if (!four && occupied === 0) return pick([0, 2, 4, 6, 8])
  if (!four && occupied === 1) return board[4] ? pick([0, 2, 6, 8]) : 4
  if (four && occupied === 0) return Math.random() < skill ? 3 : pick([2, 3, 4])
  // Always take an immediate win. Stronger opponents see forks and traps.
  const immediate = options.find((move) => {
    const i = drop(move, own), winning = wins(own)
    board[i] = 0
    return winning
  })
  if (immediate !== undefined) return immediate
  const depth = fast ? Math.min(3, options.length) : four ? (skill > 0.68 ? 4 : 3) : options.length
  const scored = options.map((cell) => {
    const i = drop(cell, own)
    const score = search(enemy, depth - 1, -Infinity, Infinity)
    board[i] = 0
    return { cell, score }
  }).sort((a, b) => b.score - a.score)
  const best = scored[0].score
  const margin = four ? 5 : 0
  const good = scored.filter((x) => x.score >= best - margin)
  // Low/medium skill can occasionally choose a less optimal but plausible move.
  const choice = Math.random() < skill || best >= 9000
    ? good : scored.slice(0, Math.min(3, scored.length))
  return pick(choice).cell
}

const pieceValue: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

/** Chess: prioritize development, center control, mates and threatened pieces.
 * A bounded tactical look-ahead avoids expensive full-engine search. */
export function chessChoice(fen: string, skill: number, fast = false) {
  const board = new Chess(fen)
  const moves = board.moves({ verbose: true })
  if (!moves.length) return
  const mate = moves.find((m) => m.san.endsWith('#'))
  if (mate) return mate

  const center = (sq: string) => 7 - Math.abs(sq.charCodeAt(0) - 100.5) - Math.abs(Number(sq[1]) - 4.5)
  const ranked = moves.map((move) => {
    const home = move.color === 'w' ? '1' : '8'
    const develop = ['n', 'b'].includes(move.piece) && move.from[1] === home ? 22 : 0
    const castle = move.san.startsWith('O-O') ? 45 : 0
    const promotion = move.promotion ? pieceValue[move.promotion] - 100 : 0
    const positional = (center(move.to) - center(move.from)) * (move.piece === 'p' ? 8 : 5)
    const capture = pieceValue[move.captured ?? 'k']
    return { move, score: capture + develop + castle + promotion + positional + (move.san.endsWith('+') ? 18 : 0) }
  }).sort((a, b) => b.score - a.score)

  // Evaluate only a small shortlist so the ambient pool is economical.
  const shortlist = ranked.slice(0, fast ? 3 : skill > 0.7 ? 9 : 6)
  for (const candidate of shortlist) {
    board.move(candidate.move)
    const replies = board.moves({ verbose: true })
    let risk = 0
    for (const reply of replies) {
      if (reply.san.endsWith('#')) {
        risk = 100000
        break
      }
      if (!reply.captured) continue
      const captured = pieceValue[reply.captured]
      // A recapture on the moved piece matters most. Don't sacrifice queens
      // merely to pick up pawns; retain some legitimate exchange possibilities.
      risk = Math.max(risk, captured * (reply.to === candidate.move.to ? 0.95 : 0.68))
    }
    board.undo()
    candidate.score -= risk
  }
  shortlist.sort((a, b) => b.score - a.score)
  const top = shortlist[0].score
  const acceptable = shortlist.filter((entry) => entry.score >= top - (skill > 0.7 ? 35 : 75))
  return pick(acceptable).move
}

const boxes = Array.from({ length: 16 }, (_, i) => boxEdges(i))
export function dotsChoice(state: Dots, me: Side, skill: number) {
  const board = [...state.edges], options = empty(board)
  if (!options.length) return
  const closedBy = (cell: number) => boxes.filter((b) =>
    b.includes(cell) && b.every((e) => e === cell || board[e])
  ).length
  const most = Math.max(...options.map(closedBy))
  if (most) return pick(options.filter((cell) => closedBy(cell) === most))
  const safe = options.filter((cell) => !boxes.some((b) =>
    b.includes(cell) && b.filter((edge) => !board[edge]).length === 2))
  if (safe.length) return pick(safe)
  const ranked = options.map((cell) => {
    board[cell] = other(me) + 1
    const chain: number[] = []
    let risk = 0
    // Simulate the forced box-taking chain an opponent could collect.
    for (;;) {
      const next = empty(board).map((edge) => ({ edge, n: closedBy(edge) }))
        .filter((x) => x.n).sort((a, b) => b.n - a.n)[0]
      if (!next) break
      board[next.edge] = other(me) + 1
      chain.push(next.edge)
      risk += next.n
    }
    for (const edge of chain) board[edge] = 0
    board[cell] = 0
    return { cell, score: -risk }
  }).sort((a, b) => b.score - a.score)
  const best = ranked[0].score
  const acceptable = ranked.filter((x) => x.score >= best - (skill < 0.62 && best < 1000 ? 1 : 0))
  return pick(acceptable).cell
}

/** Battleship: count possible placements from shots and revealed sunk ships.
 * Even if given an unprojected state, unread enemy cells are never consulted. */
export function shipChoice(state: Ships, me: Side, skill: number) {
  const shots = state.shots[me], open = empty(shots)
  if (!open.length) return
  const sunk = state.fleets[other(me)].filter((ship) => ship.every((i) => shots[i] === 2))
  const removed = new Set(sunk.flat())
  const lengths = [4, 3, 2].filter((length) => !sunk.some((ship) => ship.length === length))
  const hits = shots.flatMap((x, i) => x === 2 && !removed.has(i) ? [i] : [])
  const normal = Array<number>(49).fill(0), targeted = Array<number>(49).fill(0)
  for (const length of lengths) for (let i = 0; i < 49; i++) {
    for (const step of [1, 7]) {
      if (step === 1 ? i % 7 + length > 7 : Math.floor(i / 7) + length > 7) continue
      const cells = Array.from({ length }, (_, j) => i + step * j)
      if (cells.some((c) => shots[c] === 1 || removed.has(c))) continue
      const n = cells.filter((c) => hits.includes(c)).length
      for (const c of cells) if (!shots[c]) {
        normal[c]++
        if (n) targeted[c] += n * n
      }
    }
  }
  const density = targeted.some(Boolean) ? targeted : normal
  const ranked = open.map((cell) => ({ cell, weight: density[cell] }))
    .sort((a, b) => b.weight - a.weight)
  const limit = ranked[0].weight * (skill > 0.7 ? 0.84 : 0.60)
  const candidates = ranked.filter((entry) => entry.weight >= limit)
  return pick(candidates).cell
}

export function rpsChoice(previous: number[], skill: number) {
  if (previous.length < 2 || Math.random() >= skill * 0.65) return Math.floor(Math.random() * 3)
  const counts = [0, 0, 0]
  for (const value of previous.slice(-8)) if (value >= 0 && value < 3) counts[value]++
  const top = Math.max(...counts)
  // The public pattern may be helpful, but a uniform opponent remains
  // unpredictable. Never consult the current secret choice.
  const possible = [0, 1, 2].filter((x) => counts[x] === top)
  return (pick(possible) + 1) % 3
}

export function typingProgress(elapsed: number, speed: number, seed: number) {
  const seconds = Math.max(0, elapsed / 1000)
  if (!seconds) return 0
  // Small pauses and speed bursts, rather than a straight perfect progress bar.
  const pauses = Math.floor(seconds / (4.5 + seed % 4)) * (0.35 + (seed % 3) * 0.13)
  const fluctuation = Math.sin(seconds * 1.7 + seed) * 0.28
  return Math.max(0, Math.floor((seconds - pauses + fluctuation) * speed / 12))
}
