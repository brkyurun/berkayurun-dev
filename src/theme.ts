// Day or night. The site follows the visitor's device until they choose, and remembers what they chose.

export type Time = 'day' | 'night'

/** Also read by the small script at the top of the page, which must use the same name. */
const KEY = 'time'
const dark = matchMedia('(prefers-color-scheme: dark)')

function remembered(): Time | null {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'day' || saved === 'night' ? saved : null
  } catch {
    // Storage can be switched off. The choice then lasts until the page closes.
    return null
  }
}

let chosen = remembered()

/** Day or night, as it is right now: the visitor's choice, or else their device's. */
export const now = (): Time => chosen ?? (dark.matches ? 'night' : 'day')

const listeners = new Set<(time: Time) => void>()

function apply(): void {
  document.documentElement.style.colorScheme = chosen ? { day: 'light', night: 'dark' }[chosen] : ''
  for (const listener of listeners) listener(now())
}

dark.addEventListener('change', apply)

/** Calls back straight away, and again whenever it changes. */
export function onTime(listener: (time: Time) => void): void {
  listeners.add(listener)
  listener(now())
}

export const switchTime = (): void => setTime(now() === 'day' ? 'night' : 'day')

export function setTime(next: Time): void {
  if (next === now()) return
  // Choosing what the device already says means following the device again.
  chosen = next === (dark.matches ? 'night' : 'day') ? null : next
  try {
    if (chosen) localStorage.setItem(KEY, chosen)
    else localStorage.removeItem(KEY)
  } catch {
    // See above.
  }
  apply()
}
