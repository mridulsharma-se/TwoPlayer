import { Chess } from 'chess.js'
import { practiceWords } from './sketches.ts'
import { boxEdges, other, palette } from '../play/catalog.ts'
import type { Game, State, Side, Line, Pair, Grid, Move, Draw } from '../play/catalog.ts'

const words =
  'apple rocket anchor banana flower cactus guitar umbrella camera castle key mouse pencil balloon butterfly snake clock fish robot pizza cupcake snowman mountain bicycle rainbow elephant turtle dolphin octopus tent mushroom whale tree bird crown scissors football pineapple volcano watermelon sunglasses candle ladder train star shark frog spoon carrot spider dragon house cloud helicopter window telescope lighthouse skateboard headphones sailboat teapot suitcase penguin waterfall binoculars violin windmill carousel raccoon lantern toothbrush snowflake popcorn hourglass'.split(
    ' ',
  )
const texts = [
  'On the last night of summer, we packed two bags and caught a train to the coast. The moon followed us all the way home.',
  'The little fox followed a line of footprints across the snow. Just around the bend, a red scarf hung from a pine tree.',
  'A good game starts with a simple rule. Take a turn, make a choice, and see what the other player does next.',
  'It took three cups of coffee and a very long walk to decide on a name for the cat. In the end we called him Bean.',
  'The sky turned pink as the boat left the shore. A cool breeze carried the sound of music from the town behind us.',
  'At the end of the road there was a tiny shop full of books, old maps, and stories that nobody had heard in years.',
  'The library was almost empty at closing time. One reading lamp flickered, and someone had left a note beside the last book.',
  'A paper airplane flew over the table, missed the bin, and landed perfectly on a stack of unfinished homework.',
  'The town\'s old clock stopped at noon, but nobody noticed until the shopkeeper opened the door for lunch.',
  'During the storm, the lights went out. We found two candles, a pack of cards, and a reason to put our phones away.',
  'The first snow of the year arrived quietly, covering the rooftops before anyone had time to look out the window.',
  'Sometimes the best shortcut is the longer path. Follow the river, turn at the bridge, and look for the red gate.',
  'A small notebook can hold a surprising number of ideas. Write the strange ones down before they disappear.',
  'The bus was late, the coffee was cold, and the morning had barely begun. Somehow, everything worked out.',
  'Outside the cafe, a curious dog watched people pass by. Its owner had ordered two sandwiches and a cup of tea.',
  'Before the final round, we shook hands and checked the board. One careful move was worth more than five rushed ones.',
  'The map showed three routes through the hills. We chose the one with the most trees and the fewest cars.',
  'The old radio played a crackly song as rain tapped on the window. Nobody felt like changing the station.',
  'At sunrise, the city looked like a place we had never visited. Quiet streets and golden windows made everything feel new.',
]
export function pick<T>(xs: T[]): T {
  return xs[Math.floor(Math.random() * xs.length)]
}
const zeros = (length: number): number[] => Array(length).fill(0)
const valid = (x: unknown, n: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < n

export function fleet() {
  const ships: number[][] = []
  for (const length of [4, 3, 2]) {
    const candidates: number[][] = []
    for (let cell = 0; cell < 49; cell++) {
      for (const step of [1, 7]) {
        if (step === 1 ? (cell % 7) + length > 7 : Math.floor(cell / 7) + length > 7) continue
        const tiles = Array.from({ length }, (_, i) => cell + i * step)
        if (!tiles.some((x) => ships.some((ship) => ship.includes(x)))) candidates.push(tiles)
      }
    }
    ships.push(pick(candidates))
  }
  return ships
}

export function createGame(game: Game, now: number, practice = false): State {
  switch (game) {
    case 'tic':
    case 'four':
      return { kind: game, turn: 0, cells: zeros(game === 'tic' ? 9 : 42) }
    case 'dots':
      return { kind: game, turn: 0, edges: zeros(40), boxes: zeros(16), scores: [0, 0] }
    case 'chess':
      return { kind: game, turn: 0, fen: new Chess().fen(), history: [], check: false }
    case 'ships':
      return {
        kind: game,
        turn: 0,
        fleets: [fleet(), fleet()],
        shots: [zeros(49), zeros(49)],
        ready: [false, false],
      }
    case 'rps':
      return { kind: game, turn: 0, picks: [null, null], scores: [0, 0], hands: 0 }
    case 'type':
      return { kind: game, turn: 0, passage: pick(texts), progress: [0, 0], start: now + 4000 }
    case 'draw':
      return {
        kind: game,
        turn: 0,
        word: pick(practice ? practiceWords : words),
        ...(practice ? { practice: true } : {}),
        lines: [],
        until: now + 60000,
        points: 0,
        hints: 0,
        swapped: false,
      }
  }
}

// Only project information a player is allowed to see, even after a reconnect.
export function visibleState(s: State, me: Side): State {
  switch (s.kind) {
    case 'chess':
      return { ...s, history: [] }
    case 'draw':
      if (me === s.turn || s.result || s.reveal) return s
      return {
        ...s,
        word: Array.from(s.word, (letter, i) =>
          (s.hints >= 1 && i === 0) || (s.hints >= 2 && i === s.word.length - 1) ? letter : '_',
        ).join(''),
      }
    case 'rps': {
      const picks: Pair<number | null> = [...s.picks]
      picks[other(me)] = picks[other(me)] === null ? null : -1
      return { ...s, picks }
    }
    case 'ships': {
      const fleets: Pair<number[][]> = [...s.fleets]
      if (!s.result)
        fleets[other(me)] = fleets[other(me)].filter((ship) =>
          ship.every((x) => s.shots[me][x] === 2),
        )
      return { ...s, fleets }
    }
    default:
      return s
  }
}

function winningLine(s: Grid, cell: number) {
  const w = s.kind === 'tic' ? 3 : 7,
    n = s.kind === 'tic' ? 3 : 4
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ]) {
    const line = [cell]
    for (const dir of [-1, 1]) {
      for (let j = 1; j < n; j++) {
        const x = (cell % w) + dx * j * dir,
          y = Math.floor(cell / w) + dy * j * dir
        if (x < 0 || x >= w || s.cells[y * w + x] !== s.cells[cell]) break
        line.push(y * w + x)
      }
    }
    if (line.length >= n) return line
  }
}

