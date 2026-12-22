import type { RoomView } from './catalog'

let audio: AudioContext | undefined
let enabled = true
export function enableSound(value: boolean) {
  enabled = value
}
function note(
  start: number,
  end: number,
  duration: number,
  wave: OscillatorType = 'sine',
  delay = 0,
  level = 0.045,
) {
  if (!enabled || typeof AudioContext === 'undefined') return
  try {
    const ctx = (audio ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    const osc = ctx.createOscillator(),
      envelope = ctx.createGain(),
      t = ctx.currentTime + delay
    osc.type = wave
    osc.frequency.setValueAtTime(start, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    envelope.gain.setValueAtTime(0.0001, t)
    envelope.gain.exponentialRampToValueAtTime(level, t + 0.005)
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(envelope).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + duration + 0.01)
  } catch {
    /* The game works without Web Audio. */
  }
}
export function chime(...tones: number[]) {
  tones.forEach((hz, i) => note(hz, hz, 0.16, 'sine', i * 0.085))
}

// Use confirmed actions so chat, presence updates and rejected moves stay quiet.
export function playMove(before: Pick<RoomView, 'state'>, after: Pick<RoomView, 'state' | 'me'>) {
  const a = before.state,
    b = after.state
  switch (b.kind) {
    case 'checkers':
      if (a.kind === 'checkers' && a.last !== b.last) note(490, 185, 0.115, 'triangle')
      break
    case 'mancala':
      if (a.kind === 'mancala' && a.pits.some((n, i) => n !== b.pits[i])) chime(590, 670, 810)
      break
    case 'word':
      if (a.kind === 'word' && a.guesses.length !== b.guesses.length) note(330, 700, 0.14)
      break
    case 'slide':
      if (a.kind === 'slide' && a.count[after.me] !== b.count[after.me])
        note(780, 480, 0.08, 'triangle')
      break
    case 'five':
      if (a.kind === 'five' && a.last !== b.last) note(640, 160, 0.095, 'triangle')
      break
    case 'memory':
      if (a.kind === 'memory' && a.open.length !== b.open.length) {
        if (!b.open.length) chime(550, 825)
        else note(460, 750, 0.09)
      }
      break
    case 'animal':
      if (a.kind === 'animal' && a.turn !== b.turn) {
        if (a.solved.length !== b.solved.length) chime(560, 720, 880)
        else chime(390, 320)
      }
      break
    case 'triple':
      if (a.kind === 'triple' && a.stage !== b.stage) chime(610, 780, 980)
      break
    case 'chess':
      if (a.kind === 'chess' && a.fen !== b.fen) {
        note(760, 220, 0.065, 'triangle')
        note(390, 140, 0.09, 'triangle', 0.035)
        if (b.check) note(990, 990, 0.19, 'sine', 0.09)
      }
      break
    case 'tic':
      if (a.kind === 'tic' && a.last !== b.last) {
        const hz = b.turn ? 530 : 710
        note(hz, hz * 1.45, 0.105)
      }
      break
    case 'four':
      if (a.kind === 'four' && a.last !== b.last) {
        note(820, 230, 0.18)
        note(250, 90, 0.11, 'triangle', 0.16)
      }
      break
    case 'rps':
      if (a.kind === 'rps') {
        if (a.hands !== b.hands) chime(440, 660)
        else if (a.picks[after.me] !== b.picks[after.me]) note(290, 180, 0.08, 'triangle')
      }
      break
    case 'draw':
      if (a.kind === 'draw' && b.lines.length > a.lines.length && a.lines.length % 8 === 0)
        note(440, 880, 0.13, 'sine', 0, 0.018)
      break
    case 'type':
      if (
        a.kind === 'type' &&
        Math.floor(b.progress[after.me] / 5) > Math.floor(a.progress[after.me] / 5)
      )
        note(1100, 410, 0.038, 'triangle', 0, 0.024)
      break
    case 'ships':
      if (a.kind === 'ships' && a.turn !== b.turn && b.last !== undefined) {
        if (b.shots[a.turn][b.last] === 2) note(175, 48, 0.32, 'triangle', 0, 0.085)
        else note(990, 790, 0.23)
      }
      break
    case 'dots':
      if (a.kind === 'dots' && b.edges.some((v, i) => v !== a.edges[i])) {
        if (b.turn === a.turn) chime(587, 880)
        else note(740, 690, 0.085, 'triangle')
      }
  }
}
