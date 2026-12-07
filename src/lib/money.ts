import type { Claims, Receipt } from './types'

const formatters = new Map<string, Intl.NumberFormat>()

export function formatter(currency: string) {
  let f = formatters.get(currency)
  if (!f) {
    try {
      f = new Intl.NumberFormat('en-IE', { style: 'currency', currency })
    } catch {
      f = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })
    }
    formatters.set(currency, f)
  }
  return f
}

export function money(cents: number, currency: string) {
  return formatter(currency).format(cents / 100)
}

/**
 * Split `total` minor units across `weights` so the parts always sum back to
 * `total` exactly (largest-remainder method). Nobody loses or gains a cent.
 */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum <= 0) return weights.map(() => 0)
  const raw = weights.map((w) => (total * w) / sum)
  const out = raw.map(Math.floor)
  let rest = total - out.reduce((a, b) => a + b, 0)
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (let k = 0; rest > 0; k++, rest--) out[order[k % order.length].i]++
  return out
}

export type ItemSplit = {
  /** personId -> what they owe, extras included */
  totals: Record<string, number>
  /** itemId -> personId -> their part of that line */
  perItem: Record<string, Record<string, number>>
  unassignedCents: number
  unclaimedItems: number
}

export function splitByItems(receipt: Receipt, people: string[], claims: Claims): ItemSplit {
  const sub: Record<string, number> = Object.fromEntries(people.map((p) => [p, 0]))
  const perItem: ItemSplit['perItem'] = {}
  let unassigned = 0
  let unclaimedItems = 0
  let itemsTotal = 0

  for (const item of receipt.items) {
    itemsTotal += item.cents
    const units = people.map((p) => claims[item.id]?.[p] ?? 0)
    if (units.every((u) => u === 0)) {
      unassigned += item.cents
      unclaimedItems++
      continue
    }
    const parts = allocate(item.cents, units)
    perItem[item.id] = {}
    people.forEach((p, i) => {
      if (parts[i] === 0 && units[i] === 0) return
      perItem[item.id][p] = parts[i]
      sub[p] += parts[i]
    })
  }

  // Whatever the card was charged beyond the line items (service, tip,
  // rounding) follows the food: you pay it in proportion to what you had.
  const extras = receipt.totalCents - itemsTotal
  const extraParts = allocate(extras, [...people.map((p) => sub[p]), unassigned])
  const totals: Record<string, number> = {}
  people.forEach((p, i) => (totals[p] = sub[p] + extraParts[i]))
  const unassignedCents = itemsTotal > 0 ? unassigned + extraParts[people.length] : receipt.totalCents

  return { totals, perItem, unassignedCents, unclaimedItems }
}

export function splitByWeights(total: number, people: string[], weights: number[]) {
  const parts = allocate(total, weights)
  return Object.fromEntries(people.map((p, i) => [p, parts[i]])) as Record<string, number>
}
