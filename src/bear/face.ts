// His "c:" face in fine pixels: two beady eyes and a small smile, like a "c" on its back.

import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { FINE } from './blocks'
import type { Tears } from './tears'

/** How far the face floats in front of the head, so the two never flicker. */
const LIFT = 0.006

export interface Face {
  group: Group
  /** 1 is open, 0 is shut. */
  setEyes(open: number): void
  /** An even number of fine pixels, from one side of the smile to the other. */
  setSmile(width: number): void
  /** Turns his smile upside down: ":c". */
  setSad(sad: boolean): void
  setTears(tears: Tears): void
}

/** `front` is how far forward the flat front of his head is. */
export function createFace(front: number): Face {
  const ink = new MeshBasicMaterial({ color: '#2a1a14' })
  const square = new PlaneGeometry(1, 1)
  const group = new Group()
  group.position.z = front + LIFT

  /** A rectangle in fine pixels, from its left and bottom edges. The middle of the face is 0, 0. */
  const mark = (parent: Group, left: number, bottom: number, width: number, height: number, color = ink) => {
    const mesh = new Mesh(square, color)
    mesh.position.set((left + width / 2) * FINE, (bottom + height / 2) * FINE, 0)
    mesh.scale.set(width * FINE, height * FINE, 1)
    parent.add(mesh)
    return mesh
  }

  const eyes = [mark(group, -7, 1, 2, 2), mark(group, 5, 1, 2, 2)]
  const water = new MeshBasicMaterial({ color: '#8fd3f2' })
  const shine = new MeshBasicMaterial({ color: '#f4fbff' })
  const wet = [-7, 5].map((left, side) => {
    // The pool under the eye, a glint in it, and the tear, which runs down the outside.
    const pool = mark(group, left, 0, 2, 1, water)
    const glint = mark(group, left + 0.2, 2, 0.8, 0.8, shine)
    const tear = mark(group, side === 0 ? left : left + 1, 0, 1, 1.4, water)
    for (const part of [pool, glint, tear]) part.position.z = 0.003
    return { pool, glint, tear }
  })
  let shut = false
  const smile = new Group()
  group.add(smile)

  return {
    group,
    setTears({ full, run }) {
      wet.forEach(({ pool, glint, tear }, side) => {
        const amount = full[side]!
        // It rises from below, over the lower part of the eye.
        pool.visible = amount > 0.05
        pool.scale.y = (0.4 + amount * 0.9) * FINE
        pool.position.y = (0.4 + amount * 0.45) * FINE
        glint.visible = amount > 0.5 && !shut
        tear.visible = run[side]! > 0.02
        tear.position.y = (0.3 - run[side]! * 2.2) * FINE
      })
    },
    setSad(sad) {
      smile.scale.y = sad ? -1 : 1
      // Flipped around its own middle, so it stays where it was.
      smile.position.y = sad ? -6 * FINE : 0
    },
    setEyes(open) {
      shut = open < 0.7
      for (const eye of eyes) eye.scale.y = Math.max(0.6, open * 2) * FINE
    },
    setSmile(width) {
      smile.clear()
      const half = width / 2
      // The bottom is a pixel shorter at each end, which rounds the corners.
      mark(smile, 1 - half, -5, width - 2, 2)
      for (const left of [-half, half - 2]) mark(smile, left, -4, 2, 3)
    },
  }
}
