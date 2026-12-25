// The bear, his laptop, desk and chair, all made from square blocks.
// He faces +z, which is towards us. The floor is at y = 0.

import { Group, Matrix4, Vector3, type Material } from 'three'
import { block, paint } from './blocks'
import { createFace } from './face'
import type { Pose } from './motion'
import { DESK, SCOOT, type Point } from './places'
import { createDumbbell, createGuitar, createLaptop, createPhone } from './props'
import type { BearSettings } from './settings'
import type { Stage } from './stage'

const SEAT = 1.5
/** How big he is next to his furniture. He's shrunk towards the seat, so he stays on it. */
const CUB = 0.85
const NECK = 2.58
const HEAD = { width: 1.4, height: 1.2, depth: 1.2 }
const SHOULDER = { x: 0.6, y: 2.36, z: 0.1 }
const KNEE = { x: 0.31, y: SEAT + 0.2, z: 0.58 }

const UP = new Vector3(0, 1, 0)
const ORIGIN = new Vector3()
const facing = new Matrix4()

/** Turns a point in the room into one on him, since he's smaller than the room and his chair can move. */
function onHim(result: Vector3, [x, y, z]: Point, back: number): Vector3 {
  return result.set(x, y - SEAT * (1 - CUB), z + back * SCOOT).divideScalar(CUB)
}

function createHead(fur: Material, light: Material) {
  const group = new Group()
  group.name = 'head'
  group.position.set(0, NECK, 0.08)
  const skull = new Group()
  skull.add(block(fur, [HEAD.width, HEAD.height, HEAD.depth], [0, HEAD.height / 2, 0]))
  for (const side of [-1, 1]) {
    // Each row is a little narrower than the one below, which rounds the ear off.
    const x = side * 0.45
    skull.add(
      block(fur, [0.5, 0.2, 0.2], [x, HEAD.height, 0.1]),
      block(fur, [0.4, 0.1, 0.2], [x, HEAD.height + 0.15, 0.1]),
      block(fur, [0.2, 0.05, 0.2], [x, HEAD.height + 0.225, 0.1]),
      block(light, [0.3, 0.1, 0.02], [x, HEAD.height + 0.05, 0.2]),
      block(light, [0.2, 0.05, 0.02], [x, HEAD.height + 0.125, 0.2]),
    )
  }
  const face = createFace(HEAD.depth / 2)
  // A whole number of pixels up, so the face lines up with the fur.
  face.group.position.y = 0.6
  skull.add(face.group)
  group.add(skull)
  return { group, skull, face }
}

/** A block that reaches from one point to another. */
function createLimb(material: Material, thickness: number) {
  const group = new Group()
  group.add(block(material, [thickness, thickness, 1], [0, 0, 0.5]))
  const target = new Vector3()
  return {
    group,
    /** Both points are measured on him. `before` and `after` carry on past them. */
    place(from: Vector3, to: Vector3, before: number, after: number) {
      target.subVectors(to, from)
      const length = target.length()
      target.divideScalar(length)
      group.position.copy(from).addScaledVector(target, -before)
      group.quaternion.setFromRotationMatrix(facing.lookAt(target, ORIGIN, UP))
      group.scale.z = before + length + after
    },
  }
}

/** An arm with an elbow. It's straight unless he has to reach round something. */
function createArm(side: -1 | 1, fur: Material, paws: Material) {
  const group = new Group()
  group.name = side < 0 ? 'left arm' : 'right arm'
  const upper = createLimb(fur, 0.26)
  const lower = createLimb(fur, 0.25)
  const paw = new Group()
  paw.name = side < 0 ? 'left paw' : 'right paw'
  paw.add(block(paws, [0.28, 0.28, 0.25], [0, 0, 0]))
  group.add(upper.group, lower.group, paw)

  const shoulder = new Vector3()
  const elbow = new Vector3()
  const bent = new Vector3()
  const hand = new Vector3()
  return {
    group,
    /** `bend` is where his elbow goes when the arm is bent, and how much it is, 0 to 1. */
    place(target: Point, breath: number, back: number, bend?: { at: Point; amount: number }) {
      const amount = bend?.amount ?? 0
      shoulder.set(SHOULDER.x * side, SHOULDER.y + breath * 0.012, SHOULDER.z)
      onHim(hand, target, back)
      elbow.lerpVectors(shoulder, hand, 0.5)
      if (bend) elbow.lerp(onHim(bent, bend.at, back), amount)
      // Both halves run on past a bent elbow, so there's no gap on the outside of it.
      upper.place(shoulder, elbow, 0.15, amount * 0.1)
      lower.place(elbow, hand, amount * 0.1, -0.12)
      paw.position.copy(hand)
      paw.quaternion.copy(lower.group.quaternion)
    },
  }
}

