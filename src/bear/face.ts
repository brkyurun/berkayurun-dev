// His "c:" face in fine pixels: two beady eyes and a small smile, like a "c" on its back.

import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { FINE } from './blocks'

/** How far the face floats in front of the head, so the two never flicker. */
const LIFT = 0.006

export interface Face {
  group: Group
  /** 1 is open, 0 is shut. */
  setEyes(open: number): void
  /** An even number of fine pixels, from one side of the smile to the other. */
  setSmile(width: number): void
}

/** `front` is how far forward the flat front of his head is. */
export function createFace(front: number): Face {
  const ink = new MeshBasicMaterial({ color: '#2a1a14' })
  const square = new PlaneGeometry(1, 1)
  const group = new Group()
  group.position.z = front + LIFT

  /** A rectangle in fine pixels, from its left and bottom edges. The middle of the face is 0, 0. */
  const mark = (parent: Group, left: number, bottom: number, width: number, height: number) => {
    const mesh = new Mesh(square, ink)
    mesh.position.set((left + width / 2) * FINE, (bottom + height / 2) * FINE, 0)
    mesh.scale.set(width * FINE, height * FINE, 1)
    parent.add(mesh)
    return mesh
  }

  const eyes = [mark(group, -7, 1, 2, 2), mark(group, 5, 1, 2, 2)]
  const smile = new Group()
  group.add(smile)

  return {
    group,
    setEyes(open) {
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
