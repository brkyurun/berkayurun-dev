// Every movement as a plain function of time. No three.js here, so it can be tested.
// Nothing is remembered between frames: the same moment always gives the same pose.

import { DESK, LAPTOP, onGuitar, PHONE, SCOOT, type Point } from './places'
import type { Notice } from './marmot'
import type { BearSettings } from './settings'
import { sniff, tearsAt, wipeAt, type Tears, type Wipe } from './tears'

/** What he can be doing. */
export type Act = 'typing' | 'guitar' | 'phone' | 'wave' | 'lift' | 'greet' | 'mope'
/** How far his paws are into each thing, 0 to 1. Whatever is missing from 1 is spent with his arms out of the way. */
export type Acts = Readonly<Record<Act, number>>

export const only = (act: Act): Acts => ({ typing: 0, guitar: 0, phone: 0, wave: 0, lift: 0, greet: 0, mope: 0, [act]: 1 })

/** Left and right are as we see him. Everything is across, up and forwards. */
export interface Arm {
  /** Which way his elbow points. Where it ends up depends on that, and on how long his arm is. */
  elbow: Point
  /** How far his shoulder moves along. */
  shoulder: Point
}

export interface Pose {
  /** Where the middle of each paw is. Left and right are as we see him. */
  leftPaw: Point
  rightPaw: Point
  leftArm: Arm
  rightArm: Arm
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
  /** How far he leans forward over the desk, in radians. */
  lean: number
  /** How far his chair is pushed back, 0 to 1. */
  back: number
  /** -1 (breathed out) to 1 (breathed in). */
  breath: number
  tears: Tears
  /** His right paw, on our left, on its way to his eyes. */
  wipe: Wipe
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
const CURL = 2.45

const STILL = {
  leftFoot: FOOT_REST + 0.26,
  rightFoot: FOOT_REST - 0.14,
  eyes: 1,
  headTilt: 0.06,
  headNod: 0,
  headTurn: 0,
  lean: 0,
  back: 0,
  breath: 0,
}

/** A steady "random" number from 0 to 1 for a whole number and a purpose. */
function chance(n: number, purpose: number): number {
  const x = Math.sin(n * 127.1 + purpose * 311.7) * 43758.5453
  return x - Math.floor(x)
}

const ease = (p: number) => p * p * (3 - 2 * p)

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

/**
 * Good form matters: his shoulder goes back, and his elbow stays at his side while only his forearm moves.
 * Shoulder, elbow and paw are all equally far out, so the dumbbell stays level.
 */
const LIFTING_ELBOW: Point = [0.67, 1.79, -0.19]
/** From his elbow to the middle of his paw, in the room. */
const FOREARM = 0.544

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
  return 0.20 + (from + (to - from) * smooth(0, 0.25, time - slot * STRUM * 4)) * 0.1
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

/** How far his head hangs while he misses Marmot, in radians. */
const DOWN = 0.23

/** Where his elbow is when he waves: out to the side, clear of his head even when it's turned. */
const WAVING_ELBOW: Point = [1, 2.35, 0.11]

/** How far he turns his face into his paw, in radians. */
const INTO_PAW = 0.6
/** For people who have animations turned off: wet eyes, and a single tear. */
const ONE_TEAR: Tears = { full: [1, 1], run: [0, 0.8] }
/** His paws together on the shut laptop, in front of him. */
export const TOGETHER: Point = [0, DESK + 0.25, 0.9]

/** How far the lid is down. */
export const lidDown = (lid: number) => ease(lid)

/** From the edge of the lid to the middle of a paw that holds it. */
const PALM = 0.25

/**
 * Where his paws hold the lid: over its top edge, on his side of it. As it comes down they roll over the edge,
 * so they end up lying on it.
 */
function onLid(lid: number, side: -1 | 1): Point {
  const down = lidDown(lid)
  const angle = LAPTOP.open + (-Math.PI / 2 - LAPTOP.open) * down
  const roll = -0.65 + down * 2
  const { y, z } = LAPTOP.hinge
  // Along the lid, and out of the back of it.
  const along = 0.47 - down * 0.16 + Math.cos(roll) * PALM
  const out = Math.sin(roll) * PALM
  return [
    side * 0.24,
    DESK + y + down * 0.05 + Math.cos(angle) * along - Math.sin(angle) * out,
    LAPTOP.z + z + Math.sin(angle) * along + Math.cos(angle) * out,
  ]
}

/** What the paws would reach for if he were only doing this one thing. `into` is how far he is into it, 0 to 1. */
function reach(act: Act, time: number, speed: number, alert: number, into: number): [Point, Point] {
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
        onGuitar(-0.191, 0.02 + Math.cos((time * Math.PI * 2) / STRUM) * 0.04, 0.254),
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
          WAVING_ELBOW[0] + Math.sin(0.22 + Math.sin(time * 7.4) * 0.42) * FOREARM,
          WAVING_ELBOW[1] + Math.cos(0.22 + Math.sin(time * 7.4) * 0.42) * FOREARM,
          WAVING_ELBOW[2] + 0.04,
        ],
      ]
    case 'mope':
      return [
        [TOGETHER[0] - 0.1, TOGETHER[1], TOGETHER[2]],
        [TOGETHER[0] + 0.1, TOGETHER[1], TOGETHER[2]],
      ]
    case 'lift': {
      // He takes hold of it halfway up, wherever the music is, and then finds his rhythm.
      const height = 0.55 + (curl(time) - 0.55) * smooth(0.6, 1, into)
      const angle = -0.2 + height * 1.02
      // The last bit is hard, so his arm shakes.
      const shake = height * Math.sin(time * 46) * 0.005
      const [ex, ey, ez] = LIFTING_ELBOW
      return [
        // One paw stays on the keys. He's working, honestly.
        [-KEYS.x, KEYS.y, KEYS.z],
        [ex, ey + Math.sin(angle) * FOREARM + shake, ez + Math.cos(angle) * FOREARM],
      ]
    }
  }
}

