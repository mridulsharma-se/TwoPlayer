import { useEffect, useRef, useState, useCallback } from 'react'
import type { Action, Command, Counts, View, Line } from './catalog'

const token = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
function remember(name: string, persistent = false, reset = false) {
  try {
    const storage = persistent ? localStorage : sessionStorage
    const value = storage.getItem(name)
    if (!reset && value && /^[0-9a-f]{48}$/.test(value)) return value
    const fresh = token()
    storage.setItem(name, fresh)
    return fresh
  } catch {
    return token()
  }
}
export function useArena() {
  const [view, setView] = useState<View>()
  const [online, setOnline] = useState(false)
  const [notice, setNotice] = useState('')
  const sendRef = useRef<(cmd: Command) => void>(() => {})
  const clock = useRef(0)
  const toast = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const notify = useCallback((message: string) => {
    clearTimeout(toast.current)
    setNotice(message)
    toast.current = setTimeout(() => setNotice(''), 3800)
  }, [])
  const send = useCallback(
    (action: Action) => {
      if (!online) {
        notify('Reconnecting… Please wait a moment.')
        return
      }
      sendRef.current({ ...action, room: view?.room?.id, round: view?.room?.round })
    },
    [online, notify, view?.room?.id, view?.room?.round],
  )

  useEffect(() => {
    let stopped = false,
      socket: WebSocket | undefined,
      timer: ReturnType<typeof setTimeout>,
      backoff = 500
    let identity = { key: remember('tp.player'), device: remember('tp.browser', true) }

    let last: View | undefined

    function accept(next: View) {
      if (stopped) return
      const state = next.room?.state
      if (state?.kind === 'draw' && 'offset' in state && last?.room?.state.kind === 'draw') {
        const old: Line[] = last.room.state.lines
        state.lines = old.slice(0, Number(state.offset)).concat(state.lines)
      }
      last = next
      clock.current = next.now - Date.now()
      setView(next)
      setOnline(true)
      backoff = 500
      if (next.notice) notify(next.notice)
    }
    function retry() {
      if (stopped) return
      setOnline(false)
      timer = setTimeout(open, backoff)
      backoff = Math.min(8000, backoff * 1.65)
    }
    function open() {
      if (stopped) return
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/play',
      )
      socket = ws
      ws.onopen = () => {
        if (!stopped) ws.send(JSON.stringify(identity))
      }
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as View | { counts: Counts }
        if ('counts' in msg) {
          if (last) {
            last = { ...last, ...msg.counts }
            setView(last)
          }
        } else accept(msg)
      }
      ws.onclose = (e) => {
        if (stopped) return
        if (e.code === 4001) identity = { ...identity, key: remember('tp.player', false, true) }
        retry()
      }
    }
    sendRef.current = (command) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(command))
      else notify('Reconnecting…')
    }
    open()
    return () => {
      stopped = true
      clearTimeout(timer)
      clearTimeout(toast.current)

      socket?.close()
    }
  }, [notify])
  return { view, send, online, notice, notify, clock }
}
let audio: AudioContext | undefined
export function chime(hz: number, second?: number) {
  try {
    if (typeof AudioContext === 'undefined' || localStorage.getItem('tp.sound') === 'off') return
    const ctx = (audio ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume()
    for (const [index, f] of [hz, second].entries()) {
      if (!f) continue
      const o = ctx.createOscillator(),
        volume = ctx.createGain(),
        t = ctx.currentTime + index * 0.09
      o.frequency.value = f
      volume.gain.setValueAtTime(0.0001, t)
      volume.gain.exponentialRampToValueAtTime(0.055, t + 0.01)
      volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
      o.connect(volume).connect(ctx.destination)
      o.start(t)
      o.stop(t + 0.18)
    }
  } catch {
    /* Sound is optional on browsers without Web Audio. */
  }
}
