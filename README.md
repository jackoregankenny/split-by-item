# Split by item

A concept demo of splitting a restaurant bill by what each person actually had, drawn in the style of the Revolut app.

**Try it: https://split.jackoregankenny.com** (add `?autoplay` to watch it play itself)

Revolut's help centre describes [splitting a bill by scanning the receipt](https://help.revolut.com/help/transfers/internal-transfers/splitting-bill-using-receipts/). I couldn't find it in my app, where Split bill only offered Amount, Percent and Share. This is how I think it should work.

This is a design concept. It is not affiliated with, endorsed by, or connected to Revolut, and no money moves: every payment and request in it is simulated.

## The flow

1. Open a card payment and tap Split bill. Nobody is in the split yet.
2. Add the people who were there from your contacts.
3. Take a photo of the receipt. The camera opens as a tray over the bottom of the screen, and each printed line becomes an item you can claim.
4. Show the join code. Anyone not in your contacts scans the QR code, or opens the link, and joins from their own phone.
5. Everyone ticks what they had. Shared items are split between whoever ticked them, and tax and tip follow the food.
6. Request the money and watch it come back.

On one screen, four scripted friends play along: two you add, two who "scan" the code. Open the join link on a second device and you are a real guest in the same split, live.

### What is real and what is staged

- **Real:** the shared room. Every device in a split talks to one Durable Object over a WebSocket and sees the same claims as they happen.
- **Staged:** the receipt scan. The photo and its 18 lines are baked in, so nothing is sent anywhere when the demo "reads" it. The friends on the host's screen are scripted. No payment is ever made.

## Run it

```sh
npm install
npm run dev
```

`npm run dev` serves the app and its API together. The API runs in the same local Workers runtime that Cloudflare uses in production, including the Durable Object that keeps each split in sync.

## Deploy it

It ships as one Cloudflare Worker that serves the built app and the API, using the [`cf` CLI](https://developers.cloudflare.com/cf/).

```sh
npx cf auth login   # once
npm run deploy      # typecheck, then cf deploy
```

`cloudflare.config.ts` publishes to a custom domain. Change `domains` to one of your own zones, or remove it to use the `workers.dev` address only.

## How it fits together

| Path | What it does |
| --- | --- |
| `src/` | The React app: the phone, its screens and the side panel. |
| `src/lib/data.ts` | The baked receipt, the scripted friends and who had what. |
| `src/lib/sim.ts` | Plays the scripted friends: they claim their items, then pay. |
| `src/lib/autoplay.ts` | The auto demo. It finds the real controls and taps them with a visible touch. |
| `shared/room.ts` | The model of one split and the reducer that changes it. The browser and the server both run it, so every device applies the same rules. |
| `worker/index.ts` | Routes `/api/*`. Everything else is a static asset, falling back to `index.html`. |
| `worker/room.ts` | A Durable Object per split, addressed by its six-character code. Holds the WebSockets, applies each action with the shared reducer, saves the result and broadcasts it. Rooms delete themselves 24 hours after their last change. |
| `cloudflare.config.ts` | Worker configuration for `cf deploy`: assets, the Durable Object and the custom domain. |
| `wrangler.jsonc` | Read only by `wrangler types` to generate `worker-configuration.d.ts`. |

### API

`GET /api/rooms/:code/ws` upgrades to a WebSocket. The server sends `{"t":"state","state":…}` on connect and after every change. Clients send `{"t":"action","action":…}`. The text `ping` is answered with `pong`.

### URL options

| URL | What it does |
| --- | --- |
| `/?autoplay` | Plays the whole flow once on load. |
| `/?autoplay=loop` | Keeps playing, for a screen recording. |
| `/?join=CODE` | Joins someone's split as a guest. This is what the QR code points to. |

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | App and Worker together, with hot reload. |
| `npm run build` | Typecheck, then build the app and the Worker. |
| `npm run deploy` | Typecheck, then `cf deploy`. |
| `npm run typecheck` | Regenerate `worker-configuration.d.ts`, then check `src`, `shared` and `worker`. |
| `npm run lint` | Oxlint. |

## Licence

The code is released under the [MIT licence](LICENSE).

The licence does not cover two things. Revolut's name, logo and interface style belong to Revolut and are used here only to illustrate a feature suggestion. The receipt photo in `src/assets/receipt.webp` is a placeholder that is not mine; swap it for your own before reusing this.
