// What's on the laptop: his code while he types, and a small moving picture for each project.

import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three'
import { MESSAGE, STRUM, type Act } from './motion'

const WIDTH = 64
const HEIGHT = 32
const FRAMES_PER_SECOND = 10

type Box = (color: string, x: number, y: number, width: number, height: number) => void

/** Lines of code, each a few coloured words long. */
const CODE = [
  [0, 12, 8],
  [4, 9, 15],
  [4, 18, 6],
  [8, 7, 7],
  [8, 14, 10],
  [4, 5, 9],
  [0, 3, 0],
]
function code(box: Box, time: number): void {
  box('#262b3a', 0, 0, WIDTH, HEIGHT)
  const written = (time * 14) % 150
  let before = 0
  CODE.forEach(([indent = 0, first = 0, second = 0], line) => {
    const y = 3 + line * 4
    const show = Math.min(first + second, Math.max(0, written - before))
    box('#e2a63f', 4 + indent, y, Math.min(first, show), 2)
    box('#7fd0b0', 5 + indent + first, y, Math.max(0, show - first), 2)
    before += first + second
  })
}

/** A guitar neck with a scale on it, played one note at a time. */
const NOTES = [
  [0, 0],
  [2, 0],
  [0, 1],
  [2, 1],
  [3, 1],
  [0, 2],
  [2, 2],
  [0, 3],
  [2, 3],
  [3, 3],
  [1, 4],
  [3, 4],
  [0, 5],
  [2, 5],
] as const
function grooveTools(box: Box, time: number): void {
  box('#f3ecdc', 0, 0, WIDTH, HEIGHT)
  box('#6b4a33', 3, 3, 58, 26)
  for (let fret = 0; fret <= 4; fret++) box('#cbb591', 3 + fret * 14, 3, fret === 0 ? 2 : 1, 26)
  for (let string = 0; string < 6; string++) box('#e8d9b8', 3, 5 + string * 4, 58, 1)
  const playing = Math.floor((time / STRUM) * 2) % NOTES.length
  NOTES.forEach(([fret, string], i) => {
    // The lowest string is at the bottom, as in tab.
    const x = 9 + fret * 14
    const y = 24 - string * 4
    const root = i === 0 || i === 6 || i === 13
    if (i === playing) box('#ffffff', x - 1, y - 1, 5, 5)
    box(root ? '#e2a63f' : '#4fae8b', x, y, 3, 3)
  })
}

/** Messages sliding in, newest at the top. */
function relay(box: Box, time: number): void {
  box('#cfdcf0', 0, 0, WIDTH, HEIGHT)
  const count = Math.floor(time / MESSAGE)
  const since = time % MESSAGE
  const arriving = Math.min(1, since / 0.35)
  for (let i = 0; i < 4; i++) {
    const y = Math.round(3 + (i - 1 + arriving) * 10)
    const even = (count - i + 100) % 2 === 0
    box('#ffffff', 5, y, 54, 8)
    box(even ? '#2f7fd6' : '#6a5fc4', 7, y + 2, 4, 4)
    box('#3b4a66', 14, y + 2, even ? 17 : 23, 1)
    box('#a3b1c9', 14, y + 5, even ? 38 : 31, 1)
  }
}

/** The bear at his desk, with a tiny laptop of his own. */
function website(box: Box, time: number): void {
  box('#d9e7dd', 0, 0, WIDTH, HEIGHT)
  // Words on the left.
  box('#12332a', 4, 5, 17, 3)
  box('#7d988c', 4, 11, 20, 1)
  box('#7d988c', 4, 14, 16, 1)
  box('#7d988c', 4, 20, 18, 1)
  box('#7d988c', 4, 23, 13, 1)
  // The window.
  box('#f4ecdd', 45, 2, 16, 13)
  box('#8ecaee', 46, 3, 14, 11)
  box('#74b25f', 46, 11, 14, 3)
  box('#fff3c4', 55, 4, 3, 3)
  box('#f4ecdd', 52, 3, 1, 11)
  // Him, nodding along.
  const nod = Math.floor(time * 2.5) % 2
  box('#a86d42', 37, 18, 9, 6)
  box('#c98a58', 35, 5 + nod, 3, 3)
  box('#c98a58', 45, 5 + nod, 3, 3)
  box('#c98a58', 35, 7 + nod, 13, 11)
  box('#2a1a14', 38, 11 + nod, 1, 1)
  box('#2a1a14', 44, 11 + nod, 1, 1)
  box('#2a1a14', 39, 13 + nod, 1, 1)
  box('#2a1a14', 43, 13 + nod, 1, 1)
  box('#2a1a14', 40, 14 + nod, 3, 1)
  // His desk and laptop.
  box('#dcbb91', 30, 22, 25, 2)
  box('#d2af84', 32, 24, 1, 7)
  box('#d2af84', 52, 24, 1, 7)
  box('#e9e4da', 37, 17, 9, 5)
  box(nod ? '#e2a63f' : '#7fd0b0', 41, 19, 1, 1)
}

const pictures: Record<Act, (box: Box, time: number) => void> = {
  typing: code,
  // He only pretends to work, so the laptop still shows his code.
  lift: code,
  greet: code,
  // Shut, so nobody sees it.
  mope: code,
  guitar: grooveTools,
  phone: relay,
  wave: website,
}

export function createScreen() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  const box: Box = (color, x, y, width, height) => {
    context.fillStyle = color
    context.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height))
  }
  let drawn = ''
  return {
    texture,
    show(act: Act, time: number) {
      const frame = Math.floor(time * FRAMES_PER_SECOND)
      if (drawn === act + frame) return
      drawn = act + frame
      pictures[act](box, frame / FRAMES_PER_SECOND)
      texture.needsUpdate = true
    },
  }
}
