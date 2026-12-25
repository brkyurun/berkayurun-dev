// Every movement as a plain function of time. No three.js here, so it can be tested.
// Nothing is remembered between frames: the same moment always gives the same pose.

import { DESK, onGuitar, PHONE, SCOOT, type Point } from './places'
import type { BearSettings } from './settings'

/** What he can be doing. */
export type Act = 'typing' | 'guitar' | 'phone' | 'wave' | 'lift' | 'greet'
/** How far his paws are into each thing, 0 to 1. Whatever is missing from 1 is spent with his arms out of the way. */
export type Acts = Readonly<Record<Act, number>>

export const only = (act: Act): Acts => ({ typing: 0, guitar: 0, phone: 0, wave: 0, lift: 0, greet: 0, [act]: 1 })

export interface Pose {
  /** Where the middle of each paw is. Left and right are as we see him. */
  leftPaw: Point
  rightPaw: Point
  /** Where each elbow goes when that arm is bent, and how much it is, 0 to 1. */
  leftElbow: { at: Point; amount: number }
  rightElbow: { at: Point; amount: number }
  /** Swing of each lower leg in radians. Positive is towards us. */
  leftFoot: number
  rightFoot: number
  /** 1 is open, 0 is shut. */
  eyes: number
  /** Sideways tilt of the head in radians. */
  headTilt: number
  /** Forward nod of the head in radians. */
  headNod: number
  /** Turn of the head to one side in radians. Positive is to our right. */
  headTurn: number
  /** How far his chair is pushed back, 0 to 1. */
  back: number
  /** -1 (breathed out) to 1 (breathed in). */
  breath: number
}

type MotionSettings = Pick<BearSettings, 'typingSpeed' | 'footSwing' | 'footSpeed' | 'still'>

/** Typing happens in slots of this many seconds, with one burst in each. */
const TYPING_SLOT = 5.2
const BLINK_SLOT = 4.3
const BLINK_LENGTH = 0.17
const KEYS_PER_SECOND = 6.5
const FOOT_PERIOD = 3.4

/** The furthest a foot can swing from its resting angle when `footSwing` is 1. */
export const FOOT_REACH = 0.42
/** Legs hang very slightly forward. */
export const FOOT_REST = 0.14

/** Where his paws rest on the keys, and how high they lift off them. */
export const KEYS = { x: 0.23, y: DESK + 0.225, z: 0.68 }
const LIFT = 0.1

/** Seconds between strums, and between messages arriving on the phone. */
export const STRUM = 0.62
export const MESSAGE = 1.9
/** Seconds between beats of whatever he's listening to. It's around 125 beats a minute. */
const BEAT = 0.48
/** Seconds for one curl. */
const CURL = 2.2

const STILL = {
  leftFoot: FOOT_REST + 0.26,
  rightFoot: FOOT_REST - 0.14,
  eyes: 1,
  headTilt: 0.06,
  headNod: 0,
  headTurn: 0,
  back: 0,
  breath: 0,
}

/** A steady "random" number from 0 to 1 for a whole number and a purpose. */
function chance(n: number, purpose: number): number {
  const x = Math.sin(n * 127.1 + purpose * 311.7) * 43758.5453
  return x - Math.floor(x)
}

function smooth(from: number, to: number, x: number): number {
  const p = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return p * p * (3 - 2 * p)
}

/** When the burst in a slot starts and ends. There is always a gap before the next one. */
export function burst(slot: number): { start: number; end: number } {
  const start = slot * TYPING_SLOT + 0.2 + chance(slot, 1) * 0.9
  const length = 1.7 + chance(slot, 2) * 1.9
  return { start, end: start + length }
}

/** 0 while pausing, 1 while typing, easing between the two. */
export function typing(time: number): number {
  const { start, end } = burst(Math.floor(time / TYPING_SLOT))
  return smooth(start, start + 0.18, time) * (1 - smooth(end - 0.18, end, time))
}

