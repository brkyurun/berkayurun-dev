// Marmot, the orange cat asleep under the desk. He has seen everything, and he isn't impressed.

import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three'
import { block, FINE, paint } from './blocks'
import type { CatPose } from './marmot'
import { onHisWay } from './places'

/** How tall his legs are, and how long one step is. */
const LEG = 0.24
const STEP = 0.42
const UP = new Vector3(0, 1, 0)

export interface Cat {
  group: Group
  apply(pose: CatPose): void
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
  // Everything but his legs, so he can rise and bend over them.
  const torso = new Group()
  group.add(torso)

  const body = new Group()
  body.add(block(ginger, [0.7, 0.3, 0.42], [0.05, 0.15, 0]), block(ginger, [0.34, 0.35, 0.46], [0.27, 0.175, 0]))
  // Each stripe is a thin slice that's a hair bigger than the body, so it wraps around it.
  for (const x of [-0.14, -0.02]) body.add(block(stripe, [0.05, 0.31, 0.43], [x, 0.155, 0]))
  for (const x of [0.17, 0.29]) body.add(block(stripe, [0.05, 0.36, 0.47], [x, 0.18, 0]))

  const head = new Group()
  // Turns first and tilts after, like a neck.
  head.rotation.order = 'YXZ'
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
  const eyes = [-0.09, 0.09].map((x) => ({
    shut: mark(ink, x, 0.14, 0.07, 0.018),
    open: [mark(green, x, 0.15, 0.07, FINE), mark(ink, x, 0.15, 0.022, FINE, 0.002)],
  }))
  // Angry eyes are one shape: a heavy lid that comes down towards his nose in steps, and what's left of the eye
  // under it. No separate eyebrows, and no mouth.
  const cross = [-1, 1].map((side) => {
    const parts = [0.145, 0.16, 0.175].flatMap((top, column) => {
      const x = side * (0.055 + column * 0.03)
      return [
        mark(green, x, (0.108 + top) / 2, 0.03, top - 0.108, 0.001),
        // Taller than one step, so the lid has no gaps.
        mark(ink, x, top + 0.013, 0.03, 0.026, 0.002),
      ]
    })
    // Green all around the pupil, so it doesn't cut the eye in two.
    return [...parts, mark(ink, side * 0.08, 0.129, 0.02, 0.028, 0.003)]
  })

  // His tail lies in front of him, and stands up straight when he does.
  const tail = new Group()
  tail.add(block(ginger, [0.46, 0.1, 0.1], [-0.23, 0, 0]), block(stripe, [0.05, 0.105, 0.105], [-0.17, 0, 0]))
  const tip = new Group()
  tip.position.set(-0.46, 0, 0)
  tip.add(block(cream, [0.14, 0.095, 0.095], [-0.07, 0, 0]))
  tail.add(tip)
  torso.add(body, head, tail)

  /** Front paws stick out while he sleeps. The back ones are tucked in under him. */
  const legs = [
    { front: true, asleep: [-0.4, 0.3], standing: [-0.2, 0.13], late: 0.25 },
    { front: true, asleep: [-0.27, 0.3], standing: [-0.2, -0.13], late: 0.75 },
    { front: false, asleep: [0.27, 0.12], standing: [0.33, 0.14], late: 0 },
    { front: false, asleep: [0.27, -0.12], standing: [0.33, -0.14], late: 0.5 },
  ].map((leg) => {
    const paw = block(cream, [0.1, 0.07, 0.16], [0, 0, 0])
    const shin = block(ginger, [0.11, 1, 0.11], [0, 0, 0])
    group.add(paw, shin)
    return { ...leg, paw, shin }
  })
  const hip = new Vector3()
  const foot = new Vector3()

  const placeLegs = ({ up, stretch, steps, stride, lift }: CatPose) => {
    for (const { front, asleep, standing, late, paw, shin } of legs) {
      // Half of every step a paw stays where it is on the floor. The other half it swings forward.
      const p = (((steps / STEP + late) % 1) + 1) % 1
      const swing = p < 0.5 ? p * 4 - 1 : Math.cos((p - 0.5) * 2 * Math.PI)
      const x = asleep[0]! + (standing[0]! - asleep[0]!) * up + (swing * stride * STEP) / 4
      const z = asleep[1]! + (standing[1]! - asleep[1]!) * up
      const y = p < 0.5 ? 0 : Math.sin((p - 0.5) * 2 * Math.PI) * lift * 0.06
      foot.set(x - (front ? stretch * 0.24 : 0), 0.035 + y, z)
      paw.position.copy(foot)
      paw.rotation.y = front ? (up * Math.PI) / 2 : Math.PI / 2
      hip.set(standing[0]!, 0.1, standing[1]!).applyEuler(torso.rotation).add(torso.position)
      shin.position.lerpVectors(foot, hip, 0.5)
      const thick = Math.min(1, up * 5)
      shin.visible = thick > 0
      shin.scale.set(thick, foot.distanceTo(hip), thick)
      shin.quaternion.setFromUnitVectors(UP, hip.sub(foot).normalize())
    }
  }

  return {
    group,
    apply(pose) {
      const { up, stretch } = pose
      group.visible = !pose.hidden
      group.position.set(...onHisWay(pose.far))
      group.rotation.y = pose.yaw
      torso.position.y = up * LEG - stretch * 0.03 + Math.abs(Math.sin((pose.steps / STEP) * Math.PI * 2)) * pose.lift * 0.012
      torso.rotation.z = stretch * 0.34
      body.scale.y = 1 + pose.breath * 0.025 * (1 - up)
      head.position.set(-0.34 - up * 0.09, 0.07 + up * 0.14 + pose.breath * 0.004, 0.17 * (1 - up))
      head.rotation.set(0, pose.face, 0.06 * (1 - up))
      ears.forEach((ear, side) => {
        const out = side === 0 ? 1 : -1
        ear.rotation.z = out * pose.ears * 0.75 - (side === 1 ? pose.ear * 0.5 : 0)
      })
      // Up first, and only then round to the back.
      const round = Math.min(1, Math.max(0, up * 2 - 1))
      tail.position.set(0.43 - up * 0.02, 0.05 + up * 0.2, 0.28 * (1 - round))
      tail.rotation.z = -up * 1.7 - pose.tail * 0.5 + Math.sin((pose.steps / STEP) * Math.PI) * pose.stride * 0.08
      tip.rotation.z = -pose.tip * 0.7
      eyes.forEach(({ shut, open }, side) => {
        const amount = pose.eyes[side]!
        shut.visible = amount === 0
        for (const part of cross[side]!) part.visible = pose.cross && amount > 0
        for (const part of open) {
          part.visible = !pose.cross && amount > 0
          part.scale.y = FINE * amount
          // Tired lids close from above.
          part.position.y = 0.15 - (1 - amount) * FINE * 0.5
        }
      })
      placeLegs(pose)
    },
  }
}
