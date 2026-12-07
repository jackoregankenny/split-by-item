import { EVERYONE } from './data'
import type { Dispatch } from './room'
import type { Item, RoomState } from './types'

/**
 * One tap on a receipt line. For a single item it toggles the claim. For a
 * line with several units (3 pints) each tap takes one more, then clears.
 */
export function tapItem(state: RoomState, dispatch: Dispatch, item: Item, target: string) {
  const current = state.claims[item.id] ?? {}
  const ids = state.members.map((m) => m.id)
  if (target === EVERYONE) {
    const all = ids.every((id) => (current[id] ?? 0) > 0)
    const units = all ? {} : Object.fromEntries(ids.map((id) => [id, Math.max(current[id] ?? 0, 1)]))
    dispatch({ type: 'claims', itemId: item.id, units })
    return
  }
  const have = current[target] ?? 0
  dispatch({ type: 'claim', itemId: item.id, memberId: target, units: have >= item.qty ? 0 : have + 1 })
}

/** Everything nobody has claimed gets shared by the whole table. */
export function shareUnclaimed(state: RoomState, dispatch: Dispatch) {
  const ids = state.members.map((m) => m.id)
  for (const item of state.receipt?.items ?? []) {
    const units = state.claims[item.id] ?? {}
    if (ids.some((id) => (units[id] ?? 0) > 0)) continue
    dispatch({ type: 'claims', itemId: item.id, units: Object.fromEntries(ids.map((id) => [id, 1])) })
  }
}