function paws(time: number, speed: number): [number, number] {
  const active = typing(time)
  if (active === 0) return [0, 0]
  const keys = time * KEYS_PER_SECOND * speed
  const key = Math.floor(keys)
  const progress = keys - key
  // A short hesitation now and then keeps the rhythm from sounding like a machine.
  if (chance(key, 3) < 0.14) return [0, 0]
  const lift = Math.sin(Math.PI * progress) * (0.55 + chance(key, 4) * 0.45) * active
  // Mostly one paw after the other, sometimes the same one twice.
  const left = (key % 2 === 0) !== chance(key, 5) < 0.22
  return left ? [lift, 0] : [0, lift]
}

/** 1 as a message arrives, fading to 0. */
export function buzz(time: number): number {
  const since = time % MESSAGE
  return since < 0.4 ? 1 - since / 0.4 : 0
}

/** Beside the guitar, so his arm goes round it. */
const STRUMMING_ELBOW: Point = [-0.64, 2.12, 0.52]
/** Tucked in at his side and well behind the desk, where a curl should start. Good form matters. */
const LIFTING_ELBOW: Point = [0.8, 2.02, -0.12]
const FOREARM = 0.42

/** How high the dumbbell is, 0 to 1. Up a little faster than down. */
function curl(time: number): number {
  const p = (time / CURL) % 1
  return p < 0.1 ? 1 : p < 0.6 ? 1 - smooth(0.1, 0.6, p) : smooth(0.6, 1, p)
}

/** His head moving to the music: down on the beat, slower on the way back up. Now and then a riff deserves more. */
function groove(time: number): number {
  const down = (0.5 + 0.5 * Math.cos((time * Math.PI * 2) / BEAT)) ** 2
  const riff = time % 23
  const harder = smooth(15, 15.6, riff) * (1 - smooth(18.8, 19.4, riff))
  return down * (0.05 + harder * 0.07) - 0.012 - harder * 0.05
}

/** Which way he looks while checking that nobody's watching: his left, his right, and back to work. */
function glance(look: number): number {
  return (
    smooth(0, 0.12, look) * 0.62 - smooth(0.42, 0.58, look) * 1.36 + smooth(0.88, 1, look) * 0.74
  )
}

/** Which place on the neck he's holding. He slides to a new one every four strums. */
function fret(time: number): number {
  const slot = Math.floor(time / (STRUM * 4))
  const from = chance(slot - 1, 10)
  const to = chance(slot, 10)
  return 0.4 + (from + (to - from) * smooth(0, 0.25, time - slot * STRUM * 4)) * 0.1
}

/** How much further his head turns to face us, in radians. He already half faces us while he works. */
const TO_US = 0.27

/**
 * Turning to say hello: a small move the other way first, then round to us, and a moment of just looking.
 * The same thing backwards brings him back to work.
 */
function turnToUs(greeting: number): number {
  const windUp = Math.sin(smooth(0, 0.3, greeting) * Math.PI) * -0.22
  return windUp + smooth(0.18, 0.72, greeting)
}

/** Where his elbow is when he waves: out to the side, clear of his head even when it's turned. */
const WAVING_ELBOW: Point = [1.02, 2.3, 0.12]

