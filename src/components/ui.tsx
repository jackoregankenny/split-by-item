import NumberFlow from '@number-flow/react'
import { motion, type PanInfo } from 'motion/react'
import type { CSSProperties, ReactNode } from 'react'
import { colorOf } from '../lib/data'
import { formatter } from '../lib/money'
import type { Member } from '../lib/types'

const dot = (cx: number) => <circle cx={cx} cy="12" r="1.7" fill="currentColor" stroke="none" />

const PATHS = {
  back: <path d="M20 12H4.5M11 5.5L4.5 12l6.5 6.5" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  bars: <path d="M6 20v-6M12 20V5M18 20v-9" strokeWidth="3.2" />,
  swap: (
    <>
      <path d="M4 8.5h15M15.5 5L19 8.5 15.5 12" />
      <path d="M20 15.5H5M8.5 12L5 15.5 8.5 19" />
    </>
  ),
  list: <path d="M5 7h14M5 12h14M5 17h9" strokeWidth="2.4" />,
  home: <path d="M4.5 11L12 4.5l7.5 6.5V19a1 1 0 0 1-1 1h-4v-5.5h-5V20h-4a1 1 0 0 1-1-1z" />,
  chart: <path d="M4 20h16M6.5 16v-4M11 16V8.5M15.5 16v-6M4.5 8L10 4.5l4 2.5 5.5-3" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 8h3.5a2 2 0 0 1 0 4H9.5zM9.5 12h4a2 2 0 0 1 0 4h-4zM9.5 8v8M11 6.5V8M11 16v1.5" strokeWidth="1.6" />
    </>
  ),
  hex: (
    <>
      <path d="M12 3.5l7.5 4.25v8.5L12 20.5l-7.5-4.25v-8.5z" />
      <path d="M12 9l.9 2.1 2.1.9-2.1.9L12 15l-.9-2.1L9 12l2.1-.9z" fill="currentColor" strokeWidth="1" />
    </>
  ),
  cart: (
    <>
      <path d="M3.5 5h2.2l2 10h9.6l1.7-7H7" />
      <circle cx="9.5" cy="19" r="1.2" />
      <circle cx="16.5" cy="19" r="1.2" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.8" />
      <circle cx="12" cy="16.6" r="0.6" fill="currentColor" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  chevron: <path d="M9 5l7 7-7 7" />,
  more: (
    <>
      {dot(5)}
      {dot(12)}
      {dot(19)}
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  camera: (
    <>
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1-1.6a1 1 0 0 1 .9-.4h4.8a1 1 0 0 1 .9.4l1 1.6h1.2A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" />
      <circle cx="12" cy="12.5" r="3.2" />
    </>
  ),
  image: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="M4.5 17l4.8-4.3a1.5 1.5 0 0 1 2 0L15 16l1.6-1.4a1.5 1.5 0 0 1 2 0l1.9 1.8" />
    </>
  ),
  bolt: <path d="M13 3L5 13.5h6L10 21l8.5-11h-6z" />,
  qr: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1.2" />
      <rect x="14" y="4" width="6" height="6" rx="1.2" />
      <rect x="4" y="14" width="6" height="6" rx="1.2" />
      <path d="M14 14h2.5v2.5H14zM20 14v2M17.5 20H20v-1.5M14 20v-.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" />
      <path d="M16 5.6a3.2 3.2 0 0 1 0 5.8M18 14.4c1.7.7 2.7 2.3 3 4.6" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3.5h12v17l-2.4-1.6-2.4 1.6-1.2-1.2-1.2 1.2-2.4-1.6L6 20.5z" />
      <path d="M9 8h6M9 11.5h6M9 15h3.5" />
    </>
  ),
  split: (
    <>
      <path d="M12 21v-7" />
      <path d="M12 14c0-4-6-3.5-6-9" />
      <path d="M12 14c0-4 6-3.5 6-9" />
      <path d="M3.5 7.5L6 5l2.5 2.5M15.5 7.5L18 5l2.5 2.5" />
    </>
  ),
  share: (
    <>
      <path d="M12 15V4M8 7.5l4-4 4 4" />
      <path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12" />
    </>
  ),
  link: (
    <>
      <path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M13.5 10.5a4 4 0 0 0-5.7 0L5 13.3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" />,
  card: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M3 10h18" />
    </>
  ),
  dining: <path d="M7 3v7a2 2 0 0 0 2 2v9M5 3v5M9 3v5M16 3c-1.7 1-2.5 3-2.5 5.5s.8 3.5 2.5 4V21" />,
  refresh: (
    <>
      <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5" />
      <path d="M20 4v4.5h-4.5" />
      <path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5" />
      <path d="M4 20v-4.5h4.5" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

export function Avatar({
  member,
  size = 40,
  badge,
  ring,
}: {
  member: Member
  size?: number
  badge?: ReactNode
  ring?: boolean
}) {
  const c = colorOf(member)
  return (
    <span
      className={`avatar${ring ? ' ring' : ''}`}
      style={{ '--s': `${size}px`, '--bg': c.bg, '--fg': c.fg } as CSSProperties}
    >
      {member.initials}
      {badge != null && <span className="avatar-badge">{badge}</span>}
    </span>
  )
}

/** A currency amount that rolls between values instead of jumping. */
export function Flow({ cents, currency, className }: { cents: number; currency: string; className?: string }) {
  return (
    <NumberFlow
      className={className}
      value={cents / 100}
      locales="en-IE"
      format={{ style: 'currency', currency, minimumFractionDigits: 2 }}
    />
  )
}

/** Large amount with quieter minor units, the way banking apps set a headline figure. */
export function BigMoney({ cents, currency, sign }: { cents: number; currency: string; sign?: string }) {
  return (
    <span className="bigmoney">
      {sign}
      {formatter(currency)
        .formatToParts(cents / 100)
        .map((p, i) =>
          p.type === 'decimal' || p.type === 'fraction' ? (
            <span className="minor" key={i}>
              {p.value}
            </span>
          ) : (
            p.value
          ),
        )}
    </span>
  )
}

/**
 * The Revolut screen header: a heavy title set left, with an optional link
 * line, a grey description and an avatar on the right.
 */
export function Header({
  title,
  link,
  description,
  avatar,
}: {
  title: ReactNode
  link?: ReactNode
  description?: ReactNode
  avatar?: ReactNode
}) {
  return (
    <div className="header">
      <div className="header-main">
        <h1>{title}</h1>
        {link && <p className="header-link">{link}</p>}
        {description && <p className="header-desc">{description}</p>}
      </div>
      {avatar}
    </div>
  )
}

/** Revolut's logo mark, from the Simple Icons set. Their trademark, used to show where the feature would live. */
export function RevolutMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.9133 6.9566C20.9133 3.1208 17.7898 0 13.9503 0H2.424v3.8605h10.9782c1.7376 0 3.177 1.3651 3.2087 3.043.016.84-.2994 1.633-.8878 2.2324-.5886.5998-1.375.9303-2.2144.9303H9.2322a.2756.2756 0 0 0-.2755.2752v3.431c0 .0585.018.1142.052.1612L16.2646 24h5.3114l-7.2727-10.094c3.6625-.1838 6.61-3.2612 6.61-6.9494zM6.8943 5.9229H2.424V24h4.4704z" />
    </svg>
  )
}

/** The restaurant's logo, as a merchant avatar. */
export function Merchant({ size = 56 }: { size?: number }) {
  return (
    <span className="merchant" style={{ '--s': `${size}px` } as CSSProperties} aria-hidden="true">
      B<i>&amp;</i>R
    </span>
  )
}

/** Bottom sheet that lives inside the phone. Drag down or tap the backdrop to close. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 500) onClose()
  }
  return (
    <>
      <motion.div
        className="backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        className="sheet"
        role="dialog"
        aria-label={title}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 32, stiffness: 340 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={onDragEnd}
      >
        <div className="sheet-grab" />
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn small" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>
        {children}
      </motion.div>
    </>
  )
}

export const youOr = (m: Member, me: string) => (m.id === me ? 'You' : m.name)

export function listNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
