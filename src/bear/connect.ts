// Joins the page's words to the bear: pointing at a project shows it on his laptop.

import { busy, type Marmot } from './marmot'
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
/** How long the label above Marmot shows by itself, for people who can't point at him. */
const TELL = 4500

/** What the label above Marmot says, which is also what pressing him does. */
function label({ doing, temper }: Marmot): string {
  if (doing === 'away') return 'Say sorry to Marmot'
  if (doing === 'sulking') return 'Give him a minute'
  return ['Disturb Marmot', 'Disturb Marmot again', 'Are you sure?', 'Last warning'][temper]!
}

/** What just happened, for people who can't see it. */
function happened({ doing, temper }: Marmot): string {
  switch (doing) {
    // With animations off he's gone right away, so both say it.
    case 'leaving':
    case 'away':
      return 'Marmot gets up, stretches, stares at you and walks out. The bear shuts his laptop, folds his paws and hangs his head.'
    case 'sorry':
      return 'Marmot looks in, thinks about it, and comes back. The bear smiles again and opens his laptop.'
    case 'sulking':
      return 'Marmot is lying down with his back to you.'
    case 'strolling':
      return 'Marmot is back, as if nothing happened. The bear smiles again and opens his laptop.'
    case 'sleeping':
      return ['', 'Marmot opens one eye.', 'Marmot gives you an angry look.', 'Marmot slaps the floor with his tail.'][temper]!
    default:
      return ''
  }
}

interface Controls {
  projects: Iterable<HTMLElement>
  /** Laid over the bear, the lamp and the cat. */
  next: HTMLElement
  lamp: HTMLElement
  cat: HTMLElement
  /** Read out by screen readers whenever it changes. */
  news: HTMLElement
}

export function connect(bear: BearScene, { projects, next, lamp, cat, news }: Controls): void {
  let waiting = 0
  let doing: Act = 'typing'
  /** Whether he's lifting because he thinks he's alone, and not because somebody asked. */
  let sneaking = false
  let alone = 0
  /** From when Marmot gets up until he's back. The bear has no heart for anything else. */
  let drama = false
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
      if (doing !== 'typing' || drama || calm.matches || document.hidden) return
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

  let telling = 0
  const tell = () => {
    clearTimeout(telling)
    cat.dataset.tell = ''
    telling = window.setTimeout(() => delete cat.dataset.tell, TELL)
  }

  const greet = () => {
    if (calm.matches) return tell()
    if (doing !== 'typing' || drama) return
    act('greet')
    waiting = window.setTimeout(() => {
      act('typing')
      // Marmot has opened an eye by now, so this is a good moment to say who he is.
      tell()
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
  const ask = next.getAttribute('aria-label')!
  next.addEventListener('click', () => {
    if (!drama) act(order[(Math.max(0, order.indexOf(doing)) + 1) % order.length]!)
  })

  bear.cover('cat', cat)
  const words = cat.querySelector('.label')!
  const fingers = matchMedia('(hover: none)')
  bear.onMarmot((marmot) => {
    const walking = busy(marmot)
    drama = walking || marmot.doing === 'away'
    cat.classList.toggle('busy', walking)
    cat.classList.toggle('empty', marmot.doing === 'away')
    next.classList.toggle('busy', drama)
    next.setAttribute('aria-label', drama ? 'The bear is waiting for Marmot' : ask)
    // While he's walking the label is hidden, and keeps its words until it's gone.
    if (!walking) {
      words.textContent = label(marmot)
      // "Are you sure?" says little without seeing whom it's about.
      cat.setAttribute('aria-label', marmot.temper > 1 ? `${label(marmot)} Disturb Marmot` : label(marmot))
    }
    news.textContent = happened(marmot)
    if (!sneaking) waitToBeAlone()
  })
  cat.addEventListener('click', () => {
    // The bear stops whatever else he's doing, so he can see it coming.
    if (doing !== 'typing') act('typing')
    bear.disturbCat()
    if (fingers.matches) tell()
  })

  bear.cover('lamp', lamp)
  lamp.addEventListener('click', switchTime)
  onTime((time) => bear.change({ time }))
}
