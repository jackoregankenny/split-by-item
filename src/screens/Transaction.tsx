import { ADDRESS, CARD } from '../lib/data'
import { money } from '../lib/money'
import type { RoomState } from '../lib/types'
import { BigMoney, Header, Icon, Merchant } from '../components/ui'

/** Where the card was used, drawn as a quiet street map. */
function PlaceMap() {
  return (
    <div className="map" aria-hidden="true">
      <svg viewBox="0 0 358 136" preserveAspectRatio="xMidYMid slice">
        <rect width="358" height="136" fill="#e9ebee" />
        <path d="M268-10c30 40 70 50 104 82" stroke="#cfe0f5" strokeWidth="16" fill="none" />
        <path d="M136 80l50 4-3 26-44 2z" fill="#d3ead6" />
        <g stroke="#fff" fill="none" strokeLinecap="round">
          <path d="M-10 94l130-22 130 14 120-32" strokeWidth="9" />
          <path d="M96-10l32 156M236-10l26 156" strokeWidth="7" />
          <path d="M-10 36l120-12 130 18 130-22" strokeWidth="4" />
          <path d="M30-10l22 156M168-10l22 156M310-10l16 156M-10 126l380-18" strokeWidth="3.5" />
        </g>
      </svg>
      <span className="map-pin">
        <Icon name="dining" size={18} />
      </span>
    </div>
  )
}

export function Transaction({
  state,
  onBack,
  onSplit,
  onScan,
}: {
  state: RoomState
  onBack: () => void
  onSplit: () => void
  onScan: () => void
}) {
  const { tx, requested, paid, members } = state
  const asked = requested ? members.filter((m) => m.kind !== 'host' && requested.amounts[m.id] > 0) : []
  const askedCents = asked.reduce((a, m) => a + (requested?.amounts[m.id] ?? 0), 0)
  const paidCount = asked.filter((m) => paid.includes(m.id)).length

  return (
    <div className="screen tx">
      <header className="nav">
        <button className="nav-btn" onClick={onBack} aria-label="Back">
          <Icon name="back" size={24} />
        </button>
      </header>

      <div className="scroll">
        <Header
          title={<BigMoney cents={tx.cents} currency={tx.currency} sign="−" />}
          link={tx.merchant}
          description={tx.when}
          avatar={<Merchant />}
        />

        <div className="actions">
          <button className="action primary" onClick={onSplit}>
            <Icon name="split" size={18} />
            Split bill
          </button>
          <button className="action" onClick={onScan}>
            <Icon name="camera" size={18} />
            Add receipt
          </button>
        </div>

        {requested && (
          <button className="card cell" onClick={onSplit}>
            <span className="cell-icon">
              <Icon name="users" size={20} />
            </span>
            <span className="cell-main">
              <strong>
                Split with {asked.length} {asked.length === 1 ? 'person' : 'people'}
              </strong>
              <small>
                {money(askedCents, tx.currency)} requested, {paidCount} of {asked.length} paid
              </small>
            </span>
            <Icon name="chevron" size={18} />
          </button>
        )}

        <section className="card place">
          <PlaceMap />
          <p>
            <Icon name="pin" size={16} />
            {ADDRESS}
          </p>
        </section>

        <dl className="card details">
          <div>
            <dt>Status</dt>
            <dd>Completed</dd>
          </div>
          <div>
            <dt>Card</dt>
            <dd>
              <i className="mini-card" />
              {CARD}
            </dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>Restaurants</dd>
          </div>
          <div>
            <dt>Points earned</dt>
            <dd>+360</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
