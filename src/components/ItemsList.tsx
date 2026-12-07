import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { itemsTotal, tipOf } from '../../shared/room'
import { colorOf, EVERYONE } from '../lib/data'
import { money, type ItemSplit } from '../lib/money'
import type { Claims, Item, Member, Receipt } from '../lib/types'
import { Avatar, Flow, Icon, listNames, youOr } from './ui'

function whoLine(item: Item, members: Member[], units: Record<string, number>, me: string) {
  const claimants = members.filter((m) => (units[m.id] ?? 0) > 0)
  if (claimants.length === 0) return null
  const even = claimants.every((m) => units[m.id] === units[claimants[0].id])
  if (claimants.length === members.length && members.length > 1 && even) return 'Everyone'
  return listNames(
    claimants.map((m) => (item.qty > 1 && !even ? `${youOr(m, me)} ×${units[m.id]}` : youOr(m, me))),
  )
}

/**
 * The receipt as a list you tap. `target` is who a tap claims for: a member
 * id, or EVERYONE. Rows flash in a friend's colour when they claim something
 * on their own phone.
 */
export function ItemsList({
  receipt,
  members,
  claims,
  split,
  me,
  target,
  onTap,
  onTip,
}: {
  receipt: Receipt
  members: Member[]
  claims: Claims
  split: ItemSplit
  me: string
  target: string
  onTap: (item: Item) => void
  /** Given to whoever paid: lets them change the tip. */
  onTip?: (percent: number) => void
}) {
  const [flash, setFlash] = useState<Record<string, string>>({})
  const seen = useRef<Claims | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    const before = seen.current
    seen.current = claims
    if (!before) return
    const lit: Record<string, string> = {}
    for (const item of receipt.items) {
      const joined = members.find(
        (m) => m.id !== me && (claims[item.id]?.[m.id] ?? 0) > (before[item.id]?.[m.id] ?? 0),
      )
      if (joined) lit[item.id] = colorOf(joined).bg
    }
    const ids = Object.keys(lit)
    if (ids.length === 0) return
    setFlash((f) => ({ ...f, ...lit }))
    // Not cleared when the next claim lands, or a busy table would stay lit.
    timers.current.push(
      setTimeout(() => {
        setFlash((f) => {
          const next = { ...f }
          for (const id of ids) if (next[id] === lit[id]) delete next[id]
          return next
        })
      }, 900),
    )
  }, [claims, members, me, receipt.items])

  const tip = tipOf(receipt)
  // The usual choices, plus whatever the receipt came with if it is none of them.
  const tipChoices = [...new Set([0, 10, 15, 20, tip.percent])].sort((a, b) => a - b)

  const pill = useId()
  const tipLine = receipt.extras.find((e) => e.tip)
  const { currency } = receipt

  return (
    <>
      <ul className="card items">
        {receipt.items.map((item) => {
        const units = claims[item.id] ?? {}
        const claimants = members.filter((m) => (units[m.id] ?? 0) > 0)
        const who = whoLine(item, members, units, me)
        const mine =
          target === EVERYONE ? claimants.length === members.length : (units[target] ?? 0) > 0
        const myPart = split.perItem[item.id]?.[me]
        const shared = claimants.length > 1
        // Every unit of the line has an owner: nothing left for anyone to claim.
        const taken = claimants.reduce((a, m) => a + units[m.id], 0)
        const full = claimants.length > 0 && taken >= item.qty
        // Colour says whose it is, fill says whether it is settled: a solid
        // tick has every unit claimed, a ring still has some going.
        const check =
          claimants.length === 0 ? '' : `${mine ? ' mine' : ' theirs'}${full ? ' full' : ' part'}`
        return (
          <li key={item.id}>
            <button
              className={`item${mine ? ' mine' : ''}${claimants.length === 0 ? ' open' : ''}`}
              style={{ '--flash': flash[item.id] ?? 'transparent' } as CSSProperties}
              data-flash={flash[item.id] ? '' : undefined}
              aria-pressed={mine}
              data-item={item.id}
              onClick={() => onTap(item)}
            >
              <span className={`item-check${check}`}>{(mine || full) && <Icon name="check" size={13} />}</span>
              <span className="item-main">
                <span className="item-name">
                  {item.qty > 1 && <em>{item.qty}×</em>}
                  {item.name}
                </span>
                <span className="item-who">{who ?? 'Not claimed yet'}</span>
              </span>
              <span className="item-faces">
                <AnimatePresence initial={false}>
                  {claimants.slice(0, 4).map((m) => (
                    <motion.span
                      key={m.id}
                      layout
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      transition={{ type: 'spring', damping: 18, stiffness: 420 }}
                    >
                      <Avatar member={m} size={22} badge={units[m.id] > 1 ? units[m.id] : undefined} />
                    </motion.span>
                  ))}
                </AnimatePresence>
              </span>
              <span className="item-price">
                {money(item.cents, receipt.currency)}
                {shared && myPart != null && myPart > 0 && (
                  <small>yours {money(myPart, receipt.currency)}</small>
                )}
              </span>
            </button>
          </li>
        )
      })}
      </ul>

      <section className="card summary">
        <div className="summary-row">
          <span>Items</span>
          <span>{money(itemsTotal(receipt), currency)}</span>
        </div>
        {receipt.extras
          .filter((e) => !e.tip)
          .map((e) => (
            <div className="summary-row" key={e.label}>
              <span>{e.label}</span>
              <span>{money(e.cents, currency)}</span>
            </div>
          ))}
        {(tipLine || onTip) && (
          <div className="summary-row">
            <span>{onTip || !tipLine ? 'Tip' : tipLine.label}</span>
            <Flow cents={tip.cents} currency={currency} />
          </div>
        )}
        {onTip && (
          <div
            className="tabs tip-seg"
            role="group"
            aria-label="Tip"
            style={{ gridTemplateColumns: `repeat(${tipChoices.length}, 1fr)` }}
          >
            {tipChoices.map((percent) => (
              <button
                key={percent}
                className={tip.percent === percent ? 'on' : ''}
                aria-pressed={tip.percent === percent}
                onClick={() => onTip(percent)}
              >
                {tip.percent === percent && (
                  <motion.span
                    layoutId={pill}
                    className="tab-pill"
                    transition={{ type: 'spring', damping: 34, stiffness: 380 }}
                  />
                )}
                <span>{percent === 0 ? 'None' : `${percent}%`}</span>
              </button>
            ))}
          </div>
        )}
        <div className="summary-row total">
          <span>Total</span>
          <Flow cents={receipt.totalCents} currency={currency} />
        </div>
        <p className="summary-note">Tax and tip follow the food: each person pays them in proportion to what they had.</p>
      </section>
    </>
  )
}
