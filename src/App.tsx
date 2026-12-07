import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ROOM_CODE } from '../shared/room'
import { Phone } from './components/Phone'
import { Avatar, Icon, RevolutMark } from './components/ui'
import { playDemo } from './lib/autoplay'
import { HOST, hostRoom } from './lib/data'
import { money } from './lib/money'
import { newRoomCode, useRoom } from './lib/room'
import { useSimFriends } from './lib/sim'
import type { Member, Receipt } from './lib/types'
import { Camera } from './screens/Camera'
import { Guest } from './screens/Guest'
import { Home } from './screens/Home'
import { Sent } from './screens/Sent'
import { Split } from './screens/Split'
import { Transaction } from './screens/Transaction'

const STEPS = [
  'Open the payment',
  'Add who was there',
  'Take a photo of the receipt',
  'Show the code, friends pick theirs',
  'Request the money',
]

function stored(
  key: string,
  make: () => string,
  valid: (v: string) => boolean = () => true,
  store: Storage | undefined = undefined,
) {
  try {
    const box = store ?? localStorage
    const found = box.getItem(key)
    if (found && valid(found)) return found
    const fresh = make()
    box.setItem(key, fresh)
    return fresh
  } catch {
    return make()
  }
}

function Stage({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <main className={`stage${aside ? '' : ' solo'}`}>
      {aside && <aside className="pitch">{aside}</aside>}
      {children}
    </main>
  )
}

type Toast = { id: number; text: string; member?: Member }

