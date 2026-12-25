// The things he handles: the laptop, the guitar and the phone.

import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Quaternion } from 'three'
import { block, paint } from './blocks'
import { buzz, lidDown } from './motion'
import { DESK, GUITAR, LAPTOP, LAPTOP_ASIDE, PHONE, SPARE, type Point } from './places'
import { createScreen } from './screens'
import type { Stage } from './stage'

const between = (from: number, to: number, amount: number) => from + (to - from) * amount
/** How far along something is between two moments, slow at both ends. */
const during = (from: number, to: number, time: number) => {
  const p = Math.min(1, Math.max(0, (time - from) / (to - from)))
  return p * p * (3 - 2 * p)
}

/** Grows from nothing and settles, going slightly too far on the way. */
function pop(amount: number): number {
  return amount <= 0 ? 0 : 1 + 2.2 * (amount - 1) ** 3 + 1.2 * (amount - 1) ** 2
}

export function createLaptop() {
  const shell = paint('#e9e4da', 'plain')
  const dark = paint('#4b4a52', 'plain')
  const group = new Group()
  const lid = new Group()
  lid.position.set(0, LAPTOP.hinge.y, LAPTOP.hinge.z)
  const screen = createScreen()
  const glass = new MeshBasicMaterial({ map: screen.texture })
  const picture = new Mesh(new PlaneGeometry(0.82, 0.41), glass)
  picture.position.set(0, 0.26, -0.033)
  picture.rotation.y = Math.PI
  lid.add(block(shell, [0.9, 0.5, 0.05], [0, 0.25, 0]), block(dark, [0.86, 0.45, 0.01], [0, 0.26, -0.026]), picture)
  group.add(block(shell, [0.9, 0.06, 0.56], [0, 0.03, 0]), block(dark, [0.7, 0.012, 0.28], [0, 0.062, -0.05]), lid)

  group.name = 'laptop'
  return {
    group,
    /** It shuts, turns round to face us, and opens again. Or he shuts it himself. `facing` is where we are, in radians. */
    apply({ turned, lid: closed, screen: showing }: Stage, time: number, facing: number, night: number) {
      const shut = Math.max(lidDown(closed), during(0, 0.3, turned) * (1 - during(0.7, 1, turned)))
      const round = during(0.2, 0.8, turned)
      lid.rotation.x = between(LAPTOP.open, -Math.PI / 2, shut)
      lid.position.y = between(LAPTOP.hinge.y, 0.09, shut)
      group.position.set(
        between(0, LAPTOP_ASIDE[0], round),
        DESK + Math.sin(round * Math.PI) * 0.06,
        between(LAPTOP.z, LAPTOP_ASIDE[1], round),
      )
      group.rotation.y = round * (facing - Math.PI)
      screen.show(showing, time)
      // A little softer in the dark, so it doesn't glare.
      glass.color.setScalar(1 - night * 0.18)
    },
  }
}

export function createGuitar() {
  const red = paint('#c14a3c', 'plain')
  const cream = paint('#f0e4c8', 'plain')
  const wood = paint('#6b4a33', 'wood')
  const metal = paint('#d8d4c8', 'plain')
  const group = new Group()
  group.name = 'guitar'
  group.position.set(...GUITAR.at)
  group.rotation.z = GUITAR.slope
  group.add(
    // The body, in steps: wide at the bottom, narrow at the waist, with two horns.
    block(red, [0.06, 0.32, 0.07], [-0.27, 0, 0]),
    block(red, [0.24, 0.46, 0.08], [-0.12, 0, 0]),
    block(red, [0.1, 0.36, 0.08], [0.05, 0, 0]),
    block(red, [0.1, 0.42, 0.08], [0.15, 0, 0]),
    block(red, [0.07, 0.08, 0.07], [0.235, 0.17, 0]),
    block(red, [0.05, 0.08, 0.07], [0.225, -0.16, 0]),
    block(cream, [0.26, 0.2, 0.01], [0.04, -0.06, 0.042]),
    block(metal, [0.03, 0.14, 0.02], [-0.15, 0, 0.045]),
    // The neck and head.
    block(wood, [0.72, 0.075, 0.05], [0.52, 0, 0.03]),
    block(cream, [0.015, 0.08, 0.055], [0.87, 0, 0.03]),
    block(red, [0.17, 0.11, 0.05], [0.96, 0.01, 0.025]),
    block(metal, [0.12, 0.03, 0.03], [0.96, 0.08, 0.025]),
  )
  for (const x of [0.4, 0.52, 0.64, 0.76]) group.add(block(cream, [0.02, 0.02, 0.01], [x, 0, 0.056]))
  return {
    group,
    show(amount: number) {
      group.visible = amount > 0.01
      group.scale.setScalar(Math.max(0.01, pop(amount)) * GUITAR.size)
    },
  }
}

export function createPhone() {
  const shell = paint('#3a3f55', 'plain')
  const lens = paint('#aab4d4', 'plain')
  const group = new Group()
  group.name = 'phone'
  group.position.set(...PHONE)
  // Tilted back towards his face, so we see the back of it.
  group.rotation.set(0.25, 0.2, -0.08)
  const [x, , z] = PHONE
  group.add(
    block(shell, [0.2, 0.36, 0.03], [0, 0, 0]),
    block(lens, [0.045, 0.045, 0.015], [-0.05, 0.125, 0.02]),
    block(lens, [0.045, 0.045, 0.015], [-0.05, 0.06, 0.02]),
  )
  return {
    group,
    show(amount: number, time: number) {
      group.visible = amount > 0.01
      group.scale.setScalar(Math.max(0.01, pop(amount)))
      // It buzzes each time a message arrives.
      const shake = buzz(time) * Math.sin(time * 70) * 0.012
      group.position.set(x + shake, PHONE[1], z)
    },
  }
}

export function createDumbbell() {
  const iron = paint('#4a4d59', 'plain')
  const steel = paint('#b9bcc4', 'plain')
  const make = () => {
    const weight = new Group()
    weight.add(block(steel, [0.26, 0.06, 0.06], [0, 0, 0]))
    for (const side of [-1, 1]) {
      weight.add(
        // Two crossed blocks make an end with its corners cut off.
        block(iron, [0.1, 0.25, 0.17], [side * 0.18, 0, 0]),
        block(iron, [0.1, 0.17, 0.25], [side * 0.18, 0, 0]),
      )
    }
    return weight
  }
  const lifted = make()
  lifted.name = 'dumbbell'
  const spare = make()
  spare.name = 'spare dumbbell'
  spare.position.set(...SPARE)
  spare.rotation.y = 0.5
  const group = new Group()
  group.add(lifted, spare)
  return {
    group,
    /** `grip` is how his paw is turned, so it turns with it. */
    show(amount: number, paw: Point, grip: Quaternion) {
      lifted.visible = amount > 0.01
      lifted.scale.setScalar(Math.max(0.01, pop(amount)))
      lifted.position.set(...paw)
      lifted.quaternion.copy(grip)
      // There's only one, so it leaves the floor as it reaches his paw.
      spare.visible = !lifted.visible
    },
  }
}
