/**
 * The shared model of one bill being split. Imported by both the browser and
 * the Cloudflare Durable Object, so every device applies the same rules.
 * Keep this file free of DOM and Workers APIs.
 */

export type Mode = 'equal' | 'items' | 'shares'

export type Item = {
  id: string
  name: string
  qty: number
  /** Line total in minor units, for all `qty` of the item. */
  cents: number
  /** Demo only: who actually had it, in units. Drives the simulated friends. */
  hint?: Record<string, number>
}

export type Receipt = {
  merchant: string
  currency: string
  items: Item[]
  /**
   * Tax, service, discounts: anything that isn't a line item. At most one
   * line is the tip, which the person who paid can change.
   */
  extras: { label: string; cents: number; tip?: boolean }[]
  totalCents: number
  /** 'photo' is kept for a reader that takes a real picture; the demo only uses 'sample'. */
  source: 'sample' | 'photo'
}

/** itemId -> memberId -> units claimed */
export type Claims = Record<string, Record<string, number>>

export type Member = {
  id: string
  name: string
  initials: string
  /** Index into the client's colour palette. -1 asks the room to pick one. */
  color: number
  /** host paid the bill; guest joined with the code; sim is a scripted demo friend. */
  kind: 'host' | 'guest' | 'sim'
  handle?: string
}

export type RoomState = {
  /** Bumps on every applied action. 0 means nobody has set the room up yet. */
  v: number
  tx: { merchant: string; cents: number; currency: string; when: string }
  members: Member[]
  mode: Mode
  receipt: Receipt | null
  claims: Claims
  shares: Record<string, number>
  /** True once friends have been invited to pick their own items. */
  live: boolean
  requested: null | { amounts: Record<string, number> }
  /** Member ids who have paid their request. */
  paid: string[]
}

export type Action =
  | { type: 'reset'; state: RoomState }
  | { type: 'join'; member: Member }
  | { type: 'leave'; id: string }
  | { type: 'mode'; mode: Mode }
  | { type: 'receipt'; receipt: Receipt | null }
  | { type: 'tip'; percent: number }
  | { type: 'claim'; itemId: string; memberId: string; units: number }
  | { type: 'claims'; itemId: string; units: Record<string, number> }
  | { type: 'shares'; memberId: string; n: number }
  | { type: 'live'; on: boolean }
  | { type: 'request'; amounts: Record<string, number> }
  | { type: 'pay'; memberId: string }

/** Wire format over the room WebSocket. */
export type ClientMessage = { t: 'action'; action: Action }
export type ServerMessage = { t: 'state'; state: RoomState }

export const MAX_MEMBERS = 12
export const PALETTE_SIZE = 6
export const ROOM_CODE = /^[A-Z0-9]{6}$/

export function emptyRoom(): RoomState {
  return {
    v: 0,
    tx: { merchant: '', cents: 0, currency: 'EUR', when: '' },
    members: [],
    mode: 'equal',
    receipt: null,
    claims: {},
    shares: {},
    live: false,
    requested: null,
    paid: [],
  }
}

export const roomTotal = (s: RoomState) => s.receipt?.totalCents ?? s.tx.cents
export const roomCurrency = (s: RoomState) => s.receipt?.currency ?? s.tx.currency

export const itemsTotal = (r: Receipt) => r.items.reduce((a, i) => a + i.cents, 0)

/** The tip on a receipt, and what percentage of the items it comes to. */
export function tipOf(r: Receipt) {
  const cents = r.extras.find((e) => e.tip)?.cents ?? 0
  const sub = itemsTotal(r)
  return { cents, percent: sub > 0 ? Math.round((cents / sub) * 1000) / 10 : 0 }
}

/** The same receipt with the tip set to a percentage of the items. */
export function withTip(r: Receipt, percent: number): Receipt {
  const cents = Math.round((itemsTotal(r) * percent) / 100)
  const line = { label: percent > 0 ? `Tip ${percent}%` : 'Tip', cents, tip: true }
  const had = r.extras.some((e) => e.tip)
  return {
    ...r,
    extras: had ? r.extras.map((e) => (e.tip ? line : e)) : [...r.extras, line],
    totalCents: r.totalCents - tipOf(r).cents + cents,
  }
}

const clampInt = (n: unknown, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, Math.round(typeof n === 'number' && Number.isFinite(n) ? n : 0)))
const text = (s: unknown, max: number) => (typeof s === 'string' ? s : '').slice(0, max)

function cleanMember(m: Member): Member {
  return {
    id: text(m.id, 40),
    name: text(m.name, 24).trim() || 'Guest',
    initials: text(m.initials, 3).toUpperCase() || 'G',
    color: clampInt(m.color, -1, PALETTE_SIZE - 1),
    kind: m.kind === 'host' || m.kind === 'sim' ? m.kind : 'guest',
    handle: m.handle ? text(m.handle, 24) : undefined,
  }
}

/** The demo script for an item: member id to units, never more than the line holds. */
function cleanHint(hint: unknown, qty: number): Record<string, number> | undefined {
  if (!hint || typeof hint !== 'object') return undefined
  const out: Record<string, number> = {}
  for (const [id, n] of Object.entries(hint).slice(0, MAX_MEMBERS)) {
    const units = clampInt(n, 0, qty)
    if (units > 0) out[text(id, 40)] = units
  }
  return Object.keys(out).length ? out : undefined
}

