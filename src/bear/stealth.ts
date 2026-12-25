// His guitar: a black Stealth, after the one Chuck Schuldiner played in Death. A tribute, drawn from scratch in blocks.
// The neck points along x. Everything is measured from the middle of the neck, near the bridge.

import { Group, type Material } from 'three'
import { block, FINE, paint } from './blocks'
import { GUITAR } from './places'

/** One square of the body, which is as big as a pixel of his face once the guitar has its size. The head needs finer ones. */
const SQUARE = FINE / GUITAR.size
const THICK = 0.08

/** Four wings: two long ones at the back, and two horns around the neck. */
const body = [
  '###........................',
  '.#####.....................',
  '..######...................',
  '...######..................',
  '....#######................',
  '.....########..............',
  '......##########..#####....',
  '.......################....',
  '........##############.....',
  '........##############.....',
  '........##############.....',
  '.........#############.....',
  '........##############.....',
  '........##############.....',
  '........##############.....',
  '.......################....',
  '.......######.....#######..',
  '......#####.........######.',
  '.....####..............####',
]
/** Pointed, and leaning back. All the tuners sit along its lower edge. */
const head = [
  '........####...',
  '......#########',
  '....##########.',
  '..##########...',
  '###########....',
  '#########......',
  '#######........',
  '#####..........',
  '####...........',
]

/** Blocks for a pattern, as few as possible. Squares with nothing above them catch the light. */
function fromPattern(rows: readonly string[], size: number, left: number, top: number, depth: number, dull: Material, shine: Material) {
  const at = (row: number, column: number) => rows[row]?.[column] === '#'
  const kind = (row: number, column: number) =>
    !at(row, column) ? '' : at(row - 1, column) ? 'dull' : 'shine'
  const taken = rows.map((row) => [...row].map(() => false))
  const blocks = []
  for (let row = 0; row < rows.length; row++) {
    for (let column = 0; column < rows[row]!.length; column++) {
      const what = kind(row, column)
      if (!what || taken[row]![column]) continue
      const same = (r: number, c: number) => kind(r, c) === what && !taken[r]![c]
      let width = 1
      while (same(row, column + width)) width++
      let height = 1
      while (Array.from({ length: width }, (_, i) => i).every((i) => same(row + height, column + i))) height++
      for (let r = row; r < row + height; r++) taken[r]!.fill(true, column, column + width)
      blocks.push(
        block(what === 'dull' ? dull : shine, [width * size, height * size, depth], [
          left + (column + width / 2) * size,
          top - (row + height / 2) * size,
          0,
        ]),
      )
    }
  }
  return blocks
}

export function createStealth(): Group {
  const black = paint('#1c1c21', 'plain')
  const shine = paint('#4b4d58', 'plain')
  const ebony = paint('#2b2522', 'plain')
  const pearl = paint('#f1efe6', 'plain')
  const chrome = paint('#cfd2da', 'plain')
  const group = new Group()
  const small = SQUARE / 1.75
  group.add(
    ...fromPattern(body, SQUARE, -18 * SQUARE, 11 * SQUARE, THICK, black, shine),
    ...fromPattern(head, small, 0.862, 0.098, 0.045, black, shine),
    // One pickup, the bridge and one knob. He never needed more.
    block(shine, [0.075, 0.13, 0.012], [-0.065, 0, THICK / 2 + 0.004]),
    block(ebony, [0.045, 0.1, 0.012], [-0.065, 0, THICK / 2 + 0.009]),
    block(chrome, [0.035, 0.15, 0.025], [-0.15, 0, THICK / 2 + 0.01]),
    block(chrome, [0.035, 0.035, 0.03], [-0.125, -0.115, THICK / 2 + 0.012]),
    // The neck, with a pearl nut at its end.
    block(ebony, [0.78, 0.082, 0.05], [0.485, 0, 0.033]),
    block(pearl, [0.014, 0.086, 0.054], [0.876, 0, 0.033]),
  )
  // Diamonds, closer together towards the body.
  for (const x of [0.2, 0.265, 0.34, 0.43, 0.53, 0.65, 0.79]) {
    const diamond = block(pearl, [0.026, 0.026, 0.008], [x, 0, 0.0585])
    diamond.rotation.z = Math.PI / 4
    group.add(diamond)
  }
  for (const across of [-0.022, 0.022]) {
    group.add(block(chrome, [1.02, 0.005, 0.004], [0.36, across, 0.064]))
  }
  // Six tuners in a row along the lower edge of the head.
  for (let i = 0; i < 6; i++) group.add(block(chrome, [0.018, 0.034, 0.024], [0.915 + i * 0.027, -0.085 + i * 0.0225, 0.02]))
  return group
}
