// The bear, his laptop, desk and chair, all made from square blocks.
// He faces +z, which is towards us. The floor is at y = 0.

import { Group, Matrix4, Vector3, type Material, type Quaternion } from 'three'
import { block, paint } from './blocks'
import { createFace } from './face'
import { TOGETHER, type Arm, type Pose } from './motion'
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
const facing = new Matrix4()

/** Turns a point in the room into one on him, since he's smaller than the room and his chair can move. */
function onHim(result: Vector3, [x, y, z]: Point, back: number): Vector3 {
  return result.set(x, y - SEAT * (1 - CUB), z + back * SCOOT).divideScalar(CUB)
}

/** Turns a point on him forwards around his hips. */
function leanOver(point: Vector3, angle: number): Vector3 {
  const up = point.y - SEAT
  const forwards = point.z - 0.02
  point.y = SEAT + up * Math.cos(angle) - forwards * Math.sin(angle)
  point.z = 0.02 + forwards * Math.cos(angle) + up * Math.sin(angle)
  return point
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

/** A block that reaches from one point to another. Its pixels keep their size, however long it gets. */
function createLimb(material: Material, thickness: number, elbowEnd: 'start' | 'end') {
  const group = new Group()
  const mesh = block(material, [thickness, thickness, 1], [0, 0, 0.5])
  group.add(mesh)
  const uv = mesh.geometry.getAttribute('uv')
  // The length runs across the first two sides and up the next two. Every side has four corners.
  const corners = Array.from({ length: 16 }, (_, corner) => {
    const across = corner < 8
    const first = Math.floor(corner / 4) * 4
    const values = [0, 1, 2, 3].map((i) => (across ? uv.getX(first + i) : uv.getY(first + i)))
    const start = Math.min(...values)
    return { across, start, reach: values[corner - first]! - start }
  })
  const shape = mesh.geometry.getAttribute('position')
  const places = Array.from({ length: 24 }, (_, corner) => ({ y: shape.getY(corner), z: shape.getZ(corner) }))
  let drawn = 1
  let cut = 0
  const target = new Vector3()
  const own = new Vector3()
  const up = new Vector3()
  return {
    group,
    /**
     * Both points are measured on him. `before` and `after` carry on past them.
     * `hinge` is what his elbow turns around, and `bent` how much that counts, 0 to 1. With the same hinge,
     * both halves of an arm have the same twist, so their sides line up.
     * `point` makes the outside of the elbow end that much longer than the inside, for an arm that's folded tightly.
     * It's below 0 when the outside is his underside.
     */
    place(from: Vector3, to: Vector3, before: number, after: number, hinge: Vector3, bent: number, point: number) {
      target.subVectors(to, from)
      const length = target.length()
      target.divideScalar(length)
      group.position.copy(from).addScaledVector(target, -before)
      // A straight arm lies flat.
      own.crossVectors(UP, target).normalize()
      if (own.dot(hinge) < 0) own.negate()
      own.lerp(hinge, bent).normalize()
      group.quaternion.setFromRotationMatrix(facing.makeBasis(own, up.crossVectors(target, own), target))
      const whole = before + length + after
      group.scale.z = whole
      if (Math.abs(whole - drawn) < 0.002 && Math.abs(point - cut) < 0.002) return
      drawn = whole
      cut = point
      places.forEach(({ y, z }, corner) => {
        const outside = z > 0 === (elbowEnd === 'end') && y * point > 0
        shape.setZ(corner, z + (outside ? (Math.sign(z) * Math.abs(point)) / whole : 0))
      })
      shape.needsUpdate = true
      corners.forEach(({ across, start, reach }, corner) => {
        if (across) uv.setX(corner, start + reach * whole)
        else uv.setY(corner, start + reach * whole)
      })
      uv.needsUpdate = true
    },
  }
}

/** A paw on its way to something on himself, measured on him. */
interface Press {
  at: Vector3
  flat: Quaternion
  amount: number
}

/** How long both halves of his arm are, from joint to joint. They never change, whatever he does. */
const UPPER_ARM = 0.6
const FOREARM = 0.64

const along = new Vector3()
const aside = new Vector3()
/** Finds the only place his elbow can be, for arms this long, when it points this way. */
function findElbow(result: Vector3, shoulder: Vector3, hand: Vector3, way: Point): Vector3 {
  along.subVectors(hand, shoulder)
  const distance = Math.min(along.length(), UPPER_ARM + FOREARM)
  along.normalize()
  const far = (UPPER_ARM ** 2 - FOREARM ** 2 + distance ** 2) / (2 * distance)
  aside.set(...way)
  aside.addScaledVector(along, -aside.dot(along)).normalize()
  return result
    .copy(shoulder)
    .addScaledVector(along, far)
    .addScaledVector(aside, Math.sqrt(Math.max(0, UPPER_ARM ** 2 - far ** 2)))
}

/** How thick his arms are. The lower half is a hair thinner, so their sides never flicker. */
const ARM = 0.26

/** An arm with an elbow. */
function createArm(side: -1 | 1, fur: Material, paws: Material) {
  const group = new Group()
  group.name = side < 0 ? 'left arm' : 'right arm'
  const upper = createLimb(fur, ARM, 'end')
  const lower = createLimb(fur, ARM - 0.01, 'start')
  const paw = new Group()
  paw.name = side < 0 ? 'left paw' : 'right paw'
  paw.add(block(paws, [0.28, 0.28, 0.25], [0, 0, 0]))
  group.add(upper.group, lower.group, paw)

  const shoulder = new Vector3()
  const elbow = new Vector3()
  const hand = new Vector3()
  const first = new Vector3()
  const second = new Vector3()
  const hinge = new Vector3()
  const level = new Vector3()
  return {
    group,
    /** How his paw is turned. */
    grip: paw.quaternion,
    place(target: Point, breath: number, back: number, lean: number, arm: Arm, press?: Press) {
      const [out, up, forwards] = arm.shoulder
      shoulder.set(SHOULDER.x * side + out, SHOULDER.y + breath * 0.012 + up, SHOULDER.z + forwards)
      leanOver(shoulder, lean)
      onHim(hand, target, back)
      if (press) hand.lerp(press.at, press.amount)
      findElbow(elbow, shoulder, hand, arm.elbow)
      first.subVectors(elbow, shoulder).normalize()
      second.subVectors(hand, elbow).normalize()
      const angle = first.angleTo(second)
      let outside = 1
      hinge.crossVectors(first, second).normalize()
      // Always the same way round, or the pixels of his fur would jump to the other side in the middle of a wave.
      if (level.crossVectors(UP, first).dot(hinge) < 0) {
        hinge.negate()
        outside = -1
      }
      const folded = Math.min(1, angle / 0.5)
      // Both halves run on past a bent elbow, exactly until their outer edges meet. Past a right angle their ends
      // are cut at a slant, or their corners would stick out of each other.
      const slope = Math.tan(Math.min(angle, 2.3) / 2)
      const inner = (ARM / 2) * Math.min(slope, 1 / Math.max(slope, 0.001))
      const point = outside * ((ARM / 2) * slope - inner)
      upper.place(shoulder, elbow, 0.15, inner, hinge, folded, point)
      lower.place(elbow, hand, inner, -0.12, hinge, folded, point)
      paw.position.copy(hand)
      paw.quaternion.copy(lower.group.quaternion)
      // Flat against whatever he presses it to, well before it gets there, so no corner pokes in.
      if (press) paw.quaternion.slerp(press.flat, Math.min(1, press.amount * 2))
    },
  }
}

/** His fingers, laced over each other where his paws meet: every other one from the other side. */
function createFingers(fur: Material, paws: Material): Group {
  const group = new Group()
  group.name = 'fingers'
  group.position.set(...TOGETHER)
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1
    group.add(block(side < 0 ? fur : paws, [0.17, 0.055, 0.27], [side * -0.035, 0.0825 - i * 0.055, 0.025]))
  }
  return group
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
  /** ":c" instead of "c:". */
  setSad(sad: boolean): void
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
  const fingers = createFingers(fur, paws)
  seat.add(cub, createChair(), fingers)
  group.add(seat, createDesk(), laptop.group, guitar.group, phone.group, dumbbell.group)

  /** Where his paw touches his face. */
  const press: Press = { at: new Vector3(), flat: head.quaternion, amount: 0 }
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
      // They only lace once his paws have met.
      fingers.visible = stage.held.mope > 0.9 && pose.wipe.amount < 0.02
      seat.position.z = -pose.back * SCOOT
      arms.right.place(pose.rightPaw, pose.breath, pose.back, pose.lean, pose.rightArm)
      dumbbell.show(Math.max(0, (stage.held.lift - 0.75) / 0.25), pose.rightPaw, arms.right.grip)
      legs.left.swing(pose.leftFoot)
      legs.right.swing(pose.rightFoot)
      body.scale.set(1, 1 + pose.breath * 0.01, 1 + pose.breath * 0.014)
      body.rotation.x = pose.lean
      leanOver(head.position.set(0, NECK + pose.breath * 0.014, 0.08), pose.lean)
      head.rotation.set(pose.headNod, turn + pose.headTurn, pose.headTilt)
      face.setEyes(pose.eyes)
      face.setTears(pose.tears)
      // After his head, because his paw may have to find his eyes.
      press.amount = pose.wipe.amount
      press.at
        .set(pose.wipe.across, pose.wipe.up, (HEAD.depth / 2 + 0.145 + Math.sin(pose.wipe.amount * Math.PI) * 0.4) * skull.scale.z)
        .applyQuaternion(head.quaternion)
        .add(head.position)
      arms.left.place(pose.leftPaw, pose.breath, pose.back, pose.lean, pose.leftArm, press)
    },
    setSad: face.setSad,
    adjust(settings) {
      skull.scale.setScalar(settings.headSize)
      face.setSmile(settings.smileWidth)
      // He looks partly towards us, wherever we stand.
      facing = (settings.angle * Math.PI) / 180
      turn = facing * 0.4
    },
  }
}
