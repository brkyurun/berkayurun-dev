// Marmot's patience: what he does each time he's disturbed, how he leaves, and how he comes back.
// Plain rules and poses without three.js, so they can be tested.

import type { Act } from './motion'
import { CAMERA_SIDE, CAT_WALK } from './places'

/**
 * He sleeps until he's had enough and leaves. Then somebody says sorry and he comes back to sulk,
 * or nobody does and he strolls back by himself.
 */
export type Doing = 'sleeping' | 'leaving' | 'away' | 'sorry' | 'sulking' | 'forgiving' | 'strolling'

export interface Marmot {
  doing: Doing
  /** Seconds he's been doing it. */
  time: number
  /** How often he's been disturbed lately, 0 to 3. The next time after that, he leaves. */
  temper: number
  /** Seconds since he was last disturbed. */
  since: number
  /** 0 to 1. Goes up while the bear says hello, a little late, because that wakes him too. */
  hello: number
}

/** How far he walks from his spot until only his head shows, and until all of him is out of sight. */
export interface Way {
  peek: number
  gone: number
}

export interface CatPose {
  hidden: boolean
  /** How far along his way out he is. */
  far: number
  /** Which way his body points, in radians. */
  yaw: number
  /** How far his head is turned from how he sleeps, in radians. Straight ahead is a quarter turn back. */
  face: number
  /** 0 is lying down, 1 is standing. */
  up: number
  /** The big stretch after getting up, 0 to 1. */
  stretch: number
  /** How many steps he has taken, and how long and how high they are, 0 to 1. */
  steps: number
  stride: number
  lift: number
  /** Each eye, 0 (shut) to 1 (wide open). */
  eyes: readonly [left: number, right: number]
  /** Whether his open eyes are angry ones. */
  cross: boolean
  /** -1 (breathed out) to 1 (breathed in). */
  breath: number
  /** How far the tip of his tail is lifted, and all of his tail, 0 to 1. */
  tip: number
  tail: number
  /** How far one ear is folded over, and how far both are flattened, 0 to 1. */
  ear: number
  ears: number
}

export const asleep: Marmot = { doing: 'sleeping', time: 0, temper: 0, since: 1000, hello: 0 }

/** Units a second. A cat who's leaving on principle doesn't hurry. */
const SPEED = 0.8
/** How long he looks at whoever disturbed him: the first, second and third time. */
const GLARE = [0, 2.4, 3.4, 3.8]
/** Left alone this long, he forgets about it. */
const FORGET = 20
/** Any quicker, and it was a double click. */
const TWICE = 0.3
/** How long he stays away if nobody says sorry, and how long he sulks if somebody does. */
const AWAY = 120
const SULK = 25

/** Which way he points while he sleeps, walks out, walks back, peeks in and sulks. */
const ASLEEP = 0.3
const OUT = Math.PI - CAT_WALK
const BACK = -CAT_WALK
const PEEKING = 0.6
const SULKING = ASLEEP - Math.PI
const AHEAD = -Math.PI / 2

/** How far from his spot he stares and sulks. Any closer to it, and a table leg hides his face. */
const ASIDE = 0.45

/** When he sets off, after getting up, stretching, turning round and staring for too long. */
export const SETS_OFF = 6.2
/** When he has thought about it, and comes in after all. */
export const COMES_IN = 2.9

function smooth(from: number, to: number, x: number): number {
  const p = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return p * p * (3 - 2 * p)
}
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount

/** How far he gets in this many seconds. He takes a moment to reach his full, unimpressed speed. */
const walked = (seconds: number) => SPEED * (seconds <= 0 ? 0 : seconds < 0.4 ? seconds ** 2 / 0.8 : seconds - 0.2)
const walking = (distance: number) => distance / SPEED + 0.2
/** The same, but he also slows down at the end, because he's going to stay. */
function cameHome(seconds: number, distance: number): number {
  const left = comingHome(distance) - seconds
  return left <= 0 ? distance : left < 0.4 ? distance - (SPEED * left ** 2) / 0.8 : walked(seconds)
}
const comingHome = (distance: number) => distance / SPEED + 0.4

