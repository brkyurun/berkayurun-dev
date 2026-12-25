// What's going on outside his window: the season, the time of day, and the rare things worth seeing.
// Plain functions of the date and the time, without three.js, so they can be tested.

export type Season = 'winter' | 'spring' | 'summer' | 'autumn'

export interface Outside {
  season: Season
  /** How golden the light is, 0 to 1, by the visitor's own clock. Only seen by day. */
  golden: number
  /** Whether that's a sunrise. Otherwise it's a sunset. */
  morning: boolean
}

/** It's his window, so the seasons are the ones where he lives, in Istanbul. */
export function seasonOf(date: Date): Season {
  const month = date.getMonth()
  if (month === 11 || month < 2) return 'winter'
  if (month < 5) return 'spring'
  if (month < 8) return 'summer'
  return 'autumn'
}

const DAY = 24 * 60 * 60 * 1000

/** Roughly when the sun rises and sets in Istanbul, in hours. Within about a quarter of an hour, which is plenty. */
export function sunTimes(date: Date): { rise: number; set: number } {
  const start = new Date(date.getFullYear(), 0, 1)
  const day = (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - start.getTime()) / DAY
  // 1 on the shortest day, -1 on the longest.
  const winter = Math.cos(((day + 10) / 365.25) * Math.PI * 2)
  return { rise: 7 + winter * 1.45, set: 19.15 - winter * 1.52 }
}

/** Hours the light takes to turn golden, or to stop being so. */
const TURN = 1.4

export function outsideAt(date: Date, season = seasonOf(date)): Outside {
  const hour = date.getHours() + date.getMinutes() / 60
  const { rise, set } = sunTimes(date)
  const ease = (p: number) => {
    const q = Math.min(1, Math.max(0, p))
    return q * q * (3 - 2 * q)
  }
  // Anyone who keeps the page light after sunset gets an evening that doesn't end, until the sun comes up again.
  const evening = ease((hour - (set - TURN)) / TURN)
  const morning = ease((rise + TURN - hour) / TURN)
  return { season, golden: Math.max(evening, morning), morning: morning > evening && hour > 4 }
}

/** A steady "random" number from 0 to 1 for a whole number and a purpose. */
function chance(n: number, purpose: number): number {
  const x = Math.sin(n * 91.7 + purpose * 269.5) * 43758.5453
  return x - Math.floor(x)
}

/** Something that may happen once in every slot. Gives how far along it is, 0 to 1, or null when it isn't happening. */
function nowAndThen(
  time: number,
  { slot, length, likely, purpose }: { slot: number; length: number; likely: number; purpose: number },
): { progress: number } | null {
  const which = Math.floor(time / slot)
  if (chance(which, purpose) > likely) return null
  const start = (0.2 + chance(which, purpose + 1) * 0.6) * (slot - length)
  const progress = (time - which * slot - start) / length
  return progress >= 0 && progress <= 1 ? { progress } : null
}

/** What may turn up outside. */
export type Guest = 'bird' | 'star' | 'ufo'

const moments = {
  /** Lands on the sill, looks around, and leaves. */
  bird: { slot: 48, length: 13, likely: 0.75, purpose: 4 },
  star: { slot: 21, length: 0.8, likely: 0.6, purpose: 1 },
  /** Most people will never see it. They won't believe the ones who did. */
  ufo: { slot: 80, length: 7, likely: 0.12, purpose: 7 },
} as const satisfies Record<Guest, object>

const progress = (time: number, guest: Guest) => nowAndThen(time, moments[guest])?.progress ?? null
export const bird = (time: number) => progress(time, 'bird')
export const shootingStar = (time: number) => progress(time, 'star')
export const ufo = (time: number) => progress(time, 'ufo')

/** The bird keeps the day's hours. The other two need it to be properly dark. `night` runs from 0 to 1. */
export const mayCome = (guest: Guest, night: number) => (guest === 'bird' ? night < 0.1 : night > 0.9)

/** Somebody asked for one of them. It waits for the right light before it comes. */
export interface Asked {
  guest: Guest
  /** Seconds since it came. */
  since: number
}

/** `still` is for people who have animations turned off: it stays in one place, and long enough to be seen. */
export const stays = (guest: Guest, still: boolean) => (still ? Math.max(4, moments[guest].length) : moments[guest].length)

/** Moves a request along. Gives nothing once it has left. */
export function attend(asked: Asked, seconds: number, night: number, still: boolean): Asked | null {
  if (!mayCome(asked.guest, night)) return asked
  const since = asked.since + seconds
  return since > stays(asked.guest, still) ? null : { ...asked, since }
}

export type Guests = Readonly<Record<Guest, number | null>>

/** Who's outside, and how far along each of them is, 0 to 1: whoever comes by chance, and whoever was asked for. */
export function guestsAt(time: number, night: number, asked: Asked | null, still: boolean): Guests {
  const one = (guest: Guest) => {
    if (!mayCome(guest, night)) return null
    if (asked?.guest !== guest) return still ? null : progress(time, guest)
    return still ? 0.5 : Math.min(1, asked.since / moments[guest].length)
  }
  return { bird: one('bird'), star: one('star'), ufo: one('ufo') }
}
