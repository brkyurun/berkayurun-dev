// For the tests: the whole room without a picture, and a way to find things that cut through each other in it.

import { Mesh, Object3D, Vector3, type BoxGeometry } from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { beforeAll, expect } from 'vitest'
import { createCat, type Cat } from './cat'
import { asleep, elsewhere, marmotAt } from './marmot'
import { createBear, type BearModel } from './model'
import { poseAt, type Act } from './motion'
import { createRoom } from './room'
import { defaultSettings } from './settings'
import type { Stage } from './stage'

/** Overlaps smaller than this can't be seen. */
const TOLERANCE = 0.012
export const FRAME = 1 / 120
export const acts: Act[] = ['typing', 'guitar', 'phone', 'wave', 'lift', 'greet', 'mope']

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

export let bear: BearModel
export let cat: Cat
export const way = { peek: 2.2, gone: 3.1 }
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

export function boxes(name: string): OBB[] {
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

/** Puts him in the pose of this moment. */
export function pose(stage: Stage, time: number, gaze = elsewhere): void {
  bear.apply(poseAt(time, defaultSettings, stage.held, { ...stage, notice: gaze.now }), stage, time, 0)
  bear.group.updateMatrixWorld(true)
}

/** Whether two boxes overlap. Most are nowhere near each other, which is much quicker to see. */
function touch(one: OBB, other: OBB): boolean {
  const reach = one.halfSize.length() + other.halfSize.length()
  return one.center.distanceToSquared(other.center) < reach * reach && one.intersectsOBB(other)
}

/** Every pair that overlaps at this moment. */
export function clashes(stage: Stage, time: number, gaze = elsewhere): string[] {
  pose(stage, time, gaze)
  const seen = new Map([...things.keys()].map((name) => [name, boxes(name)]))
  return apart
    .filter(([a, b]) => seen.get(a)!.some((one) => seen.get(b)!.some((other) => touch(one, other))))
    .map(([a, b]) => `${a} and ${b}`)
}

export const changes = acts.flatMap((from) => acts.filter((to) => to !== from).map((to) => [from, to] as const))