function validLine(line: Line) {
  return (
    line &&
    valid(line.ink, palette.length) &&
    [3, 6, 12, 24].includes(line.size) &&
    Array.isArray(line.points) &&
    line.points.length >= 4 &&
    line.points.length <= 200 &&
    line.points.length % 2 === 0 &&
    line.points.every((p, i) => valid(p, i % 2 ? 361 : 601))
  )
}

export function finishSketch(s: Draw, now: number, solved: boolean) {
  if (s.reveal || s.result) return
  const earned = solved ? 100 + Math.max(0, Math.ceil((s.until - now) / 1000)) - 20 * s.hints : 0
  s.points += earned
  if (!s.first) {
    s.first = { word: s.word, earned }
    s.reveal = true
    s.until = now + 4000
    return
  }
  const solvedCount = Number(!!s.first.earned) + Number(solved)
  s.result = {
    winner: solvedCount === 2 ? 'both' : 'none',
    detail:
      solvedCount +
      ' of 2 solved · ' +
      s.points +
      ' points. ' +
      s.first.word +
      ' & ' +
      s.word +
      '.',
  }
}
export function tick(s: State, now: number) {
  if (s.kind !== 'draw' || s.result || now < s.until) return false
  if (s.reveal) {
    s.turn = 1
    s.word = pick((s.practice ? practiceWords : words).filter((w) => w !== s.first?.word))
    s.lines = []
    s.hints = 0
    s.swapped = false
    delete s.reveal
    s.until = now + 60000
  } else finishSketch(s, now, false)
  return true
}

