import { useState, type FormEvent } from 'react'
import { roomCurrency, roomTotal } from '../../shared/room'
import { ItemsList } from '../components/ItemsList'
import { percent, ShareBar } from '../components/ShareBar'
import { Avatar, BigMoney, Flow, Header, Icon, Merchant } from '../components/ui'
import { tapItem } from '../lib/claim'
import { money, splitByItems, splitByWeights } from '../lib/money'
import type { Dispatch, RoomStatus } from '../lib/room'
import type { RoomState } from '../lib/types'

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? words[0]?.[1] ?? '')).toUpperCase()
}

/** What a friend sees on their own phone after scanning the join code. */
export function Guest({
  state,
  dispatch,
  status,
  me,
}: {
  state: RoomState
  dispatch: Dispatch
  status: RoomStatus
  me: string
}) {
  const [name, setName] = useState('')
  const host = state.members.find((m) => m.kind === 'host')
  const self = state.members.find((m) => m.id === me)

  if (status === 'connecting') {
    return (
      <div className="screen guest center">
        <p className="muted">Opening the split</p>
      </div>
    )
  }

  if (status === 'offline' || state.v === 0 || !host) {
    return (
      <div className="screen guest center">
        <span className="empty-art">
          <Icon name="receipt" size={30} />
        </span>
        <h1>This split isn’t open</h1>
        <p className="muted">
          {status === 'offline'
            ? 'It couldn’t be reached. Check your connection and scan the code again.'
            : 'It may have been closed. Ask for a fresh code.'}
        </p>
      </div>
    )
  }

  const total = roomTotal(state)
  const currency = roomCurrency(state)

  if (!self) {
    const join = (e: FormEvent) => {
      e.preventDefault()
      const clean = name.trim()
      if (!clean) return
      dispatch({ type: 'join', member: { id: me, name: clean, initials: initialsOf(clean), color: -1, kind: 'guest' } })
    }
    return (
      <form className="screen guest join" onSubmit={join}>
        <div className="join-top">
          <Avatar member={host} size={72} />
          <h1>{host.name} is splitting dinner</h1>
          <p>
            {money(total, currency)} at {state.tx.merchant}
          </p>
        </div>
        <div className="join-form">
          <label className="field">
            <span>Your name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              autoFocus
              autoComplete="given-name"
              placeholder="Maria"
            />
          </label>
          <button className="btn wide light" disabled={!name.trim()}>
            Join the split
          </button>
        </div>
      </form>
    )
  }

  const { members, mode, receipt, claims, requested, paid } = state
  const ids = members.map((m) => m.id)
  const itemSplit = receipt ? splitByItems(receipt, ids, claims) : null
  const byItem = mode === 'items' && receipt && itemSplit
  const totals = byItem
    ? itemSplit.totals
    : mode === 'items'
      ? Object.fromEntries(ids.map((id) => [id, 0]))
      : splitByWeights(total, ids, mode === 'shares' ? ids.map((id) => state.shares[id] ?? 1) : ids.map(() => 1))
  const unassigned = byItem ? itemSplit.unassignedCents : mode === 'items' ? total : 0
  const mine = requested ? (requested.amounts[me] ?? 0) : (totals[me] ?? 0)
  const hasPaid = paid.includes(me)

  return (
    <div className="screen guest">
      <div className="scroll">
        <Header
          title={`Split with ${host.name}`}
          description={`${host.name} paid ${money(total, currency)} at ${receipt?.merchant || state.tx.merchant}`}
          avatar={<Merchant size={48} />}
        />

        <section className="card bill">
          <Avatar member={self} size={44} />
          <span className="person-main">
            <small>Your share</small>
            <BigMoney cents={mine} currency={currency} />
          </span>
        </section>

        <ShareBar
          label={byItem ? 'Claimed so far' : 'Who pays what'}
          value={
            byItem ? (
              <>
                <Flow cents={total - unassigned} currency={currency} />
                <span className="of"> of {money(total, currency)}</span>
              </>
            ) : (
              `${percent(totals[me] ?? 0, total)}% is yours`
            )
          }
          members={members}
          totals={totals}
          total={total}
          unassigned={unassigned}
          me={me}
          showPercent
        />

        {byItem ? (
          <>
            <div className="targets-label solo">Tap what you had. Tap a shared item too.</div>
            <ItemsList
              receipt={receipt}
              members={members}
              claims={claims}
              split={itemSplit}
              me={me}
              target={me}
              onTap={(item) => !requested && tapItem(state, dispatch, item, me)}
            />
          </>
        ) : (
          <p className="guest-wait">
            {mode === 'items'
              ? `${host.name} is scanning the receipt. The items will appear here.`
              : `${host.name} is splitting this ${mode === 'equal' ? 'equally' : 'by shares'}.`}
          </p>
        )}
      </div>

      <footer className="cta">
        {!requested ? (
          <p className="cta-wait">{host.name} sends the request once everyone has picked.</p>
        ) : hasPaid ? (
          <p className="cta-paid">
            <span className="tick">
              <Icon name="check" size={12} />
            </span>
            Paid {money(mine, currency)} to {host.name}
          </p>
        ) : (
          <button className="btn wide" onClick={() => dispatch({ type: 'pay', memberId: me })}>
            Pay {host.name} {money(mine, currency)}
          </button>
        )}
        <small className="demo-note">A concept demo, not made by Revolut. No money moves.</small>
      </footer>
    </div>
  )
}
