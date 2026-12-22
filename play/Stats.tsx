import { useEffect } from 'react'
import { catalog, ids, type Game, type RoomView } from './catalog'

const key = 'tp.stats.1'
type Stats = {
  played: number
  met: number
  wins: number
  streak: number
  longest: number
  ms: number
  games: Partial<Record<Game, number>>
  rounds: Record<string, number>
}
const fresh = (): Stats => ({
  played: 0,
  met: 0,
  wins: 0,
  streak: 0,
  longest: 0,
  ms: 0,
  games: {},
  rounds: {},
})
let fallback = fresh()
function read(): Stats {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (saved?.rounds && saved?.games) return saved
  } catch {
    /* Private browsing can disable storage. */
  }
  return fallback
}
function update(change: (s: Stats) => void) {
  const s = read()
  change(s)
  fallback = s
  try {
    localStorage.setItem(key, JSON.stringify(s))
  } catch {
    /* Session only. */
  }
}

export function useStats(room?: RoomView, online = false) {
  const id = room?.id,
    game = room?.game,
    round = room?.round,
    winner = room?.state.result?.winner,
    me = room?.me
  useEffect(() => {
    if (!id || !game || !round) return
    update((s) => {
      if (!Object.hasOwn(s.rounds, id)) {
        if (!room?.privateMatch) s.met++
        // Keep only recent random room IDs to deduplicate reconnects.
        const keys = Object.keys(s.rounds)
        if (keys.length >= 64) delete s.rounds[keys[0]]
        s.rounds[id] = 0
      }
      if (winner === undefined || s.rounds[id] >= round) return
      s.rounds[id] = round
      s.played++
      s.games[game] = (s.games[game] ?? 0) + 1
      if (winner === 'both' || winner === me) {
        s.wins++
        s.longest = Math.max(s.longest, ++s.streak)
      } else s.streak = 0
    })
  }, [id, game, round, winner, me, room?.privateMatch])
  const playing = !!(online && room?.present && !room.left && !room.state.result)
  useEffect(() => {
    if (!playing) return
    let start = document.hidden ? undefined : performance.now()
    function save() {
      const now = performance.now()
      if (start !== undefined) {
        const elapsed = now - start
        update((s) => {
          s.ms += elapsed
        })
      }
      start = document.hidden ? undefined : now
    }
    const timer = setInterval(save, 15000)
    document.addEventListener('visibilitychange', save)
    window.addEventListener('pagehide', save)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', save)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [id, round, playing])
}

export function StatsPanel() {
  const s = read()
  const favourite = [...ids].sort((a, b) => (s.games[b] ?? 0) - (s.games[a] ?? 0))[0]
  const seconds = Math.floor(s.ms / 1000),
    minutes = Math.floor(seconds / 60)
  const rows = [
    ['Games played', s.played],
    ['Strangers met', s.met],
    ['Favourite game', s.played ? catalog[favourite].name : '—'],
    ['Win rate', s.played ? Math.round((100 * s.wins) / s.played) + '%' : '—'],
    ['Longest win streak', s.longest],
    [
      'Time played',
      minutes >= 60
        ? Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm'
        : minutes + 'm ' + (seconds % 60) + 's',
    ],
  ]
  return (
    <>
      <dl className="my-stats">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        Saved in this browser. Only public matches count as strangers. Bot practice is excluded.
        Rematches count as games once finished. Time counts while the game is visible and both
        players are connected.
      </p>
    </>
  )
}
