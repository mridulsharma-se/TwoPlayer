import type { Arena } from '../server/arena.ts'

type Seat = {
  id: string
  player: Arena['players'][string]
  room?: Arena['rooms'][string]
  overflow?: string
}

// Attachments live on Cloudflare's end of the connection and are never sent to
// the browser. Most rooms fit there, so moves don't each cost a SQLite write.
export class Sessions {
  private readonly kv: SyncKvStorage
  private readonly overflow = new Set<string>()
  private readonly dirty = new Set<string>()
  private timer?: number
  private flushBy = 0

  constructor(kv: SyncKvStorage) {
    this.kv = kv
    for (const [key] of kv.list({ prefix: 'room:' })) this.overflow.add(key)
  }

  restore(ws: WebSocket, arena: Arena) {
    const seat = ws.deserializeAttachment() as Seat | null
    if (!seat) return
    const { id, player, room, overflow } = seat
    if (player.room && !arena.rooms[player.room]) {
      const saved = room ?? (overflow && this.kv.get<Seat['room']>(overflow))
      if (saved && saved.id === player.room && saved.players.includes(id)) {
        arena.rooms[saved.id] = saved
      } else delete player.room
    }
    arena.players[id] = player
    return id
  }

  clean(arena: Arena) {
    for (const key of this.overflow) {
      if (!arena.rooms[key.slice('room:'.length)]) {
        this.kv.delete(key)
        this.overflow.delete(key)
      }
    }
  }

  // A pending timeout prevents hibernation. Batch bursts for one quiet second,
  // with a five-second ceiling so continuous play cannot delay cleanup forever.
  schedule(arena: Arena, sockets: Map<string, WebSocket>, ids: Iterable<string>) {
    for (const id of ids) this.dirty.add(id)
    const now = Date.now()
    if (this.timer === undefined) this.flushBy = now + 5000
    else if (now >= this.flushBy) return
    clearTimeout(this.timer ?? null)
    this.timer = setTimeout(
      () => {
        this.timer = undefined
        const written = new Set<string>()
        for (const id of this.dirty) {
          const ws = sockets.get(id)
          const player = arena.players[id]
          if (!ws || !player || ws.readyState !== WebSocket.OPEN) continue
          const room = player.room ? arena.rooms[player.room] : undefined
          try {
            ws.serializeAttachment({ id, player, room } satisfies Seat)
          } catch (err) {
            // A long drawing or chat can exceed the attachment byte limit.
            // Keep one temporary copy shared between both seats in that case.
            if (!room) throw err
            const key = 'room:' + room.id
            if (!written.has(key)) {
              this.kv.put(key, room)
              this.overflow.add(key)
              written.add(key)
            }
            ws.serializeAttachment({ id, player, overflow: key } satisfies Seat)
          }
        }
        this.dirty.clear()
        this.clean(arena)
      },
      Math.min(1000, this.flushBy - now),
    )
  }
}