function createLeg(side: -1 | 1, fur: Material, paws: Material) {
  const group = new Group()
  group.add(block(fur, [0.38, 0.38, 0.7], [KNEE.x * side, KNEE.y, 0.41]))
  const shin = new Group()
  shin.position.set(KNEE.x * side, KNEE.y, KNEE.z)
  shin.add(block(fur, [0.34, 0.5, 0.34], [0, -0.21, 0]))
  const foot = new Group()
  foot.position.set(0, -0.45, 0)
  foot.add(block(paws, [0.4, 0.24, 0.52], [0, 0, 0.08]))
  shin.add(foot)
  group.add(shin)
  return {
    group,
    swing(angle: number) {
      shin.rotation.x = -angle
      // The foot is loose at the ankle, so it lags a little and dips its toes.
      foot.rotation.x = 0.12 - angle * 0.3
    },
  }
}

function createDesk(): Group {
  const wood = paint('#dcbb91', 'wood')
  const legs = paint('#d2af84', 'plain')
  const desk = new Group()
  desk.name = 'desk'
  desk.add(block(wood, [3.5, 0.1, 1], [0.55, DESK - 0.05, 0.98]))
  for (const x of [-1.1, 2.2]) {
    for (const z of [0.58, 1.38]) desk.add(block(legs, [0.12, DESK - 0.1, 0.12], [x, (DESK - 0.1) / 2, z]))
  }
  return desk
}

function createChair(): Group {
  const wood = paint('#b98a5e', 'wood')
  const legs = paint('#ae8055', 'plain')
  const chair = new Group()
  chair.name = 'chair'
  chair.add(block(wood, [1.1, 0.1, 0.8], [0, SEAT - 0.05, -0.1]), block(wood, [1.1, 0.4, 0.1], [0, SEAT + 0.6, -0.45]))
  for (const x of [-0.48, 0.48]) {
    chair.add(
      block(legs, [0.12, SEAT - 0.1, 0.12], [x, (SEAT - 0.1) / 2, 0.23]),
      block(legs, [0.12, SEAT - 0.1, 0.12], [x, (SEAT - 0.1) / 2, -0.43]),
      block(legs, [0.12, 0.42, 0.08], [x, SEAT + 0.2, -0.45]),
    )
  }
  chair.add(block(legs, [0.84, 0.1, 0.08], [0, 0.45, 0.23]))
  return chair
}

export interface BearModel {
  group: Group
  /** `night` runs from 0 (day) to 1 (night). */
  apply(pose: Pose, stage: Stage, time: number, night: number): void
  adjust(settings: BearSettings): void
}

export function createBear(): BearModel {
  const fur = paint('#c98a58', 'fur')
  const paws = paint('#a86d42', 'fur')
  const light = paint('#f0cda6', 'fur')
  const group = new Group()

  const body = new Group()
  body.name = 'body'
  body.position.set(0, SEAT, 0.02)
  body.add(block(fur, [0.96, 1.12, 0.7], [0, 0.56, 0]), block(light, [0.6, 0.7, 0.02], [0, 0.45, 0.35]))

  const { group: head, skull, face } = createHead(fur, light)
  const arms = { left: createArm(-1, fur, paws), right: createArm(1, fur, paws) }
  const legs = { left: createLeg(-1, fur, paws), right: createLeg(1, fur, paws) }
  const cub = new Group()
  cub.scale.setScalar(CUB)
  cub.position.y = SEAT * (1 - CUB)
  const lower = new Group()
  lower.name = 'legs'
  lower.add(legs.left.group, legs.right.group)
  cub.add(body, head, arms.left.group, arms.right.group, lower)
  const laptop = createLaptop()
  const guitar = createGuitar()
  const phone = createPhone()
  const dumbbell = createDumbbell()
  // He and his chair move together.
  const seat = new Group()
  seat.add(cub, createChair())
  group.add(seat, createDesk(), laptop.group, guitar.group, phone.group, dumbbell.group)

  let turn = 0
  /** Which way we are from him, in radians. */
  let facing = 0
  return {
    group,
    apply(pose, stage, time, night) {
      laptop.apply(stage, time, facing, night)
      // His arm goes round first, and then the guitar appears inside it.
      guitar.show(Math.max(0, (stage.held.guitar - 0.65) / 0.35))
      phone.show(stage.held.phone, time)
      dumbbell.show(Math.max(0, (stage.held.lift - 0.65) / 0.35), pose.rightPaw)
      seat.position.z = -pose.back * SCOOT
      arms.left.place(pose.leftPaw, pose.breath, pose.back, pose.leftElbow)
      arms.right.place(pose.rightPaw, pose.breath, pose.back, pose.rightElbow)
      legs.left.swing(pose.leftFoot)
      legs.right.swing(pose.rightFoot)
      body.scale.set(1, 1 + pose.breath * 0.01, 1 + pose.breath * 0.014)
      head.position.y = NECK + pose.breath * 0.014
      head.rotation.set(pose.headNod, turn + pose.headTurn, pose.headTilt)
      face.setEyes(pose.eyes)
    },
    adjust(settings) {
      skull.scale.setScalar(settings.headSize)
      face.setSmile(settings.smileWidth)
      // He looks partly towards us, wherever we stand.
      facing = (settings.angle * Math.PI) / 180
      turn = facing * 0.4
    },
  }
}
