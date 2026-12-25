// Finds things that cut through each other, at every moment and while he changes from one thing to another.

import { Mesh, Object3D, Vector3, type BoxGeometry } from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { beforeAll, expect, it } from 'vitest'
import { createCat, type Cat } from './cat'
import { asleep, bearMust, disturb, elsewhere, follow, marmotAt, noticed, pass, type Marmot } from './marmot'
import { createBear, type BearModel } from './model'
import { poseAt, type Act } from './motion'
import { createRoom } from './room'
import { defaultSettings } from './settings'
import { settled, step, type Stage } from './stage'
import { wipeAt } from './tears'

/** Overlaps smaller than this can't be seen. */
const TOLERANCE = 0.012
const FRAME = 1 / 120
const acts: Act[] = ['typing', 'guitar', 'phone', 'wave', 'lift', 'greet', 'mope']

/** Pairs of things that may never overlap. The guitar does rest a little inside his legs, but the desk hides that. */
const apart = [
  ['laptop', 'guitar'],
  ['laptop', 'phone'],
  ['laptop', 'head'],
  ['laptop', 'body'],
  ['laptop', 'lamp'],
  ['laptop', 'left arm'],
  ['laptop', 'right arm'],
  ['guitar', 'head'],
  ['guitar', 'lamp'],
  ['guitar', 'desk'],
  ['guitar', 'left arm'],
  ['guitar', 'body'],
  ['phone', 'head'],
  ['phone', 'lamp'],
  ['left arm', 'lamp'],
  ['left arm', 'desk'],
  ['right arm', 'desk'],
  ['dumbbell', 'head'],
  ['dumbbell', 'body'],
  ['dumbbell', 'desk'],
  ['dumbbell', 'laptop'],
  ['dumbbell', 'legs'],
  ['dumbbell', 'chair'],
  ['spare dumbbell', 'chair'],
  ['spare dumbbell', 'desk'],
  ['fingers', 'laptop'],
  ['fingers', 'head'],
  ['shaker', 'laptop'],
  ['shaker', 'guitar'],
  ['shaker', 'right arm'],
  ['right arm', 'chair'],
  ['cat', 'desk'],
  ['cat', 'chair'],
  ['cat', 'legs'],
  ['cat', 'spare dumbbell'],
  ['right paw', 'head'],
  ['left paw', 'head'],
  ['left paw', 'laptop'],
] as const

let bear: BearModel
let cat: Cat
const way = { peek: 2.2, gone: 3.1 }
const things = new Map<string, Mesh[]>()

beforeAll(() => {
  // The pictures don't matter here, only the shapes, so drawing does nothing.
  const pen = new Proxy({}, { get: () => () => pen, set: () => true })
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } })
  bear = createBear()
  cat = createCat()
  cat.apply(marmotAt(asleep, 0, way))
  const all = new Object3D()
  all.add(bear.group, createRoom().group, cat.group)
  all.updateMatrixWorld(true)
  for (const name of new Set(apart.flat())) {
    const meshes: Mesh[] = []
    all.getObjectByName(name)!.traverse((object) => {
      if (object instanceof Mesh && object.geometry.type === 'BoxGeometry') meshes.push(object)
    })
    expect(meshes.length, name).toBeGreaterThan(0)
    things.set(name, meshes)
  }
  bear.adjust(defaultSettings)
})

function boxes(name: string): OBB[] {
  const found: OBB[] = []
  for (const mesh of things.get(name)!) {
    let shown = true
    mesh.traverseAncestors((parent) => (shown &&= parent.visible))
    if (!shown) continue
    const { width, height, depth } = (mesh.geometry as BoxGeometry).parameters
    const box = new OBB(new Vector3(), new Vector3(width / 2, height / 2, depth / 2)).applyMatrix4(mesh.matrixWorld)
    box.halfSize.subScalar(TOLERANCE / 2)
    if (Math.min(box.halfSize.x, box.halfSize.y, box.halfSize.z) > 0) found.push(box)
  }
  return found
}

/** Every pair that overlaps at this moment. */
function clashes(stage: Stage, time: number, gaze = elsewhere): string[] {
  bear.apply(poseAt(time, defaultSettings, stage.held, { ...stage, notice: gaze.now }), stage, time, 0)
  bear.group.updateMatrixWorld(true)
  const seen = new Map([...things.keys()].map((name) => [name, boxes(name)]))
  return apart
    .filter(([a, b]) => seen.get(a)!.some((one) => seen.get(b)!.some((other) => one.intersectsOBB(other))))
    .map(([a, b]) => `${a} and ${b}`)
}

it.each(acts)('nothing overlaps while doing: %s', (act) => {
  const found = new Set<string>()
  for (let time = 0; time < 20; time += FRAME) for (const clash of clashes(settled(act), time)) found.add(clash)
  expect([...found]).toEqual([])
})

const changes = acts.flatMap((from) => acts.filter((to) => to !== from).map((to) => [from, to] as const))