function HostApp() {
  // A room lasts as long as the tab: a reload keeps the split going, and a
  // fresh visit starts a new one with nobody in it.
  const [code] = useState(() =>
    stored('split.room', newRoomCode, (v) => ROOM_CODE.test(v), typeof sessionStorage === 'undefined' ? undefined : sessionStorage),
  )
  const [seed] = useState(() => hostRoom())
  const { state, dispatch } = useRoom(code, seed)
  const picking = useSimFriends(state, dispatch)

  const [screen, setScreen] = useState<'home' | 'tx' | 'split'>('home')
  const [camera, setCamera] = useState(false)
  const [linesRead, setLinesRead] = useState(0)
  const [toast, setToast] = useState<Toast | null>(null)

  const notify = useCallback((text: string, member?: Member) => {
    const id = Date.now()
    setToast({ id, text, member })
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 2600)
  }, [])

  // Announce people as they join.
  const known = useRef<string[] | null>(null)
  useEffect(() => {
    const before = known.current
    known.current = state.members.map((m) => m.id)
    if (!before || screen !== 'split') return
    const fresh = state.members.filter((m) => m.id !== HOST && !before.includes(m.id))
    if (fresh.length === 1) notify(`${fresh[0].name} joined`, fresh[0])
  }, [state.members, screen, notify])

  const view = screen !== 'split' ? screen : state.requested ? 'sent' : 'split'
  const depth = { home: 0, tx: 1, split: 2, sent: 3 }[view]
  const lastDepth = useRef(depth)
  const direction = depth >= lastDepth.current ? 1 : -1
  useEffect(() => {
    lastDepth.current = depth
  }, [depth])

  const restart = () => {
    dispatch({ type: 'reset', state: hostRoom() })
    setCamera(false)
    setScreen('home')
  }

  // Auto demo: the app plays itself. "?autoplay" starts it on load, and
  // "?autoplay=loop" keeps it going, for a screen recording.
  const [auto, setAuto] = useState(() => new URLSearchParams(location.search).has('autoplay'))
  const restartRef = useRef(restart)
  restartRef.current = restart
  useEffect(() => {
    if (!auto) return
    const screenEl = document.querySelector<HTMLElement>('.phone-screen')
    if (!screenEl) return
    const stop = new AbortController()
    const loop = new URLSearchParams(location.search).get('autoplay') === 'loop'
    void (async () => {
      try {
        do {
          restartRef.current()
          await playDemo(screenEl, stop.signal)
        } while (loop)
      } catch {
        // Stopped, or a screen it expected never came. Either way, hand back control.
      }
      if (!stop.signal.aborted) setAuto(false)
    })()
    return () => stop.abort()
  }, [auto])

  // The camera opens as a tray over the split screen, on the "By item" tab.
  const openCamera = () => {
    setLinesRead(0)
    dispatch({ type: 'mode', mode: 'items' })
    setScreen('split')
    setCamera(true)
  }

  const applyReceipt = (receipt: Receipt) => {
    dispatch({ type: 'receipt', receipt })
    dispatch({ type: 'mode', mode: 'items' })
    setCamera(false)
    notify(`${receipt.items.length} items, ${money(receipt.totalCents, receipt.currency)} matches your card`)
  }

  const step = state.requested ? 4 : screen !== 'split' ? 0 : state.receipt ? 3 : state.members.length > 1 ? 2 : 1
  const joinUrl = `${location.origin}/?join=${code}`

  return (
    <Stage
      aside={
        <>
          <span className="lockup">
            <RevolutMark size={22} />
            A feature idea for Revolut
          </span>
          <h1>I can’t split by item.</h1>
          <p>
            Revolut’s help centre says you can{' '}
            <a
              href="https://help.revolut.com/help/transfers/internal-transfers/splitting-bill-using-receipts/"
              target="_blank"
              rel="noreferrer"
            >
              split a bill by scanning the receipt
            </a>
            .
          </p>
          <p>I went to do it, and all I could see was:</p>
          <ul className="options">
            <li>Amount</li>
            <li>Percent</li>
            <li>Share</li>
          </ul>
          <p className="pitch-turn">So here’s how I think it should work.</p>
          <ol className="steps">
            {STEPS.map((label, i) => (
              <li key={label} className={i === step ? 'now' : i < step ? 'done' : ''}>
                {label}
              </li>
            ))}
          </ol>
          <div className="pitch-foot">
            <button className="room-chip" onClick={() => setAuto((on) => !on)}>
              <Icon name={auto ? 'close' : 'play'} size={15} />
              {auto ? 'Stop demo' : 'Play demo'}
            </button>
            <button
              className="room-chip"
              onClick={() => {
                setAuto(false)
                restart()
              }}
            >
              <Icon name="refresh" size={15} />
              Start again
            </button>
          </div>
          <p className="fineprint">A concept demo. Not affiliated with Revolut. No money moves.</p>
        </>
      }
    >
      <Phone>
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={view}
            className="view"
            custom={direction}
            variants={{
              enter: (d: number) => ({ x: d > 0 ? '100%' : '-28%', opacity: d > 0 ? 1 : 0.6 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d > 0 ? '-28%' : '100%', opacity: d > 0 ? 0.6 : 1 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', damping: 36, stiffness: 340 }}
            style={{ zIndex: depth }}
          >
            {view === 'home' && <Home state={state} onOpen={() => setScreen('tx')} />}
            {view === 'tx' && (
              <Transaction
                state={state}
                onBack={() => setScreen('home')}
                onSplit={() => setScreen('split')}
                onScan={openCamera}
              />
            )}
            {view === 'split' && (
              <Split
                state={state}
                dispatch={dispatch}
                me={HOST}
                picking={picking}
                joinUrl={joinUrl}
                code={code}
                scanning={camera}
                incoming={linesRead}
                onBack={() => {
                  setCamera(false)
                  setScreen('tx')
                }}
                onScan={openCamera}
                onRestart={restart}
                notify={notify}
              />
            )}
            {view === 'sent' && <Sent state={state} onDone={() => setScreen('tx')} onRestart={restart} />}
          </motion.div>
        </AnimatePresence>

        <AnimatePresence>
          {camera && (
            <Camera
              key="camera"
              onClose={() => setCamera(false)}
              onShoot={() => dispatch({ type: 'receipt', receipt: null })}
              onProgress={setLinesRead}
              onUse={applyReceipt}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              className={`toast${toast.member ? ' with-face' : ''}`}
              role="status"
              initial={{ y: -24, opacity: 0, x: '-50%' }}
              animate={{ y: 0, opacity: 1, x: '-50%' }}
              exit={{ y: -16, opacity: 0, x: '-50%' }}
              transition={{ type: 'spring', damping: 24, stiffness: 340 }}
            >
              {toast.member && <Avatar member={toast.member} size={26} />}
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </Phone>
    </Stage>
  )
}

function GuestApp({ code }: { code: string }) {
  const [me] = useState(() => stored(`split.me.${code}`, () => `g${newRoomCode()}`))
  const { state, dispatch, status } = useRoom(code)
  return (
    <Stage>
      <Phone>
        <Guest state={state} dispatch={dispatch} status={status} me={me} />
      </Phone>
    </Stage>
  )
}

export default function App() {
  const join = new URLSearchParams(location.search).get('join')?.toUpperCase()
  return (
    <MotionConfig reducedMotion="user">
      {join && ROOM_CODE.test(join) ? <GuestApp code={join} /> : <HostApp />}
    </MotionConfig>
  )
}
