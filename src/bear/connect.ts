// Joins the page's words to the bear: pointing at a project shows it on his laptop.

import { busy, type Marmot } from './marmot'
import type { Act } from './motion'
import type { Calm } from '../calm'
import type { Found } from '../found'
import { now, onTime, setTime, switchTime } from '../theme'
import { createMenu, type Light, type Wish } from './menu'
import { outsideAt, seasonOf, sunTimes, type Guest } from './outside'
import type { BearScene } from './scene'

/** Moving between two projects briefly points at neither. He waits this long before going back to typing. */
const PATIENCE = 220
const order: readonly Act[] = ['typing', 'guitar', 'phone', 'wave', 'lift']
/** He says hello shortly after somebody arrives, and again when they come back after a while. */
const HELLO = 1000
/** Long enough to turn, wave a few times and lower his paw again. */
const HELLO_LASTS = 4150
const A_WHILE = 5 * 60_000
/** When nobody has touched the page for this long, he sneaks in a set of curls. */
const ALONE = 5000
/** How long a set lasts, including checking that nobody's watching. Then it's back to work. */
const SET = 17000
/** How long the label above Marmot shows by itself, for people who can't point at him. */
const TELL = 4500
/** When "Try things" shows up for somebody who hasn't discovered anything yet. */
const PATIENT = 30_000
/** By then he has looked around and is really lifting. */
const LIFTING = 3900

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
  /** "Try things", and what it opens. */
  link: HTMLElement
  menu: HTMLElement
  found: Found
  /** "Hold still". */
  still: HTMLElement
  calm: Calm
}

