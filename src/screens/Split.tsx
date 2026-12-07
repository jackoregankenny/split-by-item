import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { roomCurrency, roomTotal } from '../../shared/room'
import { ItemsList } from '../components/ItemsList'
import { percent, ShareBar } from '../components/ShareBar'
import { Avatar, Flow, Header, Icon, listNames, Merchant, Sheet, youOr } from '../components/ui'
import { shareUnclaimed, tapItem } from '../lib/claim'
import { CONTACTS, EVERYONE, QR_JOINERS, SAMPLE_LINES, SIMS } from '../lib/data'
import { money, splitByItems, splitByWeights } from '../lib/money'
import type { Dispatch } from '../lib/room'
import type { Member, Mode, RoomState } from '../lib/types'
import { trayHeight } from './Camera'

const TABS: { id: Mode; label: string }[] = [
  { id: 'equal', label: 'Equally' },
  { id: 'items', label: 'By item' },
  { id: 'shares', label: 'Shares' },
]

const spring = { type: 'spring', damping: 34, stiffness: 380 } as const

/** The people in the split. */
function SplitWith({ members, me, onAdd }: { members: Member[]; me: string; onAdd: () => void }) {
  // Six slots across: people, then "+N" if they don't all fit, then Add.
  const shown = members.length > 5 ? members.slice(0, 4) : members
  return (
    <section className="card">
      <div className="splitwith-head">
        <h2>Split with</h2>
        <span>{members.length === 1 ? 'Just you so far' : `${members.length} people`}</span>
      </div>
      <div className="faces">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((m) => (
            <motion.span
              key={m.id}
              className="face"
              layout
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: 'spring', damping: 22, stiffness: 340 }}
            >
              <Avatar member={m} size={48} />
              <small>{youOr(m, me)}</small>
            </motion.span>
          ))}
        </AnimatePresence>
        {members.length > shown.length && (
          <span className="face">
            <span className="avatar plain">+{members.length - shown.length}</span>
            <small>more</small>
          </span>
        )}
        <button className="face" onClick={onAdd}>
          <span className="avatar plain">
            <Icon name="plus" size={20} />
          </span>
          <small>Add</small>
        </button>
      </div>
    </section>
  )
}