/** How long each thing takes. */
export function lasts(doing: Doing, way: Way): number {
  switch (doing) {
    case 'sleeping':
      return Infinity
    case 'leaving':
      return SETS_OFF + walking(way.gone + ASIDE)
    case 'away':
      return AWAY
    case 'sorry':
      return COMES_IN + comingHome(way.peek + ASIDE) + 2.1
    case 'sulking':
      return SULK
    case 'forgiving':
      return 3
    case 'strolling':
      return comingHome(way.gone) + 1.4
  }
}

const next: Record<Doing, Doing> = {
  sleeping: 'sleeping',
  leaving: 'away',
  away: 'strolling',
  strolling: 'sleeping',
  sorry: 'sulking',
  sulking: 'forgiving',
  forgiving: 'sleeping',
}

/** Whether he's on his way somewhere, and won't be spoken to. */
export const busy = ({ doing }: Marmot) =>
  doing === 'leaving' || doing === 'sorry' || doing === 'strolling' || doing === 'forgiving'

const start = (cat: Marmot, doing: Doing): Marmot => ({ ...cat, doing, time: 0, temper: 0 })

/** Nobody hurries Marmot. Whenever he's on his way somewhere, his time runs a little slower. */
const UNHURRIED = 0.92

/** `waving` is whether the bear is saying hello to somebody. */
export function pass(cat: Marmot, seconds: number, way: Way, waving: boolean): Marmot {
  const now = {
    ...cat,
    time: cat.time + seconds * (busy(cat) ? UNHURRIED : 1),
    since: cat.since + seconds,
    hello: waving ? Math.min(1, cat.hello + seconds / 1.2) : Math.max(0, cat.hello - seconds / 1.6),
  }
  if (now.time >= lasts(now.doing, way)) return start(now, next[now.doing])
  if (now.doing === 'sleeping' && now.since > FORGET) now.temper = 0
  return now
}

/** Skips to the end of any walk under way, for when nobody can see it. By then the bear knows he's gone, too. */
export const arrive = (cat: Marmot): Marmot =>
  busy(cat) ? { ...start(cat, next[cat.doing]), time: cat.doing === 'leaving' ? SINKS_IN : 0 } : cat

/** Somebody presses him, or the spot where he used to be. */
export function disturb(cat: Marmot): Marmot {
  if (busy(cat) || cat.since < TWICE) return cat
  const now = { ...cat, since: 0 }
  if (cat.doing === 'away') return start(now, 'sorry')
  if (cat.doing === 'sulking') return now
  return cat.temper < 3 ? { ...now, temper: cat.temper + 1 } : start(now, 'leaving')
}

/** He goes without being disturbed first. Only from his spot, where he starts from. */
export const sendOff = (cat: Marmot): Marmot => (cat.doing === 'sleeping' ? start({ ...cat, since: 0 }, 'leaving') : cat)

/** A quick rise and fall that starts at a moment and lasts this long. */
function flick(time: number, start: number, length: number): number {
  const p = (time - start) / length
  return p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0
}

/** His tail goes up slowly and comes down hard, this many times. */
function slap(time: number, times: number): number {
  const beat = 0.8
  if (time < 0 || time > beat * times) return 0
  const p = (time % beat) / beat
  return p < 0.6 ? smooth(0, 0.6, p) : 1 - smooth(0.6, 0.76, p)
}

/** Slow breaths, and every now and then a twitch from a dream. */
export function dreaming(time: number): Pick<CatPose, 'breath' | 'tip' | 'ear'> {
  const dream = time % 11
  return {
    breath: Math.sin((time * Math.PI * 2) / 5.2),
    tip: Math.max(flick(dream, 3, 0.7), flick(dream, 3.8, 0.5) * 0.6),
    ear: Math.max(flick(dream, 8, 0.18), flick(dream, 8.25, 0.18)),
  }
}

const lying: CatPose = {
  hidden: false,
  far: 0,
  yaw: ASLEEP,
  face: 0,
  up: 0,
  stretch: 0,
  steps: 0,
  stride: 0,
  lift: 0,
  eyes: [0, 0],
  cross: false,
  breath: 0,
  tip: 0,
  tail: 0,
  ear: 0,
  ears: 0,
}

