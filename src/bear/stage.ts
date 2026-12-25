// The order in which things happen when he changes from one thing to another:
// put down what he's holding, turn the laptop, then pick up the next thing.
// Plain rules without three.js, so they can be tested.

import type { Act, Acts } from './motion'
import { wipeAt } from './tears'

export interface Stage {
  /** What he's doing, or on his way to. */
  doing: Act
  /**
   * How far his paws are into each thing, 0 to 1. Together never more than 1. Whatever is missing from 1
   * is spent with his arms out of the way.
   */
  held: Acts
  /** The laptop: 0 faces him, 1 faces us. */
  turned: number
  /** His chair: 0 is at the desk, 1 is pushed back to make room for the guitar. */
  back: number
  /** The laptop's lid: 0 is open, 1 is shut. He only shuts it when he has no heart to work. */
  lid: number
  /** Where his paws are when they hold nothing: 0 is up at his sides, 1 is on the edge of the lid. */
  grip: number
  /** Seconds he has been sitting there missing Marmot. */
  sat: number
  /** How far he is through checking that nobody's watching, 0 to 1. He does that before he lifts. */
  look: number
  /** How much he has stopped working to do so, 0 to 1. */
  alert: number
  /** How far he has turned to say hello, 0 to 1. He turns before he waves, and turns back once his paw is down. */
  greeting: number
  /** What the laptop is showing. */
  screen: Act
}

/** Seconds each part takes. Tried both ways: much quicker looks rushed, much slower looks sleepy. */
const PICK_UP = 0.62
/** Some things are further away than others. */
const PUT_DOWN: Acts = { typing: 0.38, phone: 0.38, wave: 0.38, guitar: 0.56, lift: 0.52, greet: 0.52, mope: 0.8 }
/** Going straight from one thing to the next, when nothing on the desk has to move. */
const ACROSS = 0.74
/** Nothing about moping is quick. */
const SLOWLY = 0.8
const TURN = 0.92
const SCOOT_TIME = 0.7
const LID = 1.15
/** Reaching for the lid from his sides, or letting go of it. */
const GRIP = 0.6
/** One good look to each side. */
const LOOK = 2.6
const ALERT = 0.35
const GREETING = 1.07

const none: Acts = { typing: 0, guitar: 0, phone: 0, wave: 0, lift: 0, greet: 0, mope: 0 }

/** Whether the laptop faces him while he does this. */
const facesHim = (act: Act) => act === 'typing' || act === 'lift' || act === 'greet' || act === 'mope'

/** Everything in place, with nothing left to change. */
export function settled(act: Act): Stage {
  const lifting = act === 'lift' ? 1 : 0
  return {
    doing: act,
    held: { ...none, [act]: 1 },
    turned: facesHim(act) ? 0 : 1,
    back: act === 'guitar' ? 1 : 0,
    lid: act === 'mope' ? 1 : 0,
    grip: act === 'mope' ? 1 : 0,
    sat: 0,
    look: lifting,
    alert: lifting,
    greeting: act === 'greet' ? 1 : 0,
    screen: facesHim(act) ? 'typing' : act,
  }
}

export function step(stage: Stage, doing: Act, seconds: number): Stage {
  const held = { ...stage.held }
  let { turned, back, lid, grip, sat, look, alert, greeting, screen } = stage
  const goal = facesHim(doing) ? 0 : 1
  const seat = doing === 'guitar' ? 1 : 0
  const cover = doing === 'mope' ? 1 : 0
  const towards = (from: number, to: number, time: number) =>
    to > from ? Math.min(to, from + seconds / time) : Math.max(to, from - seconds / time)

  // Before he lifts, he keeps his paws on the keys and looks around, as if he were working.
  // Before he waves, he turns to face whoever came in.
  const waiting = (doing === 'lift' && look < 1) || (doing === 'greet' && greeting < 1)
  const next = waiting ? 'typing' : doing
  const busy = (Object.keys(held) as Act[]).find((act) => act !== next && held[act] > 0)

  // Only once his paws are together, or he'd reach for his eyes while getting up.
  if (held.mope === 1) sat += seconds
  // While his paws are busy nobody can tell, so he goes straight from the keys to the lid, and back.
  if (held.typing === 1 || held.mope === 1) grip = doing === 'mope' && turned === 0 && back === 0 ? 1 : held.mope === 1 ? 1 : 0
  // Nothing hurries him while he's wiping his eyes.
  const wiping = held.mope === 1 && wipeAt(sat).amount > 0

  if (wiping && next !== 'mope') {
    // He finishes that first.
  } else if (busy && busy !== 'mope' && next !== 'mope' && facesHim(busy) && facesHim(next) && turned === 0 && back === 0 && lid === 0) {
    held[busy] = Math.max(0, held[busy] - seconds / ACROSS)
    held[next] = Math.min(1, held[next] + seconds / ACROSS)
  } else if (busy) {
    held[busy] = Math.max(0, held[busy] - seconds / PUT_DOWN[busy])
  } else if (turned !== goal || back !== seat || lid !== cover) {
    // He may have been interrupted, so his paws are empty before the laptop or his chair moves.
    if (held[next] > 0) held[next] = Math.max(0, held[next] - seconds / PUT_DOWN[next])
    // The lid opens before anything else moves, and shuts once everything is back in its place.
    else if (lid > cover || (turned === goal && back === seat)) {
      if (grip < 1) grip = towards(grip, 1, GRIP)
      else lid = towards(lid, cover, LID)
    } else if (grip > 0) grip = towards(grip, 0, GRIP)
    else {
      turned = towards(turned, goal, TURN)
      back = towards(back, seat, SCOOT_TIME)
    }
  } else if (held[next] < 1) {
    held[next] = Math.min(1, held[next] + seconds / (next === 'mope' ? SLOWLY : PICK_UP))
  } else if (doing === 'lift') {
    look = towards(look, 1, LOOK)
  } else if (doing === 'greet') {
    greeting = towards(greeting, 1, GREETING)
  }
  if (held.mope === 0) sat = 0
  if (doing !== 'greet' && held.greet === 0) greeting = towards(greeting, 0, GREETING)

  alert = towards(alert, doing === 'lift' && look > 0 ? 1 : 0, ALERT)
  // He has to start again next time, once his head is back where it was.
  if (alert === 0) look = 0

  // The picture changes while the lid is shut, or once his paws are empty.
  if (turned < 0.5) screen = 'typing'
  else if (!busy && !facesHim(doing)) screen = doing
  return { doing, held, turned, back, lid, grip, sat, look, alert, greeting, screen }
}
