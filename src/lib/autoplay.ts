import { SAMPLE_LINES } from './data'

/**
 * Auto demo: plays the whole flow by itself, for a screen recording or for
 * someone who just wants to watch. It drives the real screens: each step
 * finds the actual control, moves a visible touch onto it and clicks it.
 */

const stopped = () => new DOMException('The demo was stopped', 'AbortError')

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(stopped())
    const done = () => {
      signal.removeEventListener('abort', abort)
      resolve()
    }
    const abort = () => {
      clearTimeout(timer)
      reject(stopped())
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}

type Find = () => HTMLElement | null | undefined

/** What the person who paid had themselves, from the baked receipt. */
const MINE = SAMPLE_LINES.filter((line) => line.item.hint?.host).map((line) => line.item.id)

export async function playDemo(screen: HTMLElement, signal: AbortSignal) {
  const finger = document.createElement('i')
  finger.className = 'demo-finger'
  finger.style.translate = `${screen.clientWidth / 2}px ${screen.clientHeight * 0.7}px`
  screen.append(finger)

  const one = (selector: string): Find => () => screen.querySelector<HTMLElement>(selector)
  const withText = (selector: string, text: string): Find => () =>
    [...screen.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.trim().startsWith(text))

  async function until<T>(find: () => T | null | undefined | false, timeout = 12_000) {
    const start = performance.now()
    for (;;) {
      const found = find()
      if (found) return found
      if (performance.now() - start > timeout) throw new Error('The demo lost its place')
      await sleep(120, signal)
    }
  }

  /** Move the touch onto a control, press it, then rest for `pause`. */
  async function tap(find: Find, pause = 800) {
    let el = await until(find)
    // Scroll it into the middle of its own list. Not scrollIntoView, which
    // would also drag the screens that are mid-transition.
    const scroller = el.closest<HTMLElement>('.scroll')
    if (scroller) {
      const s = scroller.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      if (r.top < s.top + 8 || r.bottom > s.bottom - 24) {
        scroller.scrollBy({ top: r.top + r.height / 2 - (s.top + s.height * 0.45), behavior: 'smooth' })
        await sleep(450, signal)
      }
    }
    el = await until(find)
    const s = screen.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    finger.style.translate = `${r.left + r.width / 2 - s.left}px ${r.top + r.height / 2 - s.top}px`
    finger.classList.add('show')
    await sleep(540, signal)
    finger.classList.add('down')
    await sleep(140, signal)
    ;(find() ?? el).click()
    finger.classList.remove('down')
    await sleep(pause, signal)
  }

  try {
    await sleep(1100, signal)

    // Open the payment, then split it.
    await tap(one('.home .feed button.cell'), 1000)
    await tap(one('.tx .action.primary'), 1000)

    // Nobody is in the split yet: add two contacts.
    await tap(one('.split .faces button.face'), 700)
    for (const name of ['Daniel', 'Hannah']) {
      await tap(
        () => withText('.sheet .sheet-list li strong', name)()?.closest('li')?.querySelector<HTMLElement>('.btn.quiet'),
        450,
      )
    }
    await tap(one('.sheet .sheet-head .icon-btn'), 800)

    // Take a photo of the receipt.
    await tap(one('.split .actions .action'), 500)
    await until(one('.camera-tray .finder.locked'))
    await sleep(700, signal)
    await tap(one('.camera-tray .shutter'), 0)
    await until(() => !screen.querySelector('.camera-tray') && screen.querySelector('.split .summary'), 20_000)
    await sleep(1500, signal)

    // Invite: the code stays up while two more people scan it and come in.
    await tap(one('.split .nav-pill'), 600)
    await until(() => screen.querySelectorAll('.invite-faces > span').length >= 4)
    await sleep(1500, signal)
    await tap(one('.sheet .sheet-head .icon-btn'), 700)

    // Pick your own while the others pick theirs.
    for (const id of MINE) await tap(one(`.split .items [data-item="${id}"]`), 220)
    await until(() => !screen.querySelector('.live-line .pulse'), 40_000)
    await sleep(500, signal)
    if (screen.querySelector('.cta-note .link-btn')) await tap(one('.cta-note .link-btn'), 700)

    // Change the tip and put it back.
    await tap(withText('.tip-seg button', '15%'), 1200)
    await tap(withText('.tip-seg button', '20%'), 1000)

    // Request the money. Some of it is back before the next screen settles.
    await tap(one('.split .cta > .btn.wide:not(:disabled)'), 1100)
    await tap(one('.sheet > .btn.wide'), 0)
    finger.classList.remove('show')
    await until(withText('.sent-hero h1', 'All paid back'), 40_000)
    await sleep(1300, signal)
    await tap(withText('.sent .cta .btn', 'Done'), 1300)
    await tap(one('.tx .nav-btn'), 600)
    finger.classList.remove('show')
    await sleep(3200, signal)
  } finally {
    finger.remove()
  }
}
