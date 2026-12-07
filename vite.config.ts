import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Cloudflare plugin runs worker/index.ts (and its Durable Object) inside
// workerd next to the Vite dev server, so `npm run dev` serves the app and the
// API together. `cf deploy` builds the app and the Worker bundle and ships them.
export default defineConfig({
  plugins: [react(), cloudflare()],
})