/** What the paws would reach for if he were only doing this one thing. */
function reach(act: Act, time: number, speed: number, alert: number): [Point, Point] {
  const [x, y, z] = PHONE
  switch (act) {
    case 'typing': {
      const [left, right] = paws(time, speed)
      const lift = LIFT * (1 - alert)
      return [
        [-KEYS.x, KEYS.y + left * lift, KEYS.z],
        [KEYS.x, KEYS.y + right * lift, KEYS.z],
      ]
    }
    case 'guitar':
      // One paw strums in front, down across the strings and back. The other holds the neck.
      return [
        onGuitar(0.06, 0.04 + Math.cos((time * Math.PI * 2) / STRUM) * 0.05, 0.21),
        onGuitar(fret(time), -0.07, 0.15),
      ]
    case 'phone':
      return [
        [x, y - 0.2 + buzz(time) * Math.sin(time * 70) * 0.012, z - 0.05],
        [0.27, DESK + 0.16, 0.62],
      ]
    case 'greet':
    case 'wave':
      return [
        // When he only says hello, his other paw stays at work.
        act === 'greet' ? [-KEYS.x, KEYS.y, KEYS.z] : [-0.32, DESK + 0.16, 0.62],
        // From the elbow, like people do: his paw swings from side to side.
        [
          WAVING_ELBOW[0] + Math.sin(0.22 + Math.sin(time * 8.5) * 0.42) * FOREARM,
          WAVING_ELBOW[1] + Math.cos(0.22 + Math.sin(time * 8.5) * 0.42) * FOREARM,
          WAVING_ELBOW[2] + 0.04,
        ],
      ]
    case 'lift': {
      const height = curl(time)
      const angle = -1.05 + height * 2.05
      // The last bit is hard, so his arm shakes.
      const shake = height * Math.sin(time * 46) * 0.005
      const [ex, ey, ez] = LIFTING_ELBOW
      return [
        // One paw stays on the keys. He's working, honestly.
        [-KEYS.x, KEYS.y, KEYS.z],
        [ex + 0.1, ey + Math.sin(angle) * FOREARM + shake, ez + Math.cos(angle) * FOREARM],
      ]
    }
  }
}

/** Paws tucked under his chin while the laptop turns, out of its way. */
const CLEAR: readonly [Point, Point] = [
  [-0.3, 2.24, 0.4],
  [0.3, 2.24, 0.4],
]

/** How far each paw strays from a straight line on its way to something: across, up and forwards. */
const DETOUR = [
  [
    { guitar: -0.45, phone: 0, wave: 0, lift: 0, greet: 0 },
    { guitar: -0.07, phone: -0.04, wave: 0, lift: 0, greet: 0 },
    { guitar: 0.3, phone: 0.1, wave: 0, lift: 0, greet: 0 },
  ],
  [
    { guitar: -0.07, phone: 0, wave: 0.32, lift: 0.2, greet: 0.32 },
    { guitar: -0.07, phone: 0, wave: -0.2, lift: -0.18, greet: -0.2 },
    { guitar: 0.1, phone: 0, wave: -0.18, lift: -0.12, greet: -0.18 },
  ],
] as const

/** Where a paw is, somewhere between out of the way and what he's doing. */
function blend(acts: Acts, paw: 0 | 1, time: number, speed: number, back: number, alert: number): Point {
  let free = 1
  const point: [number, number, number] = [0, 0, 0]
  const add = (target: Point, amount: number) => target.forEach((value, i) => (point[i]! += value * amount))
  for (const act of Object.keys(acts) as Act[]) {
    if (acts[act] === 0) continue
    free -= acts[act]
    add(reach(act, time, speed, alert)[paw], acts[act])
  }
  const [x, y, z] = CLEAR[paw]
  add([x, y, z - back * SCOOT], free)
  // A straight line would go through his own chin, so on the way he goes round it.
  const [across, up, forwards] = DETOUR[paw]
  for (const act of ['guitar', 'phone', 'wave', 'lift', 'greet'] as const) {
    const halfway = Math.sin(acts[act] * Math.PI)
    point[0] += halfway * across[act]
    point[1] += halfway * up[act]
    point[2] += halfway * forwards[act]
  }
  return point
}

function eyes(time: number): number {
  const slot = Math.floor(time / BLINK_SLOT)
  const start = slot * BLINK_SLOT + 0.3 + chance(slot, 6) * (BLINK_SLOT - 1.2)
  const blink = (from: number) => {
    const p = (time - from) / BLINK_LENGTH
    return p > 0 && p < 1 ? Math.sin(Math.PI * p) : 0
  }
  const twice = chance(slot, 7) < 0.2 ? blink(start + BLINK_LENGTH + 0.09) : 0
  return 1 - Math.max(blink(start), twice)
}

