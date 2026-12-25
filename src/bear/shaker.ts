// A bottle of Mooscle Water. The look is a nod to the kelp shakes in SpongeBob, whose bottles happen to be
// shaped like a dumbbell. The name on the label is ours.

import { CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { block, paint } from './blocks'
import { SHAKER } from './places'

/** Only the letters it needs, drawn by hand. */
const LETTERS: Record<string, string[]> = {
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  S: ['###', '#..', '###', '..#', '###'],
  C: ['###', '#..', '#..', '#..', '###'],
  L: ['#..', '#..', '#..', '#..', '###'],
  E: ['###', '#..', '##.', '#..', '###'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  A: ['###', '#.#', '###', '#.#', '#.#'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
}
const LABEL = { width: 33, height: 17 }
/** The label is drawn this much larger than its pixels, so the letters stay even when they're shown small. */
const SHARPNESS = 12

function labelPicture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = LABEL.width * SHARPNESS
  canvas.height = LABEL.height * SHARPNESS
  const context = canvas.getContext('2d')!
  context.scale(SHARPNESS, SHARPNESS)
  context.fillStyle = '#ffec6e'
  context.fillRect(0, 0, LABEL.width, LABEL.height)
  context.fillStyle = '#d8232a'
  ;['MOOSCLE', 'WATER'].forEach((word, line) => {
    const letters = [...word].map((letter) => LETTERS[letter]!)
    const width = letters.reduce((total, rows) => total + rows[0]!.length + 1, -1)
    let left = Math.floor((LABEL.width - width) / 2)
    for (const rows of letters) {
      rows.forEach((row, y) =>
        [...row].forEach((dot, x) => {
          if (dot === '#') context.fillRect(left + x, 3 + line * 6 + y, 1, 1)
        }),
      )
      left += rows[0]!.length + 1
    }
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  // We see it from the side.
  texture.anisotropy = 8
  return texture
}

export function createShaker(): Group {
  const green = paint('#b4ec4f', 'plain')
  const yellow = paint('#ffec6e', 'plain')
  const group = new Group()
  group.name = 'shaker'
  group.position.set(...SHAKER)
  // The label faces us.
  group.rotation.y = 0.4

  // Two round bulbs, built up in layers. Each layer is two crossed blocks, which cuts its corners off.
  const layers = [
    [0.28, 0.04],
    [0.38, 0.06],
    [0.44, 0.12],
    [0.38, 0.06],
    [0.28, 0.04],
  ] as const
  for (const bottom of [0, 0.49]) {
    let y = bottom
    for (const [width, height] of layers) {
      const cut = width * 0.7
      group.add(
        block(green, [width, height, cut], [0, y + height / 2, 0]),
        block(green, [cut, height, width], [0, y + height / 2, 0]),
      )
      y += height
    }
  }
  group.add(
    block(yellow, [0.29, 0.2, 0.29], [0, 0.405, 0]),
    block(yellow, [0.3, 0.06, 0.3], [0, 0.84, 0]),
    block(yellow, [0.04, 0.24, 0.04], [0.02, 0.99, 0]),
  )
  const label = new Mesh(new PlaneGeometry(0.29, 0.15), new MeshLambertMaterial({ map: labelPicture() }))
  label.position.set(0, 0.405, 0.1465)
  label.receiveShadow = true
  group.add(label)
  return group
}
