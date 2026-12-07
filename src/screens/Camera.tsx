import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import photo from '../assets/receipt.webp'
import { Icon } from '../components/ui'
import { SAMPLE_LINES, SAMPLE_RECEIPT } from '../lib/data'
import type { Receipt } from '../lib/types'

type Phase = 'aim' | 'scanning' | 'done'

const N = SAMPLE_LINES.length

/** How much of the screen the camera takes: the bottom of it, never the whole thing. */
export function trayHeight(screen: Element | null) {
  if (!screen) return 0
  return Math.min(screen.clientWidth * (760 / 768), screen.clientHeight * 0.56)
}

/** Where each printed line sits in the 768 by 1024 photo: its vertical centre. */
const LINE_Y = [40, 59, 79, 100, 122, 144, 165, 188, 211, 236, 259, 282, 306, 331, 356, 381, 408, 435]

/** A box over one printed line, in percentages of the photo. The paper leans, so the columns drift. */
function lineBox(i: number): CSSProperties {
  const t = i / (N - 1)
  const height = 19 + t * 8
  const left = 207 - t * 16
  const right = 580 + t * 26
  return {
    top: `${((LINE_Y[i] - height / 2) / 1024) * 100}%`,
    height: `${(height / 1024) * 100}%`,
    left: `${(left / 768) * 100}%`,
    width: `${((right - left) / 768) * 100}%`,
  }
}

/** Subtotal, service, tax and total, read as one block after the lines. */
const TOTALS_BOX: CSSProperties = { top: '51%', height: '18.5%', left: '18%', width: '63%' }

/**
 * The camera, as a tray over the bottom of the split screen. The receipt is a
 * real photo and its lines were read ahead of time, so the scan plays back
 * what a reader would return: each printed line lights up on the photo while
 * `onProgress` lets the screen above list it as an item.
 */
export function Camera({
  onClose,
  onShoot,
  onProgress,
  onUse,
}: {
  onClose: () => void
  onShoot: () => void
  onProgress: (lines: number) => void
  onUse: (receipt: Receipt) => void
}) {
  const [phase, setPhase] = useState<Phase>('aim')
  const [locked, setLocked] = useState(false)
  // Lines read so far. One past the last line means the totals are being read.
  const [read, setRead] = useState(0)
  const [flash, setFlash] = useState(0)
  const use = useRef(onUse)
  use.current = onUse

  // The viewfinder takes a beat to find the edges of the receipt.
  useEffect(() => {
    const t = setTimeout(() => setLocked(true), 900)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (phase === 'aim') return
    if (phase === 'done') {
      const t = setTimeout(() => use.current(SAMPLE_RECEIPT), 700)
      return () => clearTimeout(t)
    }
    if (read > N) {
      const t = setTimeout(() => setPhase('done'), 300)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setRead((r) => r + 1), read === 0 ? 520 : read === N ? 420 : 140)
    return () => clearTimeout(t)
  }, [phase, read])

  useEffect(() => {
    onProgress(Math.min(read, N))
  }, [read, onProgress])

  const shoot = () => {
    setFlash((f) => f + 1)
    setRead(0)
    setPhase('scanning')
    onShoot()
  }

  const status =
    phase === 'aim'
      ? locked
        ? 'Receipt found'
        : 'Looking for a receipt'
      : phase === 'done'
        ? `${N} items found`
        : read >= N
          ? 'Reading tax, tip and total'
          : `Reading line ${read + 1} of ${N}`

  return (
    <motion.div
      className={`camera-tray ${phase}`}
      role="dialog"
      aria-label="Scan receipt"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 34, stiffness: 320 }}
    >
      <div className="frame">
        <img src={photo} alt="A restaurant receipt on a dark table" draggable={false} />
        {phase !== 'aim' && (
          <div className="reading" aria-hidden="true">
            {SAMPLE_LINES.map((line, i) => (
              <i key={line.item.id} className={i < read ? 'hit' : ''} style={lineBox(i)} />
            ))}
            <i className={`totals${read > N ? ' hit' : ''}`} style={TOTALS_BOX} />
            {phase === 'scanning' && read < N && (
              <b className="beam" style={{ top: `${(LINE_Y[read] / 1024) * 100}%` }} />
            )}
          </div>
        )}
      </div>

      <div className={`finder${locked ? ' locked' : ''}${phase !== 'aim' ? ' gone' : ''}`} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>

      <AnimatePresence>
        {flash > 0 && (
          <motion.div
            key={flash}
            className="shutter-flash"
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
          />
        )}
      </AnimatePresence>

      <div className="tray-top">
        <button className="icon-btn glass-btn" onClick={onClose} aria-label="Close camera">
          <Icon name="close" />
        </button>
        <span className={`camera-status${(phase === 'aim' && locked) || phase === 'done' ? ' ok' : ''}`} aria-live="polite">
          {phase === 'done' && (
            <span className="tick">
              <Icon name="check" size={12} />
            </span>
          )}
          {status}
        </span>
        <span className="icon-btn glass-btn" aria-hidden="true">
          <Icon name="bolt" size={18} />
        </span>
      </div>

      <AnimatePresence>
        {phase === 'aim' && (
          <motion.div
            key="controls"
            className="tray-controls"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button className="shutter" onClick={shoot} aria-label="Take photo" />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