function cleanReceipt(r: Receipt): Receipt {
  return {
    merchant: text(r.merchant, 60),
    currency: text(r.currency, 3).toUpperCase() || 'EUR',
    source: r.source === 'photo' ? 'photo' : 'sample',
    items: (Array.isArray(r.items) ? r.items : []).slice(0, 150).map((i, n) => ({
      id: text(i.id, 12) || `x${n}`,
      name: text(i.name, 80),
      qty: clampInt(i.qty, 1, 99),
      cents: clampInt(i.cents, 0, 10_000_000),
      hint: cleanHint(i.hint, clampInt(i.qty, 1, 99)),
    })),
    extras: (Array.isArray(r.extras) ? r.extras : []).slice(0, 12).map((e, n, all) => ({
      label: text(e.label, 60),
      cents: clampInt(e.cents, -10_000_000, 10_000_000),
      // Only the first line marked as the tip counts as one.
      ...(e.tip === true && all.findIndex((x) => x.tip === true) === n ? { tip: true } : {}),
    })),
    totalCents: clampInt(r.totalCents, 0, 100_000_000),
  }
}

function nextColor(members: Member[]) {
  const used = new Set(members.map((m) => m.color))
  for (let c = 0; c < PALETTE_SIZE; c++) if (!used.has(c)) return c
  return members.length % PALETTE_SIZE
}

function step(s: RoomState, a: Action): RoomState {
  switch (a.type) {
    case 'reset': {
      const r = a.state
      return {
        ...emptyRoom(),
        tx: {
          merchant: text(r.tx?.merchant, 60),
          cents: clampInt(r.tx?.cents, 0, 100_000_000),
          currency: text(r.tx?.currency, 3).toUpperCase() || 'EUR',
          when: text(r.tx?.when, 40),
        },
        members: (Array.isArray(r.members) ? r.members : []).slice(0, MAX_MEMBERS).map(cleanMember),
        mode: r.mode === 'items' || r.mode === 'shares' ? r.mode : 'equal',
        receipt: r.receipt ? cleanReceipt(r.receipt) : null,
      }
    }
    case 'join': {
      const m = cleanMember(a.member)
      if (!m.id) return s
      const at = s.members.findIndex((x) => x.id === m.id)
      if (at >= 0) {
        const members = s.members.slice()
        members[at] = { ...members[at], name: m.name, initials: m.initials }
        return { ...s, members }
      }
      if (s.members.length >= MAX_MEMBERS) return s
      if (m.kind === 'host' && s.members.some((x) => x.kind === 'host')) return s
      return { ...s, members: [...s.members, { ...m, color: m.color < 0 ? nextColor(s.members) : m.color }] }
    }
    case 'leave': {
      const who = s.members.find((m) => m.id === a.id)
      if (!who || who.kind === 'host') return s
      const claims: Claims = {}
      for (const [item, units] of Object.entries(s.claims)) {
        const { [a.id]: _gone, ...rest } = units
        claims[item] = rest
      }
      const { [a.id]: _share, ...shares } = s.shares
      return { ...s, members: s.members.filter((m) => m.id !== a.id), claims, shares }
    }
    case 'mode':
      return a.mode === 'equal' || a.mode === 'items' || a.mode === 'shares' ? { ...s, mode: a.mode } : s
    case 'receipt':
      return { ...s, receipt: a.receipt ? cleanReceipt(a.receipt) : null, claims: {}, requested: null, paid: [] }
    case 'tip': {
      if (!s.receipt || s.requested) return s
      const percent = clampInt(a.percent, 0, 50)
      return tipOf(s.receipt).percent === percent && s.receipt.extras.some((e) => e.tip)
        ? s
        : { ...s, receipt: withTip(s.receipt, percent) }
    }
    case 'claim': {
      const item = s.receipt?.items.find((i) => i.id === a.itemId)
      if (!item || !s.members.some((m) => m.id === a.memberId)) return s
      const units = clampInt(a.units, 0, item.qty)
      const { [a.memberId]: _old, ...rest } = s.claims[item.id] ?? {}
      return { ...s, claims: { ...s.claims, [item.id]: units > 0 ? { ...rest, [a.memberId]: units } : rest } }
    }
    case 'claims': {
      const item = s.receipt?.items.find((i) => i.id === a.itemId)
      if (!item || typeof a.units !== 'object' || !a.units) return s
      const next: Record<string, number> = {}
      for (const m of s.members) {
        const u = clampInt(a.units[m.id], 0, item.qty)
        if (u > 0) next[m.id] = u
      }
      return { ...s, claims: { ...s.claims, [item.id]: next } }
    }
    case 'shares':
      if (!s.members.some((m) => m.id === a.memberId)) return s
      return { ...s, shares: { ...s.shares, [a.memberId]: clampInt(a.n, 0, 9) } }
    case 'live':
      return { ...s, live: !!a.on }
    case 'request': {
      const amounts: Record<string, number> = {}
      for (const m of s.members) amounts[m.id] = clampInt(a.amounts?.[m.id], 0, 100_000_000)
      return { ...s, requested: { amounts }, paid: [] }
    }
    case 'pay':
      if (!s.requested || s.paid.includes(a.memberId) || !s.members.some((m) => m.id === a.memberId)) return s
      return { ...s, paid: [...s.paid, a.memberId] }
    default:
      return s
  }
}

/** Apply one action. Returns the same object when the action changes nothing. */
export function reduce(s: RoomState, a: Action): RoomState {
  const next = step(s, a)
  return next === s ? s : { ...next, v: s.v + 1 }
}
