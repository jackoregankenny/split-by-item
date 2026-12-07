import { Avatar, BigMoney, Icon, Merchant, RevolutMark, type IconName } from '../components/ui'
import { HOST_MEMBER } from '../lib/data'
import { money } from '../lib/money'
import type { RoomState } from '../lib/types'

/** What is left in the account after dinner went on the card. */
const BALANCE_CENTS = 184639

const QUICK: [IconName, string][] = [
  ['plus', 'Add money'],
  ['swap', 'Exchange'],
  ['list', 'Details'],
  ['more', 'More'],
]

const TABS: [IconName, string][] = [
  ['home', 'Home'],
  ['chart', 'Invest'],
  ['swap', 'Payments'],
  ['coin', 'Crypto'],
  ['hex', 'RevPoints'],
]

/**
 * The account home: wallpaper, balance and the latest payments. The dinner is
 * the top row; the money friends pay back lands above it.
 */
export function Home({ state, onOpen }: { state: RoomState; onOpen: () => void }) {
  const { tx, requested, paid, members } = state
  const amounts = requested?.amounts ?? {}
  const back = members.filter((m) => m.kind !== 'host' && paid.includes(m.id) && (amounts[m.id] ?? 0) > 0)
  const balance = BALANCE_CENTS + back.reduce((a, m) => a + amounts[m.id], 0)

  return (
    <div className="screen home on-wallpaper">
      <div className="scroll">
        <div className="wallpaper" aria-hidden="true" />

        <div className="home-top" aria-hidden="true">
          <span className="home-me">{HOST_MEMBER.initials}</span>
          <span className="home-search">
            <Icon name="search" size={18} />
            Search
          </span>
          <span className="glass-round">
            <Icon name="bars" size={20} />
          </span>
          <span className="glass-round">
            <Icon name="card" size={20} />
          </span>
        </div>

        <div className="balance">
          <span>Personal · EUR</span>
          <BigMoney cents={balance} currency={tx.currency} />
          <span className="glass-pill">Accounts</span>
        </div>

        <div className="quick" aria-hidden="true">
          {QUICK.map(([icon, label]) => (
            <span key={label}>
              <i>
                <Icon name={icon} size={22} />
              </i>
              {label}
            </span>
          ))}
        </div>

        <section className="card feed">
          {[...back].reverse().map((m) => (
            <div className="cell" key={m.id}>
              <Avatar member={m} size={40} />
              <span className="cell-main">
                <strong>{m.name}</strong>
                <small>Paid you back for dinner</small>
              </span>
              <span className="cell-side">
                <strong className="plus">+{money(amounts[m.id], tx.currency)}</strong>
              </span>
            </div>
          ))}
          <button className="cell" onClick={onOpen}>
            <Merchant size={40} />
            <span className="cell-main">
              <strong>{tx.merchant}</strong>
              <small>{tx.when}</small>
            </span>
            <span className="cell-side">
              <strong>−{money(tx.cents, tx.currency)}</strong>
              {requested && <small>Split</small>}
            </span>
          </button>
          <div className="cell">
            <span className="cell-icon orange">
              <Icon name="cart" size={20} />
            </span>
            <span className="cell-main">
              <strong>Fresh Market</strong>
              <small>Yesterday, 18:20</small>
            </span>
            <span className="cell-side">
              <strong>−€31.20</strong>
            </span>
          </div>
          <span className="feed-more">See all</span>
        </section>

        <p className="demo-note">A concept demo, not made by Revolut. No money moves.</p>
      </div>

      <nav className="tabbar" aria-hidden="true">
        {TABS.map(([icon, label], i) => (
          <span key={label} className={i === 0 ? 'on' : ''}>
            {i === 0 ? <RevolutMark size={22} /> : <Icon name={icon} size={24} />}
            {label}
          </span>
        ))}
      </nav>
    </div>
  )
}
