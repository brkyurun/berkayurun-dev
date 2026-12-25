// "Try things": a menu that plays whatever the room can do. It only says what was pressed and shows how things are.
// What happens then is decided in `connect.ts`.

import type { Find } from '../found'
import type { Act } from './motion'
import type { Guest, Season } from './outside'

export type Light = 'sunrise' | 'day' | 'sunset' | 'night'
export type Wish =
  | { act: Act }
  | { marmot: 'disturb' | 'exit' }
  | { season: Season }
  | { light: Light }
  | { guest: Guest }
  | 'now'

/** How things are, for the buttons to show. */
export interface Situation {
  act: Act
  /** What pressing Marmot does right now, in words. */
  marmot: string
  /** Marmot is walking about, and can't be spoken to. */
  walking: boolean
  /** The bear has no heart for anything. */
  drama: boolean
  /** Marmot is asleep in his spot, which is where he leaves from. */
  home: boolean
  season: Season
  light: Light
  /** Whether the window shows something other than right now. */
  changed: boolean
  guests: ReadonlySet<Guest>
  has(find: Find): boolean
}

interface Item {
  name: string
  wish: Wish
  /** What it is until it has been seen. The hint is for people who can't see the "???". */
  secret?: { find: Find; hint: string }
  /** Whether it's going on now. Things that end by themselves have none. */
  on?: (now: Situation) => boolean
  off?: (now: Situation) => boolean
  words?: (now: Situation) => string
}

const act = (name: string, what: Act, secret?: Item['secret']): Item => ({
  name,
  wish: { act: what },
  secret,
  on: (now) => now.act === what && !now.drama,
  off: (now) => now.drama,
})
const season = (name: string, what: Season): Item => ({ name, wish: { season: what }, on: (now) => now.season === what })
const light = (name: string, what: Light): Item => ({ name, wish: { light: what }, on: (now) => now.light === what })

/** Every inner list is a row of its own. */
const groups: readonly { name: string; rows: readonly (readonly Item[])[] }[] = [
  {
    name: 'The bear',
    rows: [
      [
        act('Guitar', 'guitar'),
        act('Phone', 'phone'),
        act('Wave', 'wave'),
        act('Curls', 'lift', { find: 'curls', hint: 'something the bear only does when he’s alone' }),
      ],
    ],
  },
  {
    name: 'Marmot',
    rows: [
      [
        { name: 'Disturb Marmot', wish: { marmot: 'disturb' }, words: (now) => now.marmot, off: (now) => now.walking },
        {
          name: 'Marmot walks out',
          wish: { marmot: 'exit' },
          secret: { find: 'exit', hint: 'something Marmot does when he’s had enough' },
          off: (now) => !now.home,
        },
      ],
    ],
  },
  {
    name: 'The window',
    rows: [
      [season('Winter', 'winter'), season('Spring', 'spring'), season('Summer', 'summer'), season('Autumn', 'autumn')],
      [light('Sunrise', 'sunrise'), light('Day', 'day'), light('Sunset', 'sunset'), light('Night', 'night')],
      [
        { name: 'Bird', wish: { guest: 'bird' } },
        { name: 'Shooting star', wish: { guest: 'star' }, secret: { find: 'star', hint: 'something quick in the night sky' } },
        { name: 'UFO', wish: { guest: 'ufo' }, secret: { find: 'ufo', hint: 'something odd in the night sky' } },
        { name: 'Back to now', wish: 'now', off: (now) => !now.changed },
      ],
    ],
  },
]

export interface Menu {
  /** Brings the buttons up to date. */
  show(now: Situation): void
  /** Lets the link appear. */
  reveal(): void
}

export function createMenu(link: HTMLElement, panel: HTMLElement, wish: (wish: Wish) => void, toggled: (open: boolean) => void): Menu {
  const buttons: { button: HTMLButtonElement; item: Item }[] = []
  const add = <Tag extends keyof HTMLElementTagNameMap>(parent: Element, tag: Tag, className = '', text = '') => {
    const element = document.createElement(tag)
    if (className) element.className = className
    element.textContent = text
    parent.append(element)
    return element
  }
  const inside = add(panel, 'div', 'inside')
  for (const { name, rows } of groups) {
    const group = add(inside, 'section')
    group.setAttribute('aria-label', name)
    add(group, 'h2', '', name)
    for (const items of rows) {
      const row = add(group, 'div', 'row')
      for (const item of items) {
        const button = add(row, 'button', 'chip', item.name)
        button.type = 'button'
        button.addEventListener('click', (event) => {
          // Off instead of disabled, or a keyboard would lose its place when a button switches itself off.
          if (button.getAttribute('aria-disabled') === 'true') return
          wish(item.wish)
          if (event.detail > 0) button.blur()
        })
        buttons.push({ button, item })
      }
    }
  }
  const close = add(inside, 'button', 'link', 'Close')
  close.type = 'button'

  const toggle = (open: boolean) => {
    panel.hidden = !open
    link.setAttribute('aria-expanded', String(open))
    toggled(open)
  }
  const shut = () => {
    toggle(false)
    link.focus({ preventScroll: true })
  }
  link.addEventListener('click', () => toggle(Boolean(panel.hidden)))
  close.addEventListener('click', shut)
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) shut()
  })

  return {
    show(now) {
      for (const { button, item } of buttons) {
        const { name, secret, on, off, words } = item
        const hidden = secret !== undefined && !now.has(secret.find)
        const text = hidden ? '???' : (words?.(now) ?? name)
        if (button.textContent !== text) button.textContent = text
        if (hidden) button.setAttribute('aria-label', `??? ${secret.hint}`)
        else button.removeAttribute('aria-label')
        if (on) button.setAttribute('aria-pressed', String(on(now)))
        button.setAttribute('aria-disabled', String(off?.(now) ?? false))
        button.classList.toggle('here', typeof item.wish === 'object' && 'guest' in item.wish && now.guests.has(item.wish.guest))
      }
    },
    reveal() {
      link.classList.add('ready')
    },
  }
}
