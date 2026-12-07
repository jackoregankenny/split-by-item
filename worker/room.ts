import { DurableObject } from 'cloudflare:workers'
import { emptyRoom, reduce, type Action, type RoomState, type ServerMessage } from '../shared/room'

const STATE_KEY = 'state'
/** Rooms are throwaway: storage is wiped this long after the last applied action. */
const ROOM_TTL_MS = 24 * 60 * 60 * 1000
/** A receipt with 150 items is roughly 20 KB, so this leaves plenty of headroom. */
const MAX_MESSAGE_CHARS = 256 * 1024

const stateMessage = (state: RoomState) => JSON.stringify({ t: 'state', state } satisfies ServerMessage)

/**
 * One bill being split. Every phone in the split holds a WebSocket to the same
 * object, which applies the shared reducer and fans the result back out.
 *
 * Uses the WebSocket Hibernation API, so an idle room costs nothing: the
 * object is evicted from memory while the sockets stay open, and the state is
 * read back from SQLite-backed storage when the next message wakes it.
 */
export class Room extends DurableObject<Env> {
  #state: RoomState

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Synchronous read, so the room is ready before any event is delivered.
    this.#state = ctx.storage.kv.get<RoomState>(STATE_KEY) ?? emptyRoom()
    // Keep-alives are answered by the runtime without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426, headers: { Upgrade: 'websocket' } })
    }
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.send(stateMessage(this.#state))
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return
    // Normally handled by the auto-response above; kept for completeness.
    if (message === 'ping') return ws.send('pong')
    if (message.length > MAX_MESSAGE_CHARS) {
      console.warn(JSON.stringify({ event: 'room_message_too_large', chars: message.length }))
      return
    }

    const action = parseAction(message)
    if (!action) return

    let next: RoomState
    try {
      next = reduce(this.#state, action)
    } catch {
      // A malformed action the reducer could not make sense of. Ignore it.
      return
    }

    if (next === this.#state) {
      // Nothing changed. Tell only the sender, so an optimistic client can settle.
      ws.send(stateMessage(this.#state))
      return
    }

    // Persist first, then update memory, then tell everyone. The alarm write
    // joins the same implicit transaction as the state write.
    this.ctx.storage.kv.put(STATE_KEY, next)
    this.#state = next
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS)
    this.#broadcast(stateMessage(next))
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    // Complete the closing handshake. Harmless if the runtime already replied.
    safeClose(ws)
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    safeClose(ws, 1011, 'WebSocket error')
  }

  /** Fires a day after the last action: forget the split entirely. */
  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll()
    this.#state = emptyRoom()
    // Anyone still connected reconnects into a fresh, empty room.
    for (const ws of this.ctx.getWebSockets()) safeClose(ws, 4001, 'Room expired')
  }

  #broadcast(text: string) {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(text)
      } catch {
        // That socket is already on its way out; the others still get the update.
      }
    }
  }
}

function parseAction(message: string): Action | null {
  let data: unknown
  try {
    data = JSON.parse(message)
  } catch {
    return null
  }
  if (!isRecord(data) || data.t !== 'action') return null
  const action = data.action
  if (!isRecord(action) || typeof action.type !== 'string') return null
  // The reducer validates every field it reads and ignores unknown types.
  return action as Action
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function safeClose(ws: WebSocket, code?: number, reason?: string) {
  try {
    ws.close(code, reason)
  } catch {
    // Already closed.
  }
}
