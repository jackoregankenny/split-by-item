import { useEffect, useRef, useState } from 'react'
import type { Member, Receipt, RoomState } from './types'
import type { Dispatch } from './room'

type Pick = { memberId: string; itemId: string; units: number }

/** What each scripted friend will claim, interleaved so they pick at the same time. */
function plan(receipt: Receipt, sims: Member[], members: Member[]): Pick[] {
  const lanes = sims.map((sim) => {
    const picks: Pick[] = []
    receipt.items.forEach((item, i) => {
      if (item.hint) {
        const units = item.hint[sim.id]
        if (units) picks.push({ memberId: sim.id, itemId: item.id, units })
      } else if (members[i % members.length]?.id === sim.id) {
        // A photographed receipt has no script: deal the items round the table.
        picks.push({ memberId: sim.id, itemId: item.id, units: item.qty })
      }
    })
    return picks
  })
  const out: Pick[] = []
  for (let i = 0; lanes.some((lane) => i < lane.length); i++) {
    for (const lane of lanes) if (lane[i]) out.push(lane[i])
  }
  return out
}

/**
 * Plays the scripted friends on the host's device so the demo works alone:
 * once friends are invited they claim their items one by one, and once money
 * is requested they pay, some of them straight away. Real guests who join with the code are untouched.
 */
export function useSimFriends(state: RoomState, dispatch: Dispatch) {
  const [picking, setPicking] = useState<string[]>([])
  const started = useRef(new Set<string>())
  const paying = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const { live, receipt, members, requested } = state
  const hasReceipt = receipt != null

  // Fresh receipt or a restart: forget who has already picked.
  useEffect(() => {
    if (hasReceipt && live) return
    timers.current.forEach(clearTimeout)
    timers.current = []
    started.current.clear()
    setPicking([])
  }, [hasReceipt, live])

  useEffect(() => {
    if (!live || !receipt) return
    const fresh = members.filter((m) => m.kind === 'sim' && !started.current.has(m.id))
    if (fresh.length === 0) return
    fresh.forEach((m) => started.current.add(m.id))
    setPicking((p) => [...p, ...fresh.map((m) => m.id)])

    const picks = plan(receipt, fresh, members)
    const lastAt: Record<string, number> = {}
    picks.forEach((pick, i) => {
      const at = 900 + i * 340
      lastAt[pick.memberId] = at
      timers.current.push(setTimeout(() => dispatch({ type: 'claim', ...pick }), at))
    })
    fresh.forEach((m) => {
      const done = (lastAt[m.id] ?? 600) + 500
      timers.current.push(setTimeout(() => setPicking((p) => p.filter((id) => id !== m.id)), done))
    })
  }, [live, receipt, members, dispatch])

  useEffect(() => {
    if (!requested) {
      paying.current = false
      return
    }
    if (paying.current) return
    paying.current = true
    const owing = members.filter((m) => m.kind === 'sim' && (requested.amounts[m.id] ?? 0) > 0)
    // Half of them were waiting with the app open: they have paid by the time
    // the next screen is up. The rest come in one at a time.
    const early = Math.floor(owing.length / 2)
    owing.forEach((m, i) => {
      const at = i < early ? 60 : 1700 + (i - early) * 1300
      timers.current.push(setTimeout(() => dispatch({ type: 'pay', memberId: m.id }), at))
    })
  }, [requested, members, dispatch])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  return picking
}