function tilt(time: number): number {
  const slot = Math.floor(time / TYPING_SLOT)
  const { start, end } = burst(slot)
  // Each pause gets one tilt. A pause runs from one slot into the next, so it's named
  // after the burst that ends it.
  const pause = time < (start + end) / 2 ? slot : slot + 1
  const previousEnd = burst(pause - 1).end
  const nextStart = burst(pause).start
  const amount = smooth(previousEnd, previousEnd + 0.6, time) * (1 - smooth(nextStart - 0.35, nextStart + 0.15, time))
  const side = chance(pause, 8) < 0.5 ? -1 : 1
  return amount * side * (0.07 + chance(pause, 9) * 0.07)
}

const ease = (p: number) => p * p * (3 - 2 * p)

/** What else his pose depends on, apart from what he's holding. See `Stage`, which has all of these. */
interface Around {
  back: number
  look: number
  alert: number
  greeting: number
}
const atWork: Around = { back: 0, look: 0, alert: 0, greeting: 0 }

export function poseAt(time: number, settings: MotionSettings, held: Acts = only('typing'), around = atWork): Pose {
  const { back, look } = around
  const alert = ease(around.alert)
  const hello = turnToUs(around.greeting)
  const acts: Acts = {
    typing: ease(held.typing),
    guitar: ease(held.guitar),
    phone: ease(held.phone),
    wave: ease(held.wave),
    lift: ease(held.lift),
    greet: ease(held.greet),
  }
  // When he's still, he holds the first moment of whatever he's doing.
  const moment = settings.still ? 0 : time
  // He stops typing both to look around and to say hello.
  const paused = Math.max(alert, Math.min(1, around.greeting * 5))
  const leftPaw = blend(acts, 0, moment, settings.typingSpeed, ease(back), paused)
  const rightPaw = blend(acts, 1, moment, settings.typingSpeed, ease(back), paused)
  // The elbow leads, so his arm is already round the guitar when his paw gets there.
  const leftElbow = { at: STRUMMING_ELBOW, amount: ease(Math.min(1, held.guitar * 1.5)) }
  const waving = Math.max(held.wave, held.greet)
  const rightElbow = {
    at: waving > 0 ? WAVING_ELBOW : LIFTING_ELBOW,
    amount: ease(Math.min(1, Math.max(waving, held.lift) * 1.5)),
  }
  const headTurn = acts.phone * -0.2 + alert * glance(look) + hello * TO_US
  if (settings.still) {
    return { ...STILL, leftPaw, rightPaw, leftElbow, rightElbow, headTurn, back: ease(back), headNod: acts.phone * 0.07 }
  }
  const effort = acts.lift * smooth(0.55, 1, curl(time))
  const swing = (time * settings.footSpeed * Math.PI * 2) / FOOT_PERIOD
  // The right foot trails the left by an amount that slowly wanders.
  const behind = 1.15 + Math.sin(time * 0.13) * 0.45
  const far = FOOT_REACH * settings.footSwing
  return {
    leftPaw,
    rightPaw,
    leftElbow,
    rightElbow,
    leftFoot: FOOT_REST + Math.sin(swing) * far,
    rightFoot: FOOT_REST + Math.sin(swing - behind) * far * 0.92,
    // He squeezes his eyes shut at the top of a curl.
    eyes: eyes(time) * (1 - effort),
    headTilt:
      acts.typing * (1 - paused) * tilt(time) +
      effort * -0.05 +
      acts.guitar * Math.sin((time * Math.PI) / STRUM) * 0.05 +
      (acts.wave + acts.greet) * 0.09 +
      Math.sin(time * 0.7) * 0.012,
    headNod:
      acts.typing * (1 - paused) * groove(time) +
      // He leans back a little to play, which also keeps his chin off the guitar.
      acts.guitar * (Math.cos((time * Math.PI * 2) / STRUM) * 0.02 - 0.05) +
      acts.phone * 0.07 -
      // Chin up, to look at whoever came in.
      hello * 0.07,
    headTurn,
    back: ease(back),
    breath: Math.sin((time * Math.PI * 2) / 4.1),
  }
}
