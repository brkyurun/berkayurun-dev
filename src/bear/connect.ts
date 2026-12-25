// Joins the page's words to the bear: pointing at a project shows it on his laptop.

import type { Act } from './motion'
import { onTime, switchTime } from '../theme'
import type { BearScene } from './scene'

/** Moving between two projects briefly points at neither. He waits this long before going back to typing. */
const PATIENCE = 220
const order: readonly Act[] = ['typing', 'guitar', 'phone', 'wave', 'lift']
/** He says hello shortly after somebody arrives, and again when they come back after a while. */
const HELLO = 1000
/** Long enough to turn, wave a few times and lower his paw again. */
const HELLO_LASTS = 3700
const A_WHILE = 5 * 60_000
/** When nobody has touched the page for this long, he sneaks in a set of curls. */
const ALONE = 5000
/** How long a set lasts, including checking that nobody's watching. Then it's back to work. */
const SET = 17000

interface Controls {
  projects: Iterable<HTMLElement>
  /** Laid over the bear, the lamp and the cat. */
  next: HTMLElement
  lamp: HTMLElement
  cat: HTMLElement
}

export function connect(bear: BearScene, { projects, next, lamp, cat }: Controls): void {
  let waiting = 0
  let doing: Act = 'typing'
  /** Whether he's lifting because he thinks he's alone, and not because somebody asked. */
  let sneaking = false
  let alone = 0
  const act = (what: Act) => {
    clearTimeout(waiting)
    sneaking = false
    doing = what
    bear.act(what)
  }
  const rest = () => {
    clearTimeout(waiting)
    waiting = window.setTimeout(() => act('typing'), PATIENCE)
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const waitToBeAlone = () => {
    clearTimeout(alone)
    alone = window.setTimeout(() => {
      // Only if he'd otherwise be typing. Anything somebody asked him to do, he keeps doing.
      if (doing !== 'typing' || calm.matches || document.hidden) return
      act('lift')
      sneaking = true
      alone = window.setTimeout(() => {
        if (sneaking) act('typing')
        waitToBeAlone()
      }, SET)
    }, ALONE)
  }
  const noticed = () => {
    // Caught! Back to typing, as if nothing happened.
    if (sneaking) act('typing')
    waitToBeAlone()
  }
  for (const sign of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart']) {
    window.addEventListener(sign, noticed, { passive: true })
  }
  document.addEventListener('visibilitychange', noticed)

  const greet = () => {
    if (doing !== 'typing' || calm.matches) return
    act('greet')
    waiting = window.setTimeout(() => {
      act('typing')
      // Only now does he start hoping to be left alone.
      waitToBeAlone()
    }, HELLO_LASTS)
  }
  setTimeout(greet, HELLO)
  let leftAt = 0
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leftAt = Date.now()
    else if (Date.now() - leftAt > A_WHILE) setTimeout(greet, HELLO)
  })
  waitToBeAlone()

  for (const project of projects) {
    const what = project.dataset.act as Act
    // Only a mouse or pen can point without pressing. A finger uses the bear himself.
    project.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') act(what)
    })
    project.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') rest()
    })
    project.addEventListener('focusin', () => act(what))
    project.addEventListener('focusout', rest)
  }

  // After a click or tap, keep no outline on what was pressed. Keyboards still get theirs.
  for (const button of [next, lamp, cat]) {
    button.addEventListener('click', (event) => {
      if (event.detail > 0) button.blur()
    })
  }

  bear.cover('bear', next)
  next.addEventListener('click', () => act(order[(Math.max(0, order.indexOf(doing)) + 1) % order.length]!))

  bear.cover('cat', cat)
  cat.addEventListener('click', () => bear.disturbCat())

  bear.cover('lamp', lamp)
  lamp.addEventListener('click', switchTime)
  onTime((time) => bear.change({ time }))
}
