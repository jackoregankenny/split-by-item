import { AnimatePresence, motion } from 'motion/react'
import { roomCurrency } from '../../shared/room'
import { Avatar, Icon } from '../components/ui'
import { money } from '../lib/money'
import type { RoomState } from '../lib/types'

export function Sent({
  state,
  onDone,
  onRestart,
}: {
  state: RoomState
  onDone: () => void
  onRestart: () => void
}) {
  const currency = roomCurrency(state)
  const amounts = state.requested?.amounts ?? {}
  const asked = state.members.filter((m) => m.kind !== 'host' && (amounts[m.id] ?? 0) > 0)
  const total = asked.reduce((a, m) => a + amounts[m.id], 0)
  const back = asked.filter((m) => state.paid.includes(m.id)).reduce((a, m) => a + amounts[m.id], 0)
  const settled = asked.length > 0 && asked.every((m) => state.paid.includes(m.id))

  return (
    <div className="screen sent">
      <div className="scroll">
        <div className="sent-hero">
          <motion.span
            className="sent-tick"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 14, stiffness: 220 }}
          >
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <motion.path
                d="M5 12.5l4.5 4.5L19 7.5"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.2, duration: 0.4 }}
              />
            </svg>
          </motion.span>
          <h1>{settled ? 'All paid back' : 'Requests sent'}</h1>
          <p>
            {money(back, currency)} of {money(total, currency)} back so far
          </p>
        </div>

        <ul className="card sent-list">
          {asked.map((m) => {
            const paid = state.paid.includes(m.id)
            return (
              <li key={m.id}>
                <Avatar member={m} size={40} />
                <span className="person-main">
                  <strong>{m.name}</strong>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.small
                      key={paid ? 'paid' : 'sent'}
                      className={`status${paid ? ' paid' : ''}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                    >
                      {paid && <Icon name="check" size={13} />}
                      {paid ? 'Paid' : 'Requested'}
                    </motion.small>
                  </AnimatePresence>
                </span>
                <span className="amount-pill">
                  {paid && '+'}
                  {money(amounts[m.id], currency)}
                </span>
              </li>
            )
          })}
        </ul>
      </div>

      <footer className="cta">
        <button className="btn wide" onClick={onDone}>
          Done
        </button>
        <button className="btn wide quiet" onClick={onRestart}>
          Start a new split
        </button>
      </footer>
    </div>
  )
}