/** Paws up at his sides while the laptop turns, out of its way. */
const CLEAR: readonly [Point, Point] = [
  [-0.62, 2.2, 0.29],
  [0.62, 2.2, 0.29],
]

const still: Point = [0, 0, 0]
const both = (elbow: Point, shoulder = still): [Arm, Arm] => [
  { elbow: [-elbow[0], elbow[1], elbow[2]], shoulder: [-shoulder[0], shoulder[1], shoulder[2]] },
  { elbow, shoulder },
]
const working = both([1, -0.05, 0], [0, 0, -0.2])
const waving: Arm = { elbow: [1, 0.24, 0.05], shoulder: still }
/** How he holds his arms for each thing. */
const ARMS: Readonly<Record<Act | 'clear' | 'lid' | 'wipe', readonly [Arm, Arm]>> = {
  typing: working,
  clear: both([0.3, -0.8, -0.5], [0, 0, -0.35]),
  /** Both paws on the edge of the lid. */
  lid: both([1, 0.15, 0.05], [0, 0.03, 0.17]),
  // The guitar hangs low and is a bit too big for him, as it should be. He drops a shoulder, and his arm goes
  // between its two back wings, so the shape can be seen.
  guitar: [
    { elbow: [-1, -0.08, 1.19], shoulder: [-0.163, -0.150, 0.408] },
    { elbow: [1, -1.01, 1.64], shoulder: still },
  ],
  // One elbow is down, so he holds the phone up.
  phone: [{ elbow: [-0.3, -0.9, -0.2], shoulder: [0, 0, -0.3] }, both([1, -0.1, 0])[1]],
  wave: [working[0], waving],
  greet: [working[0], waving],
  lift: [working[0], { elbow: [0, -1, 0.1], shoulder: [0.188, 0.08, -0.32] }],
  mope: both([1, -0.1, 0.1]),
  // Out over the desk, clear of his chin.
  wipe: both([0.35, -0.42, 1], [0, 0.05, 0.2]),
}

/** How far each paw strays from a straight line on its way to something: across, up and forwards. */
const DETOUR = [
  [
    { guitar: -0.32, phone: 0, wave: 0, lift: 0, greet: 0 },
    { guitar: 0.3, phone: -0.04, wave: 0, lift: 0, greet: 0 },
    { guitar: 0.27, phone: 0.1, wave: 0, lift: 0, greet: 0 },
  ],
  [
    { guitar: 0.04, phone: 0, wave: 0.15, lift: 0.55, greet: 0.3 },
    { guitar: -0.19, phone: 0, wave: -0.1, lift: 0.03, greet: -0.25 },
    { guitar: -0.05, phone: 0, wave: 0.1, lift: -0.26, greet: 0.3 },
  ],
] as const