export function play(s: State, me: Side, m: Move, now: number): boolean {
  tick(s, now)
  if (s.result || !m || typeof m !== 'object') return false
  const them = other(me)
  switch (s.kind) {
    case 'tic':
    case 'four': {
      if (s.turn !== me || !('cell' in m) || !valid(m.cell, s.kind === 'tic' ? 9 : 7)) return false
      let i = m.cell
      if (s.kind === 'four') while (i + 7 < 42 && s.cells[i + 7] === 0) i += 7
      if (s.cells[i]) return false
      s.cells[i] = me + 1
      s.last = i
      s.win = winningLine(s, i)
      if (s.win)
        s.result = { winner: me, detail: s.kind === 'tic' ? 'Three in a row!' : 'Four connected!' }
      else if (s.cells.every(Boolean)) s.result = { winner: 'tie', detail: 'The board is full.' }
      s.turn = them
      return true
    }
    case 'chess': {
      if (
        s.turn !== me ||
        !('from' in m) ||
        typeof m.from !== 'string' ||
        typeof m.to !== 'string' ||
        !/^[a-h][1-8]$/.test(m.from) ||
        !/^[a-h][1-8]$/.test(m.to) ||
        (m.promotion !== undefined && !['q', 'r', 'b', 'n'].includes(m.promotion))
      )
        return false
      const chess = new Chess(s.fen)
      try {
        chess.move({ from: m.from, to: m.to, promotion: m.promotion ?? 'q' })
      } catch {
        return false
      }
      const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
      s.history.push(key(s.fen))
      s.fen = chess.fen()
      s.last = m.from + m.to
      s.check = chess.inCheck()
      if (chess.isCheckmate()) s.result = { winner: me, detail: 'Checkmate!' }
      else if (chess.isDraw() || s.history.filter((f) => f === key(s.fen)).length >= 2) {
        s.result = {
          winner: 'tie',
          detail: chess.isStalemate()
            ? 'Stalemate.'
            : chess.isInsufficientMaterial()
              ? 'Insufficient material.'
              : chess.isDrawByFiftyMoves()
                ? 'Fifty-move rule.'
                : 'Threefold repetition.',
        }
      }
      if (s.fen.split(' ')[4] === '0') s.history = []
      s.turn = them
      return true
    }
    case 'dots': {
      if (s.turn !== me || !('cell' in m) || !valid(m.cell, 40) || s.edges[m.cell]) return false
      s.edges[m.cell] = me + 1
      let made = 0
      for (let i = 0; i < 16; i++) {
        if (!s.boxes[i] && boxEdges(i).every((e) => s.edges[e])) {
          s.boxes[i] = me + 1
          made++
        }
      }
      s.scores[me] += made
      if (!made) s.turn = them
      if (s.boxes.every(Boolean)) {
        const [a, b] = s.scores
        s.result = { winner: a === b ? 'tie' : a > b ? 0 : 1, detail: 'All 16 boxes claimed.' }
      }
      return true
    }
    case 'ships': {
      if (!s.ready[me]) {
        if ('shuffle' in m && m.shuffle === true) s.fleets[me] = fleet()
        else if ('ready' in m && m.ready === true) s.ready[me] = true
        else return false
        return true
      }
      if (
        !s.ready[them] ||
        s.turn !== me ||
        !('cell' in m) ||
        !valid(m.cell, 49) ||
        s.shots[me][m.cell]
      )
        return false
      const target = s.fleets[them].flat()
      s.shots[me][m.cell] = target.includes(m.cell) ? 2 : 1
      s.last = m.cell
      if (target.every((i) => s.shots[me][i] === 2))
        s.result = { winner: me, detail: 'Fleet sunk!' }
      s.turn = them
      return true
    }
    case 'rps': {
      if (!('choice' in m) || !valid(m.choice, 3) || s.picks[me] !== null) return false
      s.picks[me] = m.choice
      const [a, b] = s.picks
      if (a !== null && b !== null) {
        s.last = [a, b]
        s.hands++
        if (a !== b) {
          const winner = (a - b + 3) % 3 === 1 ? 0 : 1
          if (++s.scores[winner] === 2) s.result = { winner, detail: 'Best of three.' }
        }
        s.picks = [null, null]
      }
      return true
    }
    case 'draw': {
      if (s.reveal) return false
      if (me !== s.turn) {
        if (!('hint' in m) || m.hint !== true || s.hints >= Math.min(2, s.word.length - 2))
          return false
        s.hints++
        return true
      }
      if ('swapWord' in m && m.swapWord === true && !s.lines.length && !s.hints && !s.swapped) {
        s.word = pick((s.practice ? practiceWords : words).filter((w) => w !== s.word && w !== s.first?.word))
        s.swapped = true
        return true
      }
      if ('clear' in m && m.clear === true) {
        s.lines = []
        return true
      }
      if ('undo' in m && m.undo === true) {
        s.lines.pop()
        return true
      }
      if (!('line' in m) || !validLine(m.line) || s.lines.length >= 600) return false
      const { ink, size, points } = m.line
      s.lines.push({ ink, size, points })
      return true
    }
    case 'type': {
      if (
        !('text' in m) ||
        typeof m.text !== 'string' ||
        m.text.length > s.passage.length ||
        now < s.start
      )
        return false
      let n = 0
      while (n < m.text.length && s.passage[n] === m.text[n]) n++
      // Allow a burst on mobile, but never accept an instantaneous pasted win.
      if (n > Math.floor((now - s.start) * 0.03) + 4) return false
      s.progress[me] = n
      if (n === s.passage.length) {
        s.elapsed = now - s.start
        s.result = {
          winner: me,
          detail:
            Math.round((n * 12000) / s.elapsed) +
            ' WPM · ' +
            (s.elapsed / 1000).toFixed(1) +
            ' seconds',
        }
      }
      return true
    }
  }
}
