// The order in which things happen when he changes from one thing to another:
// put down what he's holding, turn the laptop, then pick up the next thing.
// Plain rules without three.js, so they can be tested.

import type { Act, Acts } from './motion'

export interface Stage {
  /** What he's doing, or on his way to. */
  doing: Act
  /** How far his paws are into each thing, 0 to 1. Only one is ever above 0. When none is, his arms are out of the way. */
  held: Acts
  /** The laptop: 0 faces him, 1 faces us. */
  turned: number
  /** His chair: 0 is at the desk, 1 is pushed back to make room for the guitar. */
  back: number
  /** How far he is through checking that nobody's watching, 0 to 1. He does that before he lifts. */
  look: number
  /** How much he has stopped working to do so, 0 to 1. */
  alert: number
  /** How far he has turned to say hello, 0 to 1. He turns before he waves, and turns back once his paw is down. */
  greeting: number
  /** What the laptop is showing. */
  screen: Act
}

/** Seconds each part takes. */
const PICK_UP = 0.42
const PUT_DOWN = 0.2
const TURN = 0.75
const SCOOT_TIME = 0.5
/** One good look to each side. */
const LOOK = 2.4
const ALERT = 0.25
const GREETING = 0.95

const none: Acts = { typing: 0, guitar: 0, phone: 0, wave: 0, lift: 0, greet: 0 }

/** Whether the laptop faces him while he does this. */
const facesHim = (act: Act) => act === 'typing' || act === 'lift' || act === 'greet'

/** Everything in place, with nothing left to change. */
export function settled(act: Act): Stage {
  const lifting = act === 'lift' ? 1 : 0
  return {
    doing: act,
    held: { ...none, [act]: 1 },
    turned: facesHim(act) ? 0 : 1,
    back: act === 'guitar' ? 1 : 0,
    look: lifting,
    alert: lifting,
    greeting: act === 'greet' ? 1 : 0,
    screen: facesHim(act) ? 'typing' : act,
  }
}

export function step(stage: Stage, doing: Act, seconds: number): Stage {
  const held = { ...stage.held }
  let { turned, back, look, alert, greeting, screen } = stage
  const goal = facesHim(doing) ? 0 : 1
  const seat = doing === 'guitar' ? 1 : 0
  const towards = (from: number, to: number, time: number) =>
    to > from ? Math.min(to, from + seconds / time) : Math.max(to, from - seconds / time)

  // Before he lifts, he keeps his paws on the keys and looks around, as if he were working.
  // Before he waves, he turns to face whoever came in.
  const waiting = (doing === 'lift' && look < 1) || (doing === 'greet' && greeting < 1)
  const next = waiting ? 'typing' : doing
  const busy = (Object.keys(held) as Act[]).find((act) => act !== next && held[act] > 0)

  if (busy) {
    held[busy] = Math.max(0, held[busy] - seconds / PUT_DOWN)
  } else if (turned !== goal || back !== seat) {
    // He may have been interrupted, so his paws are empty before the laptop or his chair moves.
    if (held[next] > 0) held[next] = Math.max(0, held[next] - seconds / PUT_DOWN)
    else {
      turned = towards(turned, goal, TURN)
      back = towards(back, seat, SCOOT_TIME)
    }
  } else if (held[next] < 1) {
    held[next] = Math.min(1, held[next] + seconds / PICK_UP)
  } else if (doing === 'lift') {
    look = towards(look, 1, LOOK)
  } else if (doing === 'greet') {
    greeting = towards(greeting, 1, GREETING)
  }
  if (doing !== 'greet' && held.greet === 0) greeting = towards(greeting, 0, GREETING)

  alert = towards(alert, doing === 'lift' && look > 0 ? 1 : 0, ALERT)
  // He has to start again next time, once his head is back where it was.
  if (alert === 0) look = 0

  // The picture changes while the lid is shut, or once his paws are empty.
  if (turned < 0.5) screen = 'typing'
  else if (!busy && !facesHim(doing)) screen = doing
  return { doing, held, turned, back, look, alert, greeting, screen }
}