export function Split({
  state,
  dispatch,
  me,
  picking,
  joinUrl,
  code,
  scanning,
  incoming,
  onBack,
  onScan,
  onRestart,
  notify,
}: {
  state: RoomState
  dispatch: Dispatch
  me: string
  picking: string[]
  joinUrl: string
  code: string
  /** The camera tray is open over the bottom of this screen. */
  scanning: boolean
  /** How many lines of the receipt the camera has read so far. */
  incoming: number
  onBack: () => void
  onScan: () => void
  onRestart: () => void
  notify: (text: string) => void
}) {
  const [sheet, setSheet] = useState<null | 'people' | 'review' | 'menu' | 'invite'>(null)
  const [target, setTarget] = useState(me)
  const scroller = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const incomingList = useRef<HTMLUListElement>(null)

  const { members, mode, receipt, claims, live } = state
  const ids = members.map((m) => m.id)
  const total = roomTotal(state)
  const currency = roomCurrency(state)
  const others = members.filter((m) => m.id !== me)
  const sims = members.filter((m) => m.kind === 'sim')
  const hasGuests = members.some((m) => m.kind === 'guest')

  const itemSplit = receipt ? splitByItems(receipt, ids, claims) : null
  const totals =
    mode === 'items'
      ? (itemSplit?.totals ?? Object.fromEntries(ids.map((id) => [id, 0])))
      : splitByWeights(total, ids, mode === 'shares' ? ids.map((id) => state.shares[id] ?? 1) : ids.map(() => 1))
  const unassigned = mode === 'items' ? (itemSplit?.unassignedCents ?? total) : 0
  const owed = others.reduce((a, m) => a + (totals[m.id] ?? 0), 0)
  const byItem = mode === 'items' && receipt && itemSplit

  // A removed person can't stay selected.
  useEffect(() => {
    if (target !== EVERYONE && !ids.includes(target)) setTarget(me)
  }, [ids, target, me])

  // Inviting means friends pick for themselves. While the code is on screen
  // in the solo demo, scripted friends scan it one after the other. Picking
  // starts once the code is put away, so the joins and the picks don't overlap.
  const inviting = sheet === 'invite'
  const [scripted, setScripted] = useState(true)
  const invited = useRef(false)
  const joins = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => joins.current.forEach(clearTimeout), [])
  useEffect(() => {
    if (!inviting) {
      if (invited.current && !live) dispatch({ type: 'live', on: true })
      return
    }
    invited.current = true
    if (!scripted || hasGuests || joins.current.length > 0) return
    QR_JOINERS.filter((id) => !ids.includes(id)).forEach((id, i) => {
      joins.current.push(setTimeout(() => dispatch({ type: 'join', member: SIMS[id] }), 1500 + i * 1400))
    })
    // Only when the sheet opens or closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inviting])

  // The newest person to come in while the code is up, to name them under it.
  const [newest, setNewest] = useState<Member | null>(null)
  const seen = useRef(ids)
  useEffect(() => {
    const fresh = members.filter((m) => !seen.current.includes(m.id))
    seen.current = ids
    if (inviting && fresh.length > 0) setNewest(fresh[fresh.length - 1])
    if (!inviting) setNewest(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(), inviting])

  // While the camera tray is open, keep the "By item" section in the part of
  // the screen it leaves free, and follow the newest line as it is read.
  const hasReceipt = receipt != null
  useEffect(() => {
    const el = scroller.current
    if (!el || !tabs.current) return
    const top = tabs.current.offsetTop - el.offsetTop - 4
    if (!scanning) {
      if (hasReceipt) el.scrollTo({ top, behavior: 'smooth' })
      return
    }
    const last = incomingList.current?.lastElementChild as HTMLElement | null | undefined
    const free = el.clientHeight - trayHeight(el.closest('.phone-screen'))
    const newest = last ? last.offsetTop + last.offsetHeight - el.offsetTop - free + 14 : 0
    el.scrollTo({ top: Math.max(top, newest), behavior: 'smooth' })
    // Only when the tray opens or closes, or another line lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning, incoming])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl)
      notify('Link copied')
    } catch {
      notify('Copy the code instead')
    }
  }

  const shareLink = async () => {
    if (!navigator.share) return copyLink()
    try {
      await navigator.share({ title: 'Split the bill', text: `Pick what you had at ${state.tx.merchant}`, url: joinUrl })
    } catch {
      // Closing the share sheet is not an error.
    }
  }

  const pickingNames = members.filter((m) => picking.includes(m.id)).map((m) => m.name)
  const liveLine =
    pickingNames.length > 0
      ? `${listNames(pickingNames)} ${pickingNames.length === 1 ? 'is' : 'are'} picking`
      : itemSplit && itemSplit.unclaimedItems > 0
        ? `${itemSplit.unclaimedItems} ${itemSplit.unclaimedItems === 1 ? 'item' : 'items'} still to claim`
        : 'Everything is claimed'

  const barLabel = mode === 'equal' ? 'Each person pays' : mode === 'shares' ? 'Split by shares' : 'Claimed so far'
  const barValue =
    mode === 'equal' ? (
      <Flow cents={totals[me] ?? 0} currency={currency} />
    ) : mode === 'shares' ? (
      `${ids.reduce((a, id) => a + (state.shares[id] ?? 1), 0)} shares`
    ) : (
      <>
        <Flow cents={total - unassigned} currency={currency} />
        <span className="of"> of {money(total, currency)}</span>
      </>
    )

  return (
    <div className="screen split">
      <header className="nav">
        <button className="nav-btn" onClick={onBack} aria-label="Back">
          <Icon name="back" size={24} />
        </button>
        <span className="nav-end">
          <button className="nav-pill" onClick={() => setSheet('invite')}>
            <Icon name="qr" size={18} />
            Invite
          </button>
          <button className="nav-btn" onClick={() => setSheet('menu')} aria-label="More">
            <Icon name="more" size={24} />
          </button>
        </span>
      </header>

      <div className="scroll" ref={scroller}>
        <Header
          title="Split bill"
          description={`${money(total, currency)} at ${receipt?.merchant || state.tx.merchant}`}
          avatar={<Merchant size={48} />}
        />

        <div className="actions">
          <button className={`action${receipt ? '' : ' primary'}`} onClick={onScan}>
            <Icon name="camera" size={18} />
            {receipt ? 'Retake photo' : 'Scan receipt'}
          </button>
        </div>

        <SplitWith members={members} me={me} onAdd={() => setSheet('people')} />

        <div className="tabs" role="tablist" ref={tabs}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={mode === tab.id}
              className={mode === tab.id ? 'on' : ''}
              onClick={() => dispatch({ type: 'mode', mode: tab.id })}
            >
              {mode === tab.id && <motion.span layoutId="tab-pill" className="tab-pill" transition={spring} />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {mode === 'items' && !receipt ? (
          scanning && incoming > 0 ? (
            <ul className="card items incoming" ref={incomingList}>
              {SAMPLE_LINES.slice(0, incoming).map(({ item }) => (
                <motion.li
                  key={item.id}
                  className="item"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', damping: 30, stiffness: 420 }}
                >
                  <span className="item-check" />
                  <span className="item-main">
                    <span className="item-name">
                      {item.qty > 1 && <em>{item.qty}×</em>}
                      {item.name}
                    </span>
                  </span>
                  <span className="item-price">{money(item.cents, currency)}</span>
                </motion.li>
              ))}
            </ul>
          ) : (
            <section className="card empty">
              <span className="empty-art">
                <Icon name="receipt" size={30} />
              </span>
              <h2>Pay for what you had</h2>
              <p>Take a photo of the receipt. Every line becomes something people can claim.</p>
              {!scanning && (
                <button className="btn" onClick={onScan}>
                  <Icon name="camera" size={18} />
                  Scan receipt
                </button>
              )}
            </section>
          )
        ) : (
          <ShareBar
            label={barLabel}
            value={barValue}
            members={members}
            totals={totals}
            total={total}
            unassigned={unassigned}
            me={me}
            showPercent={mode !== 'equal'}
          />
        )}

        {byItem ? (
          <>
            {live ? (
              <div className="live-line">
                <i className={pickingNames.length ? 'pulse' : ''} />
                {liveLine}
              </div>
            ) : (
              <div className="live-line">
                Only you are picking
                <button className="link-btn" onClick={() => setSheet('invite')}>
                  Invite friends
                </button>
              </div>
            )}

            <div className="targets">
              <span className="targets-label">Tap items for</span>
              <div className="targets-row">
                {members.map((m) => (
                  <button
                    key={m.id}
                    className={`target${target === m.id ? ' on' : ''}`}
                    aria-pressed={target === m.id}
                    onClick={() => setTarget(m.id)}
                  >
                    <Avatar member={m} size={36} ring={target === m.id} />
                    <span>{youOr(m, me)}</span>
                    <Flow cents={totals[m.id] ?? 0} currency={currency} />
                  </button>
                ))}
                <button
                  className={`target${target === EVERYONE ? ' on' : ''}`}
                  aria-pressed={target === EVERYONE}
                  onClick={() => setTarget(EVERYONE)}
                >
                  <span className={`avatar group${target === EVERYONE ? ' ring' : ''}`}>
                    <Icon name="users" size={18} />
                  </span>
                  <span>Everyone</span>
                  <small>shared</small>
                </button>
              </div>
            </div>

            <ItemsList
              receipt={receipt}
              members={members}
              claims={claims}
              split={itemSplit}
              me={me}
              target={target}
              onTap={(item) => tapItem(state, dispatch, item, target)}
              onTip={(percent) => dispatch({ type: 'tip', percent })}
            />
          </>
        ) : mode !== 'items' ? (
          <ul className="card people">
            {members.map((m) => (
              <motion.li key={m.id} layout="position" transition={spring}>
                <Avatar member={m} size={44} />
                <span className="person-main">
                  <strong>{youOr(m, me)}</strong>
                  <small>{percent(totals[m.id] ?? 0, total)}% of bill</small>
                </span>
                {mode === 'shares' && (
                  <span className="stepper">
                    <button
                      onClick={() => dispatch({ type: 'shares', memberId: m.id, n: (state.shares[m.id] ?? 1) - 1 })}
                      disabled={(state.shares[m.id] ?? 1) <= 0}
                      aria-label={`Fewer shares for ${m.name}`}
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <b>{state.shares[m.id] ?? 1}</b>
                    <button
                      onClick={() => dispatch({ type: 'shares', memberId: m.id, n: (state.shares[m.id] ?? 1) + 1 })}
                      disabled={(state.shares[m.id] ?? 1) >= 9}
                      aria-label={`More shares for ${m.name}`}
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </span>
                )}
                <span className="amount-pill">
                  <Flow cents={totals[m.id] ?? 0} currency={currency} />
                </span>
              </motion.li>
            ))}
          </ul>
        ) : null}

        {scanning && <div className="tray-space" />}
      </div>

      {!(mode === 'items' && !receipt) && (
        <footer className="cta">
          {mode === 'items' && unassigned > 0 && (
            <div className="cta-note">
              <span>
                <Flow cents={unassigned} currency={currency} /> still unclaimed
              </span>
              <button className="link-btn" onClick={() => shareUnclaimed(state, dispatch)}>
                Split it equally
              </button>
            </div>
          )}
          <button
            className="btn wide"
            disabled={others.length > 0 && (owed === 0 || unassigned > 0)}
            onClick={() => setSheet(others.length === 0 ? 'people' : 'review')}
          >
            {others.length === 0 ? (
              'Add someone to split with'
            ) : (
              <>
                Request <Flow cents={owed} currency={currency} />
              </>
            )}
          </button>
        </footer>
      )}

      <AnimatePresence>
        {sheet === 'people' && (
          <Sheet key="people" title="Add people" onClose={() => setSheet(null)}>
            <ul className="sheet-list">
              {[...others, ...CONTACTS.map((id) => SIMS[id]).filter((s) => !ids.includes(s.id))].map((m) => {
                const inSplit = ids.includes(m.id)
                return (
                  <li key={m.id}>
                    <Avatar member={m} size={40} />
                    <span className="person-main">
                      <strong>{m.name}</strong>
                      <small>{m.handle ?? 'Joined with the code'}</small>
                    </span>
                    <button
                      className={`btn small${inSplit ? ' danger' : ' quiet'}`}
                      onClick={() =>
                        dispatch(inSplit ? { type: 'leave', id: m.id } : { type: 'join', member: m })
                      }
                    >
                      {inSplit ? 'Remove' : 'Add'}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Sheet>
        )}

        {sheet === 'review' && (
          <Sheet key="review" title="Request money" onClose={() => setSheet(null)}>
            <ul className="sheet-list">
              {others
                .filter((m) => (totals[m.id] ?? 0) > 0)
                .map((m) => (
                  <li key={m.id}>
                    <Avatar member={m} size={40} />
                    <span className="person-main">
                      <strong>{m.name}</strong>
                      <small>
                        {byItem
                          ? `${receipt.items.filter((i) => (claims[i.id]?.[m.id] ?? 0) > 0).length} items, ${percent(totals[m.id], total)}% of bill`
                          : `${percent(totals[m.id], total)}% of bill`}
                      </small>
                    </span>
                    <span className="amount-pill">{money(totals[m.id], currency)}</span>
                  </li>
                ))}
            </ul>
            <p className="sheet-note">
              Your own share is {money(totals[me] ?? 0, currency)}. Each request lists what that person had.
            </p>
            <button
              className="btn wide"
              onClick={() => {
                setSheet(null)
                dispatch({ type: 'request', amounts: totals })
              }}
            >
              Send {others.filter((m) => (totals[m.id] ?? 0) > 0).length} requests
            </button>
          </Sheet>
        )}

        {sheet === 'invite' && (
          <Sheet key="invite" title="Invite to split" onClose={() => setSheet(null)}>
            <div className="card invite-qr">
              <div className="qr-box">
                <QRCodeSVG value={joinUrl} size={172} level="M" fgColor="#1F1F1F" bgColor="transparent" />
              </div>
              <p>Friends scan this with their camera, then tap what they had.</p>
            </div>
            <div className="card cell invite-link">
              <span className="cell-icon">
                <Icon name="link" />
              </span>
              <span className="cell-main">
                <strong>Link to join</strong>
                <small>
                  Code {code.slice(0, 3)} {code.slice(3)}
                </small>
              </span>
              <button className="btn small quiet" onClick={copyLink}>
                Copy
              </button>
            </div>
            <div className="card cell invite-in" aria-live="polite">
              {others.length > 0 && (
                <span className="invite-faces">
                  <AnimatePresence initial={false}>
                    {others.map((m) => (
                      <motion.span
                        key={m.id}
                        layout
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', damping: 16, stiffness: 380 }}
                      >
                        <Avatar member={m} size={32} />
                      </motion.span>
                    ))}
                  </AnimatePresence>
                </span>
              )}
              <span className="cell-main">
                <strong>
                  {others.length === 0
                    ? 'Nobody else yet'
                    : `${others.length} ${others.length === 1 ? 'person' : 'people'} in with you`}
                </strong>
                <small>
                  {newest
                    ? `${newest.name} just scanned it`
                    : others.length === 0
                      ? 'People appear here as they scan'
                      : 'Your contacts get the link in the app'}
                </small>
              </span>
            </div>
            <button className="btn wide" onClick={shareLink}>
              <Icon name="share" size={18} />
              Share link
            </button>
          </Sheet>
        )}

        {sheet === 'menu' && (
          <Sheet key="menu" title="Demo options" onClose={() => setSheet(null)}>
            <div className="menu">
              <button
                onClick={() => {
                  setSheet(null)
                  if (sims.length) {
                    setScripted(false)
                    sims.forEach((s) => dispatch({ type: 'leave', id: s.id }))
                  } else {
                    setScripted(true)
                    Object.values(SIMS)
                      .filter((s) => s.id !== 'aoife')
                      .forEach((member) => dispatch({ type: 'join', member }))
                  }
                }}
              >
                <i className="cell-icon">
                  <Icon name="users" />
                </i>
                <span>
                  <strong>{sims.length ? 'Play with real people only' : 'Bring in the demo friends'}</strong>
                  <small>
                    {sims.length
                      ? `Removes ${listNames(sims.map((s) => s.name))}, who are scripted.`
                      : 'Four scripted friends who claim and pay on their own.'}
                  </small>
                </span>
              </button>
              <button
                onClick={() => {
                  setSheet(null)
                  onRestart()
                }}
              >
                <i className="cell-icon">
                  <Icon name="refresh" />
                </i>
                <span>
                  <strong>Start again</strong>
                  <small>Clears the receipt and everyone’s picks.</small>
                </span>
              </button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  )
}
