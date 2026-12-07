import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { colorOf } from '../lib/data'
import type { Member } from '../lib/types'
import { youOr } from './ui'

export const percent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0)

/**
 * Who is paying how much of the bill, as one bar. Nobody should have to work
 * out a percentage in their head; the widths do it for them.
 */
export function ShareBar({
  label,
  value,
  members,
  totals,
  total,
  unassigned = 0,
  me,
  showPercent,
}: {
  label: string
  value: ReactNode
  members: Member[]
  totals: Record<string, number>
  total: number
  unassigned?: number
  me: string
  showPercent?: boolean
}) {
  const segments = members.filter((m) => (totals[m.id] ?? 0) > 0)
  const spring = { type: 'spring', damping: 30, stiffness: 260 } as const
  return (
    <section className="card sharebar">
      <div className="sharebar-head">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div
        className="sharebar-track"
        role="img"
        aria-label={members.map((m) => `${youOr(m, me)} ${percent(totals[m.id] ?? 0, total)}%`).join(', ')}
      >
        <AnimatePresence initial={false}>
          {segments.map((m) => (
            <motion.span
              key={m.id}
              className="sharebar-seg"
              style={{ background: colorOf(m).bar }}
              initial={{ flexGrow: 0, opacity: 0 }}
              animate={{ flexGrow: totals[m.id], opacity: 1 }}
              exit={{ flexGrow: 0, opacity: 0 }}
              transition={spring}
            />
          ))}
          {unassigned > 0 && (
            <motion.span
              key="__unassigned"
              className="sharebar-seg unassigned"
              initial={{ flexGrow: 0, opacity: 0 }}
              animate={{ flexGrow: unassigned, opacity: 1 }}
              exit={{ flexGrow: 0, opacity: 0 }}
              transition={spring}
            />
          )}
        </AnimatePresence>
      </div>
      <ul className="sharebar-legend">
        {members.map((m) => (
          <li key={m.id}>
            <i style={{ background: colorOf(m).bar }} />
            {youOr(m, me)}
            {showPercent && <b>{percent(totals[m.id] ?? 0, total)}%</b>}
          </li>
        ))}
        {unassigned > 0 && (
          <li>
            <i className="unassigned" />
            Unclaimed
            {showPercent && <b>{percent(unassigned, total)}%</b>}
          </li>
        )}
      </ul>
    </section>
  )
}
