import type { View } from '../play/catalog.ts'
import type { Arena, Effects } from './arena.ts'

// Both transports send a full drawing after a reconnect, then only new segments
// on that ordered socket. Undo and clear truncate the receiver's previous lines.
export function encoder<T extends object>() {
  const cursors = new WeakMap<T, { round: string; n: number }>()
  return (socket: T, screen: View) => {
    const r = screen.room
    if (r?.state.kind === 'draw') {
      const round = r.id + '/' + r.round + '/' + r.state.turn
      const prev = cursors.get(socket)
      const n = r.state.lines.length
      if (prev && prev.round === round && prev.n > 0 && n >= prev.n) {
        const offset = prev.n
        const state = { ...r.state, lines: r.state.lines.slice(offset), offset }
        screen.room = { ...r, state }
      }
      cursors.set(socket, { round, n })
    }
    return JSON.stringify(screen)
  }
}

export function partner(l: Arena, id: string) {
  const room = l.players[id]?.room
  if (room) return l.rooms[room]?.players.find((x) => x !== id && l.players[x]?.room === room)
}

export function saveModeration(
  l: Arena,
  id: string,
  effect: Effects,
  report: (key: string, created: number, entry: string) => void,
  block: (owner: string, target: string) => void,
) {
  try {
    const r = effect.report
    if (r) report(r.id, r.created, JSON.stringify(r))
    if (effect.block) block(...effect.block)
  } catch {
    if (effect.report) {
      const r = l.rooms[l.players[id].room!]
      r.reported[r.players[0] === id ? 0 : 1] = false
    }
    effect.notice = 'Storage unavailable. Your change could not be saved.'
  }
}
