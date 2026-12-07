import { useCallback, useEffect, useRef, useState } from 'react'
import { emptyRoom, reduce, type Action, type RoomState, type ServerMessage } from '../../shared/room'

export type RoomStatus = 'connecting' | 'online' | 'offline'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function newRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')
}

/**
 * One bill, shared live between devices.
 *
 * Every action is applied locally straight away, then sent to the room's
 * Durable Object, which applies the same reducer and broadcasts the result.
 * With no backend to reach (plain `vite` without the Worker, or no signal),
 * the hook simply keeps working on its own: the solo demo never breaks.
 *
 * `seed` is what a host starts a brand-new room with.
 */
export function useRoom(code: string, seed?: RoomState) {
  const [state, setState] = useState<RoomState>(() => seed ?? emptyRoom())
  const [status, setStatus] = useState<RoomStatus>('connecting')
  const socket = useRef<WebSocket | null>(null)
  const latest = useRef(state)
  latest.current = state

  useEffect(() => {
    let closed = false
    let synced = false
    let retry: ReturnType<typeof setTimeout> | undefined
    let attempts = 0

    // If the room hasn't answered shortly, carry on locally.
    const giveUp = setTimeout(() => !synced && setStatus('offline'), 2500)

    const connect = () => {
      const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
      let ws: WebSocket
      try {
        ws = new WebSocket(`${scheme}://${location.host}/api/rooms/${code}/ws`)
      } catch {
        setStatus('offline')
        return
      }
      socket.current = ws

      ws.onmessage = (event) => {
        if (event.data === 'pong') return
        let msg: ServerMessage
        try {
          msg = JSON.parse(event.data)
        } catch {
          return
        }
        if (msg.t !== 'state') return
        attempts = 0
        setStatus('online')
        if (!synced) {
          synced = true
          // A brand-new room: the host sets it up with whatever is on screen.
          if (msg.state.v === 0 && seed) {
            ws.send(JSON.stringify({ t: 'action', action: { type: 'reset', state: latest.current } }))
            return
          }
        }
        setState(msg.state)
      }
      ws.onclose = (event) => {
        if (closed) return
        socket.current = null
        if (!synced) return setStatus('offline')
        // The room expired on the server. A host sets it up again from what is on screen.
        if (event.code === 4001) synced = false
        if (attempts++ < 6) retry = setTimeout(connect, 800 * attempts)
        else setStatus('offline')
      }
      ws.onerror = () => ws.close()
    }
    connect()

    const keepAlive = setInterval(() => {
      if (socket.current?.readyState === WebSocket.OPEN) socket.current.send('ping')
    }, 25_000)

    return () => {
      closed = true
      clearTimeout(giveUp)
      clearTimeout(retry)
      clearInterval(keepAlive)
      socket.current?.close()
      socket.current = null
    }
    // The seed is only read once, when the room first answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code])

  const dispatch = useCallback((action: Action) => {
    setState((s) => reduce(s, action))
    const ws = socket.current
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'action', action }))
  }, [])

  return { state, dispatch, status }
}

export type Dispatch = (action: Action) => void