/** What he looks like. `clock` is the time in the room, which his breathing follows. */
export function marmotAt(cat: Marmot, clock: number, way: Way): CatPose {
  const { doing, time: t, since, temper } = cat
  const { breath, tip, ear } = dreaming(clock)
  const base = { ...lying, breath }
  switch (doing) {
    case 'sleeping': {
      const end = GLARE[temper]!
      if (since >= end) return { ...base, tip, ear, eyes: [0, cat.hello > 0.5 ? 1 : 0] }
      if (temper === 1) return { ...base, tip, eyes: [0, 1] }
      return {
        ...base,
        eyes: [0.75, 0.75],
        cross: true,
        ears: temper === 3 ? smooth(0, 0.15, since) * (1 - smooth(end - 0.25, end, since)) : 0,
        tail: temper === 3 ? slap(since - 0.2, 4) : 0,
        tip: temper === 2 ? Math.max(flick(since, 0.5, 0.5), flick(since, 1.6, 0.5)) : 0,
      }
    }
    case 'leaving': {
      const turn = smooth(2.9, 4.3, t)
      const stretch = smooth(1, 1.6, t) * (1 - smooth(2.3, 2.8, t))
      const gone = walked(t - SETS_OFF)
      const stare = mix(-1.2 * smooth(0.3, 1, t), CAMERA_SIDE - OUT, smooth(2.9, 4.1, t))
      return {
        ...base,
        far: gone - turn * ASIDE,
        yaw: mix(ASLEEP, OUT, turn),
        face: mix(stare, AHEAD, smooth(5.8, 6.4, t)),
        up: smooth(0.25, 1, t),
        stretch,
        steps: turn * 3 + gone,
        stride: smooth(SETS_OFF, SETS_OFF + 0.3, t),
        lift: Math.max(Math.sin(turn * Math.PI), smooth(SETS_OFF, SETS_OFF + 0.3, t)),
        eyes: stretch > 0.4 ? [0, 0] : [0.75, 0.75],
        cross: true,
        ears: smooth(4, 4.4, t),
        // One slow swish while he stares.
        tip: flick(t, 4.9, 0.7),
      }
    }
    case 'away':
      return { ...base, hidden: true, far: way.gone }
    case 'sorry': {
      const arrives = COMES_IN + comingHome(way.peek + ASIDE)
      const enter = smooth(COMES_IN - 0.2, COMES_IN + 0.3, t)
      const round = smooth(arrives, arrives + 1.2, t)
      const down = smooth(arrives + 1.2, arrives + 2, t)
      const home = cameHome(t - COMES_IN, way.peek + ASIDE)
      const creep = smooth(0, 0.9, t)
      return {
        ...base,
        far: t < COMES_IN ? mix(way.gone, way.peek, creep) : way.peek - home,
        yaw: mix(mix(PEEKING, BACK, enter), SULKING, round),
        face: mix(mix(CAMERA_SIDE - PEEKING, AHEAD, enter), 0, down),
        up: 1 - down,
        steps: creep + home + round * 3,
        stride: Math.max(Math.sin(creep * Math.PI) * 0.6, enter * (1 - smooth(arrives - 0.4, arrives, t))),
        lift: Math.max(Math.sin(creep * Math.PI) * 0.6, enter * (1 - smooth(arrives + 0.8, arrives + 1.2, t))),
        // He narrows his eyes, thinks about it, and blinks slowly. From a cat, that's a yes.
        eyes: down > 0.5 || (t > 2 && t < 2.35) ? [0, 0] : t < 2 ? [0.6, 0.6] : [1, 1],
        cross: t < 2,
        ear: flick(t, 1.5, 0.2),
      }
    }
    case 'sulking':
      return {
        ...base,
        far: -ASIDE,
        yaw: SULKING,
        // He heard that. He isn't going to turn around for it.
        ear: Math.max(ear, flick(since, 0.05, 0.2), flick(since, 0.35, 0.2)),
        tail: slap(since - 0.3, 2),
        tip,
      }
    case 'forgiving': {
      const round = smooth(0.7, 2.1, t)
      const up = smooth(0, 0.7, t) * (1 - smooth(2.1, 2.9, t))
      return {
        ...base,
        far: mix(-ASIDE, 0, round),
        yaw: mix(SULKING, ASLEEP, round),
        face: AHEAD * up,
        up,
        steps: round * 3,
        lift: Math.sin(round * Math.PI),
        eyes: t < 0.3 || t > 2.5 ? [0, 0] : [0.75, 0.75],
      }
    }
    case 'strolling': {
      const arrives = comingHome(way.gone)
      const home = cameHome(t, way.gone)
      const down = smooth(arrives + 0.5, arrives + 1.3, t)
      return {
        ...base,
        far: way.gone - home,
        yaw: mix(BACK, ASLEEP, smooth(arrives, arrives + 0.5, t)),
        face: AHEAD * (1 - down),
        up: 1 - down,
        steps: home,
        stride: 1 - smooth(arrives - 0.4, arrives, t),
        lift: 1 - smooth(arrives + 0.1, arrives + 0.5, t),
        eyes: down > 0.5 ? [0, 0] : [0.75, 0.75],
      }
    }
  }
}

