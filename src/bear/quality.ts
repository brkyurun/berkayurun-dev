// How much the room asks of a device, and when to ask for less. His movements never change, only how finely he's drawn.
// Plain rules without three.js, so they can be tested.

export interface Quality {
  /** Pixels drawn for every pixel of the page, at most. */
  sharpness: number
  /** The size of the picture that shadows are made from, and how often it's looked at to blur them. */
  shadow: number
  blur: number
  /** Shadows are drawn again every so many pictures. They're too soft for anyone to notice. */
  every: number
}

/** Softer shadows first, because they cost the most and are missed the least. */
export const levels: readonly Quality[] = [
  { sharpness: 2, shadow: 1024, blur: 20, every: 2 },
  { sharpness: 2, shadow: 512, blur: 10, every: 2 },
  { sharpness: 1.25, shadow: 512, blur: 8, every: 3 },
]

/** As many pixels as a 4K screen has. On anything bigger, nobody can tell. */
const PIXELS = 3840 * 2160

export const sharpnessFor = (level: number, device: number, width: number, height: number): number =>
  Math.min(device, levels[level]!.sharpness, Math.max(1, Math.sqrt(PIXELS / (width * height))))

/**
 * Whether it's time for the next picture, this many milliseconds after the last one. Screens that refresh 120 times
 * a second or more get every second one. All others get as many as they show.
 */
export const isDue = (passed: number): boolean => passed > 10.5

export interface Pace {
  level: number
  /** Milliseconds it still ignores, because something just started. */
  settling: number
  /** What it has seen since: milliseconds, pictures, and how many of those were late. */
  time: number
  pictures: number
  late: number
}

const SETTLING = 1000
/** Milliseconds it watches before it decides. */
const WATCH = 1500
/** Later than this, and movement no longer looks smooth. It's under 40 pictures a second. */
const LATE = 25
/** Longer than this isn't a slow device, but a page that was busy or out of sight. */
const PAUSE = 400

export const fresh = (level = 0): Pace => ({ level, settling: SETTLING, time: 0, pictures: 0, late: 0 })

/** Takes in how long the last picture took to come. Steps down when most of them are late, and never back up. */
export function judge(pace: Pace, passed: number): Pace {
  if (passed > PAUSE || pace.level === levels.length - 1) return pace
  if (pace.settling > 0) return { ...pace, settling: pace.settling - passed }
  const next = {
    ...pace,
    time: pace.time + passed,
    pictures: pace.pictures + 1,
    late: pace.late + (passed > LATE ? 1 : 0),
  }
  if (next.time < WATCH) return next
  return fresh(next.late / next.pictures > 0.6 ? pace.level + 1 : pace.level)
}
