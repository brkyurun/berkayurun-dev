import type { Season } from './outside'

/** Everything about the bear and his room that can be adjusted by feel. */
export interface BearSettings {
  /** 1 is his normal pace. */
  typingSpeed: number
  /** How far his feet swing. 0 keeps them hanging still. */
  footSwing: number
  /** How quickly his feet swing. */
  footSpeed: number
  /** In fine pixels. Even numbers keep the smile in the middle. */
  smileWidth: number
  headSize: number
  /** Which side we see him from, in degrees. 0 is straight on. */
  angle: number
  /** How far we look down on him, in degrees. */
  height: number
  /** Holds one friendly pose, for people who have animations turned off. */
  still: boolean
  /** Day or night. `auto` follows the visitor's device. */
  time: 'auto' | 'day' | 'night'
  /** What's outside the window. `auto` follows the calendar. */
  season: 'auto' | Season
  /** The hour outside, 0 to 24. Below 0 it follows the visitor's clock. */
  hour: number
}

export const defaultSettings: BearSettings = {
  typingSpeed: 1,
  footSwing: 1,
  footSpeed: 1,
  smileWidth: 8,
  headSize: 1,
  angle: 24,
  height: 10,
  still: false,
  time: 'auto',
  season: 'auto',
  hour: -1,
}
