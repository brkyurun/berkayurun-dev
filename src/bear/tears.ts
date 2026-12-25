// How he cries while he waits for Marmot: his eyes fill up, a tear runs down each cheek, and he wipes them away.
// Plain functions of how long he has been sitting there, without three.js.

/** Left and right are as we see him. */
export interface Tears {
  /** How full each eye is, 0 to 1. */
  full: readonly [left: number, right: number]
  /** How far each tear has run down, 0 to 1. */
  run: readonly [left: number, right: number]
}

export interface Wipe {
  /** 0 is on the desk, 1 is at his face. */
  amount: number
  /** How much his head keeps out of the way, 0 to 1. It starts just before his paw moves, and ends just after. */
  room: number
  /** How far he has turned his face into his paw, 0 to 1. He turns further for the other eye, so his arm needn't stretch. */
  turn: number
  /** Where on his face, from its middle, in the head's own size. */
  across: number
  up: number
}

/** Roughly how often it all happens, in seconds. It starts up to half a second later each time, so it's never exact. */
const AGAIN = 11
/** Moments within that. */
const FILLS = 3
const RUNS = 5.2
const REACHES = 6.8
const LEFT = 7.5
const ACROSS = 8.4
const RIGHT = 8.9
const DONE = 9.6
const RESTS = 10.3

const EYE = 0.3

function smooth(from: number, to: number, x: number): number {
  const p = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return p * p * (3 - 2 * p)
}

function moment(sat: number): number {
  const slot = Math.floor(sat / AGAIN)
  const luck = Math.sin(slot * 127.1 + 4.7) * 43758.5453
  return sat - slot * AGAIN - (luck - Math.floor(luck)) * 0.5
}

export function tearsAt(sat: number): Tears {
  const t = moment(sat)
  const full = smooth(FILLS, RUNS, t)
  // One eye can't hold it as long as the other. The paw takes everything with it, one eye at a time.
  const left = t < LEFT + 0.15 ? 1 : 0
  const right = t < RIGHT + 0.1 ? 1 : 0
  return {
    full: [full * left, full * right],
    run: [smooth(RUNS + 0.5, RUNS + 1.9, t) * left, smooth(RUNS, RUNS + 1.5, t) * right],
  }
}

export function wipeAt(sat: number): Wipe {
  const t = moment(sat)
  const amount = smooth(REACHES, LEFT, t) * (1 - smooth(DONE, RESTS, t))
  const over = smooth(ACROSS, RIGHT, t)
  // A few small rubs at each eye.
  const rub = Math.sin(t * 13) * 0.035 * smooth(LEFT - 0.1, LEFT + 0.1, t) * (1 - smooth(DONE - 0.1, DONE + 0.1, t))
  const room = smooth(REACHES - 0.6, REACHES, t) * (1 - smooth(RESTS, RESTS + 0.4, t))
  return { amount, room, turn: (0.55 + over * 0.45) * room, across: -EYE + over * EYE * 2, up: 0.6 + rub }
}

/** Two short breaths in through the nose, just before he reaches for his eyes. 0 to 1. */
export function sniff(sat: number): number {
  const t = moment(sat)
  const breath = (start: number) => {
    const p = (t - start) / 0.28
    return p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0
  }
  return breath(6.0) + breath(6.38)
}