/** What the bear makes of it. */
export interface Notice {
  /** How much he stops working, 0 to 1. */
  stop: number
  /** Where he looks: to our right, and down. */
  turn: number
  nod: number
}

const nothing: Notice = { stop: 0, turn: 0, nod: 0 }
const atMarmot: Notice = { stop: 1, turn: 0.75, nod: 0.12 }
const atTheDoor: Notice = { stop: 1, turn: 0.92, nod: 0.06 }
const atUs: Notice = { stop: 1, turn: 0.27, nod: 0.05 }

/** Where the bear wants to look because of Marmot, and whether his smile is upside down. */
export function noticed({ doing, time: t }: Marmot): { look: Notice; sad: boolean } {
  switch (doing) {
    case 'leaving':
      return { look: t < 1.2 ? nothing : t < SETS_OFF + 0.8 ? atMarmot : atTheDoor, sad: false }
    case 'away':
      // He watches the empty spot by the door, turns to us, and it sinks in.
      return { look: t < 0.5 ? atTheDoor : t < 3.6 ? atUs : nothing, sad: t > 1 }
    case 'sorry':
      return {
        look: t < 0.5 ? nothing : t < COMES_IN + 1 ? atTheDoor : t < COMES_IN + 2.2 ? atMarmot : nothing,
        sad: t < COMES_IN,
      }
    case 'strolling':
      return { look: t < 0.8 ? nothing : t < 2.6 ? atTheDoor : nothing, sad: t < 1.3 }
    default:
      return { look: nothing, sad: false }
  }
}

/** Seconds after Marmot has gone when the bear gives up on work. */
const SINKS_IN = 2.8

/**
 * What the bear does because of Marmot, whatever else anybody asks of him: watch him go, and then sit there
 * until he's back. Nothing when he's free to do as he likes. `moping` is whether he already sits there.
 */
export function bearMust({ doing, time: t }: Marmot, moping: boolean): Act | undefined {
  const waiting = moping ? 'mope' : 'typing'
  switch (doing) {
    case 'leaving':
      return 'typing'
    case 'away':
      return t < SINKS_IN ? 'typing' : 'mope'
    case 'sorry':
      // He doesn't dare to move until Marmot is really coming in.
      return t < COMES_IN + 1.2 ? waiting : undefined
    case 'strolling':
      return t < 2.2 ? waiting : undefined
    default:
      return undefined
  }
}

export interface Gaze {
  /** What he's turning towards, which eases in, so his head never starts with a jerk. */
  heading: Notice
  now: Notice
}
export const elsewhere: Gaze = { heading: nothing, now: nothing }

export function follow(gaze: Gaze, wish: Notice, seconds: number): Gaze {
  const amount = 1 - Math.exp(-seconds * 7.5)
  const towards = (from: Notice, to: Notice): Notice => ({
    stop: mix(from.stop, to.stop, amount),
    turn: mix(from.turn, to.turn, amount),
    nod: mix(from.nod, to.nod, amount),
  })
  const heading = towards(gaze.heading, wish)
  return { heading, now: towards(gaze.now, heading) }
}
