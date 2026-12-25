// Where things are, for everything that has to agree. Measured in the room.

export type Point = readonly [x: number, y: number, z: number]

/** The top of the desk. */
export const DESK = 1.94
/** Where the laptop goes when he turns it round to show us, across and forwards. */
export const LAPTOP_ASIDE = [1.36, 1.02] as const
/**
 * The middle of the guitar's body, how far its neck points up in radians, and how big it is.
 * From back to front it goes: bear, guitar, desk. It stands in the gap that opens up
 * when he pushes his chair back, and the desk hides its lowest edge.
 */
export const GUITAR = { at: [0.160, 2.197, 0.326] as Point, slope: 0.345, size: 1.5 }
/** The bottle of Mooscle Water, at the far end of the desk, out of the laptop's way. */
export const SHAKER: Point = [2.04, DESK, 0.8]
/** Where his dumbbell lies when he isn't using it. */
export const SPARE: Point = [-0.72, 0.13, 0.5]
/** Where the cat sleeps: under the empty end of the desk, by the table's foot. */
export const CAT: Point = [1.56, 0, 0.84]
/** Which way he walks out, in radians: to our right and a little forwards, between the table's feet. */
export const CAT_WALK = 0.21
/** Where he is after walking this far from his spot. */
export const onHisWay = (far: number): Point => [
  CAT[0] + Math.cos(CAT_WALK) * far,
  0,
  CAT[2] + Math.sin(CAT_WALK) * far,
]
/** Roughly which side we stand on, in radians, for when he stares at us. */
export const CAMERA_SIDE = 0.42
/** Where the laptop is while he works, how far its lid leans back, and the lid's hinge, measured on the laptop. */
export const LAPTOP = { z: 0.85, open: 0.36, hinge: { y: 0.05, z: 0.27 } }
/** How far he pushes his chair back to play. */
export const SCOOT = 0.42

/** A point on the guitar: along the neck, up across it, and out of its front. */
export function onGuitar(along: number, across: number, out: number): Point {
  const { at, slope, size } = GUITAR
  return [
    at[0] + (along * Math.cos(slope) - across * Math.sin(slope)) * size,
    at[1] + (along * Math.sin(slope) + across * Math.cos(slope)) * size,
    at[2] + out,
  ]
}
/** The phone, held in front of him. */
export const PHONE: Point = [-0.24, 2.48, 0.82]