export function connect(bear: BearScene, { projects, next, lamp, cat, news, link, menu, found, still, calm }: Controls): void {
  let waiting = 0
  let doing: Act = 'typing'
  /** Whether he's lifting because he thinks he's alone, and not because somebody asked. */
  let sneaking = false
  let alone = 0
  /** From when Marmot gets up until he's back. The bear has no heart for anything else. */
  let drama = false
  let lifting = 0
  /** Set once the menu exists. */
  let refresh = () => {}
  const act = (what: Act) => {
    clearTimeout(waiting)
    sneaking = false
    doing = what
    bear.act(what)
    clearTimeout(lifting)
    if (what === 'lift') lifting = window.setTimeout(() => found.add('curls'), LIFTING)
    refresh()
  }
  const rest = () => {
    clearTimeout(waiting)
    waiting = window.setTimeout(() => act('typing'), PATIENCE)
  }

  const waitToBeAlone = () => {
    clearTimeout(alone)
    alone = window.setTimeout(() => {
      // Only if he'd otherwise be typing. Anything somebody asked him to do, he keeps doing.
      if (doing !== 'typing' || drama || calm.on || document.hidden) return
      act('lift')
      sneaking = true
      refresh()
      alone = window.setTimeout(() => {
        if (sneaking) act('typing')
        waitToBeAlone()
      }, SET)
    }, ALONE)
  }
  const noticed = () => {
    // Caught! Back to typing, as if nothing happened.
    if (sneaking) {
      if (found.has('curls')) found.unlock()
      act('typing')
    }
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
    if (calm.on) return tell()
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

  // They only make sense now that he's here.
  for (const button of [next, lamp, cat]) button.hidden = false

  still.addEventListener('click', calm.toggle)
  calm.listen(() => {
    if (calm.on && (sneaking || doing === 'greet')) act('typing')
    bear.change({ still: calm.on })
    document.documentElement.toggleAttribute('data-still', calm.on)
    still.hidden = calm.byDevice
    still.textContent = calm.on ? 'Move again' : 'Hold still'
    waitToBeAlone()
  })

  bear.cover('bear', next)
  const ask = next.getAttribute('aria-label')!
  next.addEventListener('click', () => {
    found.unlock()
    if (!drama) act(order[(Math.max(0, order.indexOf(doing)) + 1) % order.length]!)
  })

  bear.cover('cat', cat)
  const words = cat.querySelector('.label')!
  const fingers = matchMedia('(hover: none)')
  let marmot: Marmot | undefined
  bear.onMarmot((latest) => {
    marmot = latest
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
    if (marmot.doing === 'away') found.add('exit')
    if (!sneaking) waitToBeAlone()
    refresh()
  })
  const disturb = () => {
    found.unlock()
    // The bear stops whatever else he's doing, so he can see it coming.
    if (doing !== 'typing') act('typing')
    bear.disturbCat()
  }
  cat.addEventListener('click', () => {
    disturb()
    if (fingers.matches) tell()
  })

  bear.cover('lamp', lamp)
  lamp.addEventListener('click', () => {
    found.unlock()
    switchTime()
  })

  const guests = new Set<Guest>()
  bear.onGuest((guest, here) => {
    if (here) guests.add(guest)
    else guests.delete(guest)
    if (here && !document.hidden) {
      if (guest !== 'bird') found.add(guest)
      found.unlock()
    }
    refresh()
  })

  /** The light outside, in one word. */
  const light = (): Light => {
    if (now() === 'night') return 'night'
    const { hour } = bear.settings
    const date = new Date()
    if (hour >= 0) date.setHours(0, hour * 60)
    const { golden, morning } = outsideAt(date)
    return golden < 0.5 ? 'day' : morning ? 'sunrise' : 'sunset'
  }

  const grant = (wish: Wish) => {
    if (wish === 'now') bear.change({ season: 'auto', hour: -1 })
    else if ('act' in wish) act(doing === wish.act && !sneaking ? 'typing' : wish.act)
    else if ('season' in wish) bear.change({ season: wish.season })
    else if ('light' in wish) {
      const { rise, set } = sunTimes(new Date())
      bear.change({ hour: { sunrise: rise, day: 12, sunset: set, night: -1 }[wish.light] })
      setTime(wish.light === 'night' ? 'night' : 'day')
    } else if ('guest' in wish) {
      setTime(wish.guest === 'bird' ? 'day' : 'night')
      bear.invite(wish.guest)
    } else if (wish.marmot === 'disturb') disturb()
    else {
      if (doing !== 'typing') act('typing')
      bear.sendCatOff()
    }
    refresh()
  }

  const upright = matchMedia('(max-width: 43.99rem)')
  const stage = cat.parentElement!
  /** The page grows along with the menu, except on a phone, where the menu lies on top. */
  const makeRoom = () => {
    menu.closest('main')!.style.setProperty('--menu', upright.matches ? '0px' : `${menu.offsetHeight}px`)
  }
  // Also when somebody turns their phone while it's open.
  new ResizeObserver(makeRoom).observe(menu)
  const things = createMenu(link, menu, grant, (open) => {
    makeRoom()
    if (!open) return
    const behavior = calm.on ? 'auto' : 'smooth'
    // On a phone it's a sheet at the bottom, so the room moves to right above it.
    if (upright.matches) {
      const above = window.innerHeight - menu.offsetHeight
      window.scrollBy({ top: stage.getBoundingClientRect().bottom - above, behavior })
    } else menu.scrollIntoView({ block: 'nearest', behavior })
  })
  refresh = () => {
    if (!marmot) return
    things.show({
      act: sneaking ? 'typing' : doing,
      marmot: label(marmot),
      walking: busy(marmot),
      drama,
      home: marmot.doing === 'sleeping',
      season: bear.settings.season === 'auto' ? seasonOf(new Date()) : bear.settings.season,
      light: light(),
      changed: bear.settings.season !== 'auto' || bear.settings.hour >= 0,
      guests,
      has: found.has,
    })
  }
  onTime((time) => {
    bear.change({ time })
    refresh()
  })
  found.listen(() => {
    if (found.open) things.reveal()
    refresh()
  })
  // Only time spent looking at the page counts.
  let looked = 0
  const patience = window.setInterval(() => {
    if (!document.hidden) looked += 1000
    if (looked >= PATIENT) found.unlock()
    if (found.open) clearInterval(patience)
  }, 1000)
}
