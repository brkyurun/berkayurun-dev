// Finds things that cut through each other, at every moment and while he changes from one thing to another.

import { Mesh, Object3D, Vector3, type BoxGeometry } from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { beforeAll, expect, it } from 'vitest'
import { createCat } from './cat'
import { createBear, type BearModel } from './model'
import { poseAt, type Act } from './motion'
import { createRoom } from './room'
import { defaultSettings } from './settings'
import { settled, step, type Stage } from './stage'

/** Overlaps smaller than this can't be seen. */
const TOLERANCE = 0.012
const FRAME = 1 / 120
const acts: Act[] = ['typing', 'guitar', 'phone', 'wave', 'lift', 'greet']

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
  ['shaker', 'laptop'],
  ['shaker', 'guitar'],
  ['shaker', 'right arm'],
  ['right arm', 'chair'],
  ['cat', 'desk'],
  ['cat', 'chair'],
  ['cat', 'legs'],
  ['right paw', 'head'],
  ['left paw', 'head'],
] as const

let bear: BearModel
const things = new Map<string, Mesh[]>()

beforeAll(() => {
  // The pictures don't matter here, only the shapes, so drawing does nothing.
  const pen = new Proxy({}, { get: () => () => pen, set: () => true })
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } })
  bear = createBear()
  const all = new Object3D()
  all.add(bear.group, createRoom().group, createCat().group)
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
function clashes(stage: Stage, time: number): string[] {
  bear.apply(poseAt(time, defaultSettings, stage.held, stage), stage, time, 0)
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
    for (let passed = 0; passed < (to === 'lift' || to === 'greet' ? 5 : 2.5); passed += FRAME) {
      stage = step(stage, to, FRAME)
      for (const clash of clashes(stage, start + passed)) found.add(`${clash} at ${passed.toFixed(1)}s`)
    }
    expect(stage).toEqual(settled(to))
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
  ] as const) {
    for (let passed = 0; passed < seconds; passed += FRAME) {
      stage = step(stage, act, FRAME)
      time += FRAME
      for (const clash of clashes(stage, time)) found.add(`${clash} on the way to ${act}`)
    }
  }
  expect([...found]).toEqual([])
})