/** Where a paw is, somewhere between out of the way and what he's doing. */
function blend(acts: Acts, paw: 0 | 1, time: number, speed: number, back: number, alert: number, lid: number, grip: number): Point {
  let free = 1
  const point: [number, number, number] = [0, 0, 0]
  const add = (target: Point, amount: number) => target.forEach((value, i) => (point[i]! += value * amount))
  for (const act of Object.keys(acts) as Act[]) {
    if (acts[act] === 0) continue
    free -= acts[act]
    add(reach(act, time, speed, alert, acts[act])[paw], acts[act])
  }
  const [x, y, z] = CLEAR[paw]
  const held = onLid(lid, paw === 0 ? -1 : 1)
  const holding = ease(grip)
  const midway = Math.sin(holding * Math.PI)
  add([x + (held[0] - x) * holding + (paw === 0 ? -1 : 1) * midway * 0.12, y + (held[1] - y) * holding + midway * -0.17, z - back * SCOOT * (1 - holding) + (held[2] - z) * holding], free)
  // Straight from the keys to the lid, or from the lid to where he folds them.
  if (grip === 1) point[1] += Math.sin(Math.min(1, acts.typing + acts.mope) * Math.PI) * -0.02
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

/** How much earlier than his paw his elbow gets there. More than a little, and it snaps into place. */
const LEAD = 1.35

/** How he holds an arm, somewhere between out of the way and what he's doing. */
function arm(held: Acts, paw: 0 | 1, grip: number, wiping: number): Arm {
  const elbow: [number, number, number] = [0, 0, 0]
  const shoulder: [number, number, number] = [0, 0, 0]
  const add = (one: Arm, amount: number) => {
    for (const i of [0, 1, 2] as const) {
      elbow[i] += one.elbow[i] * amount
      shoulder[i] += one.shoulder[i] * amount
    }
  }
  let rest = 1
  const total = (Object.keys(held) as Act[]).reduce((sum, act) => sum + Math.min(1, held[act] * LEAD), 0)
  // The elbow leads, so his arm is already round the guitar when his paw gets there.
  const early = (amount: number, lead: number) => ease(Math.min(1, amount * lead))
  const wipes = early(wiping, 1.6)
  for (const act of Object.keys(held) as Act[]) {
    if (held[act] === 0) continue
    // On his way from one thing straight to another, both count.
    const amount = early(held[act], LEAD) / Math.max(1, total)
    rest -= amount
    add(ARMS[act][paw], amount * (1 - wipes))
  }
  add(ARMS.wipe[paw], (1 - rest) * wipes)
  add(ARMS.clear[paw], rest * (1 - ease(grip)))
  add(ARMS.lid[paw], rest * ease(grip))
  return { elbow, shoulder }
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

/** What else his pose depends on, apart from what he's holding. See `Stage`, which has all of these. */
interface Around {
  back: number
  lid: number
  grip: number
  sat: number
  look: number
  alert: number
  greeting: number
  /** Marmot is up to something, and this is how much he looks up from his work to watch. */
  notice?: Notice
}
const atWork: Around = { back: 0, lid: 0, grip: 0, sat: 0, look: 0, alert: 0, greeting: 0 }

export function poseAt(time: number, settings: MotionSettings, held: Acts = only('typing'), around = atWork): Pose {
  const { back, lid, grip, sat, look } = around
  const alert = ease(around.alert)
  const hello = turnToUs(around.greeting)
  const acts: Acts = {
    typing: ease(held.typing),
    guitar: ease(held.guitar),
    phone: ease(held.phone),
    wave: ease(held.wave),
    lift: ease(held.lift),
    greet: ease(held.greet),
    mope: ease(held.mope),
  }
  // When he's still, he holds the first moment of whatever he's doing.
  const moment = settings.still ? 0 : time
  // He stops typing to look around, to say hello and to see where Marmot is going.
  // Marmot only gets his attention while he's working. With a guitar in his paws, he plays on.
  const wipe = settings.still ? { ...wipeAt(0), amount: 0, room: 0, turn: 0 } : wipeAt(sat)
  wipe.amount *= acts.mope
  wipe.room *= acts.mope
  wipe.turn *= acts.mope
  const { full, run } = settings.still ? ONE_TEAR : tearsAt(sat)
  const tears: Tears = {
    full: [full[0] * acts.mope, full[1] * acts.mope],
    run: [run[0] * acts.mope, run[1] * acts.mope],
  }
  const empty = Math.max(0, 1 - Object.values(held).reduce((sum, amount) => sum + amount, 0))
  const handling = ease(empty) * ease(grip)
  // His eyes are on the laptop before his paws are.
  const looking = ease(Math.min(1, empty * 2.2)) * ease(grip)
  // With a paw at his eyes he doesn't look round either. He'd poke himself.
  const free =
    Math.max(0, 1 - acts.guitar - acts.phone - acts.wave - acts.lift - acts.greet) *
    (1 - wipe.room) *
    (1 - looking)
  const watching = free * (around.notice?.stop ?? 0)
  // His head sinks a little with the lid, and the rest of the way once his paws are out from under his chin.
  // He looks up again as soon as he hears something.
  const sorrow = smooth(0.45, 1, lid) * 0.12 + smooth(0.55, 1, held.mope) * 0.88
  // And a little to make room for his paw.
  const headDown = sorrow * (1 - watching) * (1 - wipe.room * 0.45)
  const passing = Math.sin(acts.mope * Math.PI)
  const paused = Math.max(alert, Math.min(1, around.greeting * 5), watching)
  const leftPaw = blend(acts, 0, moment, settings.typingSpeed, ease(back), paused, lid, grip)
  const rightPaw = blend(acts, 1, moment, settings.typingSpeed, ease(back), paused, lid, grip)
  const leftArm = arm(held, 0, grip, wipe.amount)
  const rightArm = arm(held, 1, grip, 0)
  // He leans in to take hold of the lid, and sits back as he pulls it down. All the while he looks at what he's doing.
  const lean = handling * ((1 - lidDown(lid)) * 0.14 - Math.sin(lidDown(lid) * Math.PI) * 0.12)
  const headTurn = acts.phone * -0.2 + alert * glance(look) + hello * TO_US + free * (around.notice?.turn ?? 0) - wipe.turn * INTO_PAW - looking * 0.17
  if (settings.still) {
    return { ...STILL, leftPaw, rightPaw, leftArm, rightArm, tears, wipe, lean, headTurn, back: ease(back), headNod: acts.phone * 0.07 + headDown * DOWN }
  }
  const effort = acts.lift * smooth(0.55, 1, curl(time))
  const swing = (time * settings.footSpeed * Math.PI * 2) / FOOT_PERIOD
  // The right foot trails the left by an amount that slowly wanders.
  const behind = 1.15 + Math.sin(time * 0.13) * 0.45
  // Nobody swings their feet when their cat has left.
  const far = FOOT_REACH * settings.footSwing * (1 - sorrow * 0.9)
  return {
    leftPaw,
    rightPaw,
    leftArm,
    rightArm,
    tears,
    wipe,
    leftFoot: FOOT_REST + Math.sin(swing) * far,
    rightFoot: FOOT_REST + Math.sin(swing - behind) * far * 0.92,
    // He squeezes his eyes shut at the top of a curl, and while he wipes them.
    eyes: eyes(time) * (1 - effort) * (1 - smooth(0.85, 1, wipe.amount)),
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
      acts.phone * 0.07 +
      // Chin up while his paws pass under it.
      looking * -0.13 +
      watching * ((around.notice?.nod ?? 0) * (1 - passing) - 0.05 * passing) +
      // Down, with a slow sigh.
      headDown * (DOWN + Math.sin((time * Math.PI * 2) / 5.6) * 0.025 - sniff(sat) * 0.045 * acts.mope) -
      // Chin up, to look at whoever came in.
      hello * 0.07,
    headTurn,
    lean,
    back: ease(back),
    breath: Math.sin((time * Math.PI * 2) / 4.1),
  }
}
