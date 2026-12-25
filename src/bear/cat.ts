// Marmot, the orange cat asleep under the desk. He has seen everything, and he isn't impressed.

import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { block, FINE, paint } from './blocks'
import { CAT } from './places'

export interface CatPose {
  /** -1 (breathed out) to 1 (breathed in). */
  breath: number
  /** How far the tip of the tail is lifted, 0 to 1. */
  tail: number
  /** How far one ear is folded back, 0 to 1. */
  ear: number
}

/** A quick rise and fall that starts at a moment and lasts this long. */
function flick(time: number, start: number, length: number): number {
  const p = (time - start) / length
  return p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0
}

/** Slow breaths, and every now and then a twitch from a dream. Like the bear's, a plain function of time. */
export function catAt(time: number): CatPose {
  const dream = time % 11
  return {
    breath: Math.sin((time * Math.PI * 2) / 5.2),
    tail: Math.max(flick(dream, 3, 0.7), flick(dream, 3.8, 0.5) * 0.6),
    ear: Math.max(flick(dream, 8, 0.18), flick(dream, 8.25, 0.18)),
  }
}

export interface Cat {
  group: Group
  /** `awake` opens one eye. He won't do more than that. */
  apply(pose: CatPose, awake: boolean): void
}

export function createCat(): Cat {
  const ginger = paint('#ef9a45', 'fur')
  const stripe = paint('#cf7129', 'fur')
  const cream = paint('#fbead0', 'fur')
  const pink = paint('#e79a8c', 'plain')
  const ink = new MeshBasicMaterial({ color: '#3a2015' })
  const green = new MeshBasicMaterial({ color: '#b9d65a' })

  const group = new Group()
  group.name = 'cat'
  group.position.set(...CAT)
  // Turned a little towards us.
  group.rotation.y = 0.3

  const body = new Group()
  body.add(block(ginger, [0.7, 0.3, 0.42], [0.05, 0.15, 0]), block(ginger, [0.34, 0.35, 0.46], [0.27, 0.175, 0]))
  // Each stripe is a thin slice that's a hair bigger than the body, so it wraps around it.
  for (const x of [-0.14, -0.02]) body.add(block(stripe, [0.05, 0.31, 0.43], [x, 0.155, 0]))
  for (const x of [0.17, 0.29]) body.add(block(stripe, [0.05, 0.36, 0.47], [x, 0.18, 0]))

  const head = new Group()
  head.position.set(-0.34, 0.07, 0.17)
  head.rotation.z = 0.06
  head.add(
    block(ginger, [0.34, 0.26, 0.26], [0, 0.13, 0]),
    block(stripe, [0.04, 0.05, 0.27], [0, 0.24, 0]),
    block(stripe, [0.03, 0.04, 0.265], [-0.07, 0.245, 0]),
    block(stripe, [0.03, 0.04, 0.265], [0.07, 0.245, 0]),
    block(cream, [0.15, 0.09, 0.02], [0, 0.055, 0.135]),
    block(pink, [0.04, 0.03, 0.01], [0, 0.095, 0.146]),
  )
  const ears = [-1, 1].map((side) => {
    const ear = new Group()
    ear.position.set(side * 0.11, 0.26, 0.02)
    ear.add(
      block(ginger, [0.11, 0.05, 0.06], [0, 0.025, 0]),
      block(ginger, [0.06, 0.05, 0.06], [side * 0.01, 0.075, 0]),
      block(pink, [0.05, 0.04, 0.01], [0, 0.03, 0.031]),
    )
    head.add(ear)
    return ear
  })

  const square = new PlaneGeometry(1, 1)
  const mark = (material: MeshBasicMaterial, x: number, y: number, width: number, height: number, lift = 0) => {
    const mesh = new Mesh(square, material)
    mesh.position.set(x, y, 0.133 + lift)
    mesh.scale.set(width, height, 1)
    head.add(mesh)
    return mesh
  }
  mark(ink, -0.09, 0.14, 0.07, 0.018)
  const shut = mark(ink, 0.09, 0.14, 0.07, 0.018)
  const open = [mark(green, 0.09, 0.15, 0.07, FINE), mark(ink, 0.09, 0.15, 0.022, FINE, 0.002)]

  const tail = new Group()
  tail.add(block(ginger, [0.46, 0.1, 0.1], [0.2, 0.05, 0.28]), block(stripe, [0.05, 0.105, 0.105], [0.26, 0.0525, 0.28]))
  const tip = new Group()
  tip.position.set(-0.03, 0.05, 0.28)
  tip.add(block(cream, [0.14, 0.095, 0.095], [-0.07, 0, 0]))
  tail.add(tip)

  const paws = [-0.4, -0.27].map((x) => block(cream, [0.1, 0.07, 0.16], [x, 0.035, 0.3]))
  group.add(body, head, tail, ...paws)

  return {
    group,
    apply(pose, awake) {
      body.scale.y = 1 + pose.breath * 0.025
      head.position.y = 0.07 + pose.breath * 0.004
      ears[1]!.rotation.z = -pose.ear * 0.5
      tip.rotation.z = -pose.tail * 0.7
      shut.visible = !awake
      for (const part of open) part.visible = awake
    },
  }
}
