import { ROOM_CODE } from '../shared/room'
import { json } from './http'

export { Room } from './room'

const ROOM_SOCKET = /^\/api\/rooms\/([^/]+)\/ws$/

/**
 * The API behind the single-page app. Only /api/* reaches this Worker (see
 * `runWorkerFirst` in cloudflare.config.ts); everything else is a static asset.
 *
 *   GET  /api/rooms/:code/ws   live room, over a WebSocket
 */
export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url)

    const room = ROOM_SOCKET.exec(pathname)
    if (room) {
      const code = room[1]
      if (!ROOM_CODE.test(code)) return json({ error: 'bad_code' }, 400)
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return json({ error: 'upgrade_required' }, 426, { Upgrade: 'websocket' })
      }
      // Same code, same object: everyone in a split talks to one instance.
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request)
    }

    return json({ error: 'not_found' }, 404)
  },
} satisfies ExportedHandler<Env>
