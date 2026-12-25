// His arms: always the same length, one clean elbow, and never in a hurry.

import { Vector3, type Object3D } from 'three'
import { expect, it } from 'vitest'
import { poseAt } from './motion'
import { defaultSettings } from './settings'
import { settled, step, type Stage } from './stage'
import { acts, bear, changes, clashes, FRAME } from './testing'

/** Which way a half of his arm points. */
const pointing = (half: Object3D) => new Vector3(0, 0, 1).applyQuaternion(half.quaternion)

/** The length of an arm from joint to joint. Around a bent elbow both halves run on a little, which doesn't count. */
function armLength(name: string): number {
  const [upper, lower] = bear.group.getObjectByName(name)!.children
  // Past this angle an elbow doesn't get any pointier.
  const slope = Math.tan(Math.min(2.3, pointing(upper!).angleTo(pointing(lower!))) / 2)
  const extra = 0.13 * Math.min(slope, 1 / Math.max(slope, 0.001))
  return upper!.scale.z + lower!.scale.z - extra * 2 - 0.03
}

it('his arms are always the same length', () => {
  const wrong = new Set<string>()
  const measure = (stage: Stage, time: number) => {
    clashes(stage, time)
    for (const name of ['left arm', 'right arm']) {
      // From shoulder to elbow and from elbow to paw, measured on him.
      const off = armLength(name) / 1.24 - 1
      const doing = acts.filter((act) => stage.held[act] > 0).map((act) => `${act} ${stage.held[act].toFixed(1)}`)
      if (Math.abs(off) > 0.02) wrong.add(`${name} is ${Math.round(off * 100)}% off: ${doing} lid ${stage.lid.toFixed(1)} sat ${stage.sat.toFixed(0)}`)
    }
  }
  for (const act of acts) {
    for (let time = 0; time < 12; time += 1 / 20) measure({ ...settled(act), sat: act === 'mope' ? time : 0 }, time)
  }
  for (const [from, to] of changes) {
    let stage = settled(from)
    for (let passed = 0; passed < 9; passed += 1 / 40) measure((stage = step(stage, to, 1 / 40)), passed)
  }
  expect([...wrong]).toEqual([])
})

it('his forearm takes the short way up into a wave', () => {
  let stage = settled('typing')
  const forearm = bear.group.getObjectByName('right arm')!.children[1]!
  clashes(stage, 0)
  const start = pointing(forearm)
  let last = start
  let turned = 0
  for (let passed = 0; passed < 4; passed += FRAME) {
    stage = step(stage, 'greet', FRAME)
    clashes(stage, 0)
    const now = pointing(forearm)
    expect(now.y).toBeGreaterThan(-0.25)
    turned += now.angleTo(last)
    last = now
  }
  // It used to be 213 degrees, down and all the way round. Now it goes forwards and then up.
  expect((turned * 180) / Math.PI).toBeLessThan(155)
})

it('both halves of a bent arm share one twist, whatever he does, so his elbow never comes apart', () => {
  const sideways = new Vector3()
  const forwards = new Vector3()
  for (const [from, to] of changes) {
    let stage = settled(from)
    for (let passed = 0; passed < 6; passed += 1 / 60) {
      stage = step(stage, to, 1 / 60)
      clashes(stage, passed)
      for (const name of ['left arm', 'right arm']) {
        const [upper, lower] = bear.group.getObjectByName(name)!.children
        const bend = forwards.set(0, 0, 1).applyQuaternion(upper!.quaternion).angleTo(sideways.set(0, 0, 1).applyQuaternion(lower!.quaternion))
        if (bend < 0.5) continue
        // The hinge runs straight across both halves.
        sideways.set(1, 0, 0).applyQuaternion(upper!.quaternion)
        forwards.set(1, 0, 0).applyQuaternion(lower!.quaternion)
        expect(sideways.dot(forwards), `${name}, ${from} to ${to}`).toBeGreaterThan(0.999)
      }
    }
  }
})

it('never rushes: his elbows used to snap into place at 12 units a second', () => {
  const rushed = new Set<string>()
  const joints = () =>
    ['left arm', 'right arm'].flatMap((name) => {
      const [, lower, paw] = bear.group.getObjectByName(name)!.children
      return [lower!, paw!].map((part) => part.getWorldPosition(new Vector3()))
    })
  for (const [from, to] of changes) {
    let stage = settled(from)
    clashes(stage, 0)
    let before = joints()
    for (let passed = 0; passed < 9; passed += 1 / 60) {
      stage = step(stage, to, 1 / 60)
      bear.apply(poseAt(0, defaultSettings, stage.held, stage), stage, 0, 0)
      bear.group.updateMatrixWorld(true)
      const now = joints()
      if (now.some((point, i) => point.distanceTo(before[i]!) * 60 > 4.5)) rushed.add(`${from} to ${to}`)
      before = now
    }
  }
  expect([...rushed]).toEqual([])
})