it.each(changes)('nothing overlaps while changing from %s to %s', (from, to) => {
  const found = new Set<string>()
  for (const start of [0, 2.3, 7.1]) {
    let stage = settled(from)
    for (let passed = 0; passed < (to === 'lift' || to === 'greet' || from === 'mope' ? 5.5 : 3.5); passed += FRAME) {
      stage = step(stage, to, FRAME)
      for (const clash of clashes(stage, start + passed)) found.add(`${clash} at ${passed.toFixed(1)}s`)
    }
    expect({ ...stage, sat: 0 }).toEqual(settled(to))
  }
  expect([...found]).toEqual([])
})

it('nothing overlaps when he is interrupted halfway', () => {
  const found = new Set<string>()
  let stage = settled('typing')
  let time = 0
  // Someone running the pointer up and down the list, at an awkward pace.
  for (const [act, seconds] of [
    ['guitar', 0.4],
    ['phone', 0.5],
    ['typing', 0.3],
    ['wave', 0.9],
    ['guitar', 1.1],
    ['typing', 0.45],
    ['guitar', 1.3],
    ['wave', 0.2],
    ['phone', 1],
    ['lift', 1.7],
    ['guitar', 0.8],
    ['lift', 4.5],
    ['typing', 2],
    ['mope', 1.1],
    ['guitar', 1.9],
    ['mope', 2.4],
    ['typing', 0.7],
    ['mope', 0.5],
    ['typing', 3],
  ] as const) {
    for (let passed = 0; passed < seconds; passed += FRAME) {
      stage = step(stage, act, FRAME)
      time += FRAME
      for (const clash of clashes(stage, time)) found.add(`${clash} on the way to ${act}`)
    }
  }
  expect([...found]).toEqual([])
})

it.each(['sorry', 'by himself'])('nothing overlaps while Marmot walks out and comes back: %s', (how) => {
  const found = new Set<string>()
  let stage = settled('typing')
  let marmot: Marmot = { ...asleep, temper: 3, since: 1 }
  let gaze = elsewhere
  let time = 0
  const play = (until: Marmot['doing']) => {
    for (let passed = 0; marmot.doing !== until && passed < 200; passed += FRAME) {
      marmot = pass(marmot, FRAME, way, false)
      gaze = follow(gaze, noticed(marmot).look, FRAME)
      stage = step(stage, bearMust(marmot, stage.lid > 0) ?? 'typing', FRAME)
      time += FRAME
      // Nothing happens for most of the time he's away or sulking.
      if ((marmot.doing === 'away' && marmot.time > 30) || (marmot.doing === 'sulking' && marmot.time > 1)) {
        marmot = pass(marmot, 1, way, false)
        continue
      }
      cat.apply(marmotAt(marmot, time, way))
      cat.group.updateMatrixWorld(true)
      for (const clash of clashes(stage, time, gaze)) found.add(`${clash} while ${marmot.doing} at ${marmot.time.toFixed(1)}s`)
    }
    expect(marmot.doing).toBe(until)
  }
  marmot = disturb(marmot)
  play('away')
  if (how === 'sorry') {
    marmot = disturb(marmot)
    play('sulking')
  }
  play('sleeping')
  // He may still have been wiping his eyes when Marmot came in.
  for (let passed = 0; passed < 6; passed += FRAME) stage = step(stage, 'typing', FRAME)
  expect(stage).toEqual(settled('typing'))
  expect([...found]).toEqual([])
})

it('nothing overlaps while he wipes his tears, also when Marmot comes back in the middle of it', () => {
  const found = new Set<string>()
  const watch = (stage: Stage, time: number, gaze = elsewhere) => {
    const when = `after ${stage.sat.toFixed(1)}s, with his paws ${stage.held.mope.toFixed(1)} together`
    for (const clash of clashes(stage, time, gaze)) found.add(`${clash} ${when}`)
    // His forearm passes close to his face. His shoulder may touch his chin, where nobody sees it.
    const forearm = boxes('left arm')[1]!
    if (wipeAt(stage.sat).amount > 0 && boxes('head').some((head) => forearm.intersectsOBB(head))) {
      found.add(`left forearm and head ${when}`)
    }
  }
  let stage = settled('mope')
  for (let time = 0; time < 24; time += FRAME) watch((stage = step(stage, 'mope', FRAME)), time)
  for (const sat of [6, 7, 7.6, 8.2, 8.8, 9.5, 10]) {
    let marmot = disturb({ ...asleep, doing: 'away', time: 20 })
    let gaze = elsewhere
    stage = { ...settled('mope'), sat }
    for (let passed = 0; passed < 11; passed += FRAME) {
      marmot = pass(marmot, FRAME, way, false)
      gaze = follow(gaze, noticed(marmot).look, FRAME)
      stage = step(stage, bearMust(marmot, stage.lid > 0) ?? 'typing', FRAME)
      watch(stage, passed, gaze)
    }
    expect(stage).toEqual(settled('typing'))
  }
  expect([...found]).toEqual([])
})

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
    for (let passed = 0; passed < 4; passed += 1 / 40) measure((stage = step(stage, to, 1 / 40)), passed)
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
  for (let passed = 0; passed < 3; passed += FRAME) {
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
    for (let passed = 0; passed < 3; passed += 1 / 60) {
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
