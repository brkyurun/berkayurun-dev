// The room around him: the window on the wall, the desk lamp and its light, and his bottle.
// The wall itself is the page's own background, so there's no edge between him and the text.

import {
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
} from 'three'
import { block, FINE, paint } from './blocks'
import type { Guests, Outside } from './outside'
import { DESK } from './places'
import { createShaker } from './shaker'
import { createView, VIEW } from './view'

/** How far behind him the wall is. */
export const WALL = -1.3
const WINDOW = { x: 0.62, y: 3.12 }
/** Where the bulb is, just under the shade. It's further forward than his face, so it lights it. */
const BULB = { x: -0.82, y: 2.66, z: 1 }

function createWindow() {
  const wood = paint('#f4ecdd', 'plain')
  const width = VIEW.width * FINE
  const height = VIEW.height * FINE
  const group = new Group()
  group.position.set(WINDOW.x, WINDOW.y, WALL)
  const view = createView()
  view.group.position.z = 0.01
  group.add(
    view.group,
    block(wood, [width + 0.2, 0.1, 0.12], [0, height / 2 + 0.05, 0.06]),
    block(wood, [0.1, height, 0.12], [-width / 2 - 0.05, 0, 0.06]),
    block(wood, [0.1, height, 0.12], [width / 2 + 0.05, 0, 0.06]),
    block(wood, [0.06, height, 0.06], [0, 0, 0.05]),
    block(wood, [width, 0.06, 0.06], [0, 0, 0.05]),
    // The sill sticks out a little further.
    block(wood, [width + 0.4, 0.1, 0.26], [0, -height / 2 - 0.05, 0.13]),
  )
  return { group, view }
}

/** A soft round glow, bright in the middle. */
function glowPicture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128)
  // Fades like real light does, quickly at first and then slowly.
  for (let i = 0; i <= 10; i++) gradient.addColorStop(i / 10, `rgba(255, 190, 110, ${(1 - i / 10) ** 2.2})`)
  context.fillStyle = gradient
  context.fillRect(0, 0, 256, 256)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function createLamp() {
  const metal = paint('#e2a63f', 'plain')
  const shade = paint('#e2a63f', 'plain')
  shade.emissive.set('#ff8f2e')
  const bulb = new MeshBasicMaterial({ color: '#fff0cf' })
  const group = new Group()
  // Only the lamp itself, without its light, so it can be found and pressed.
  const stand = new Group()
  stand.name = 'lamp'
  const { x, y, z } = BULB
  stand.add(
    block(metal, [0.32, 0.06, 0.32], [x - 0.2, DESK + 0.03, z]),
    block(metal, [0.06, y - DESK + 0.24, 0.06], [x - 0.24, (DESK + y + 0.24) / 2, z]),
    block(metal, [0.3, 0.06, 0.06], [x - 0.12, y + 0.24, z]),
    block(shade, [0.24, 0.08, 0.24], [x, y + 0.17, z]),
    block(shade, [0.36, 0.12, 0.36], [x, y + 0.08, z]),
  )
  const glass = block(bulb, [0.2, 0.06, 0.2], [x, y, z])
  glass.castShadow = false
  stand.add(glass)

  const light = new PointLight('#ffb871', 0, 9, 1.4)
  light.position.set(x, y - 0.06, z)
  const glow = new MeshBasicMaterial({ map: glowPicture(), transparent: true, depthWrite: false })
  const halo = new Mesh(new PlaneGeometry(6.4, 6.4), glow)
  halo.position.set(x - 0.1, y - 0.1, WALL + 0.004)
  halo.renderOrder = -30
  group.add(stand, light, halo)

  const off = new Color('#cfc6b4')
  const on = new Color('#fff0cf')
  const metalByDay = metal.color.clone()
  // The stand is so close to the bulb that its true colour would burn out.
  const metalLit = new Color('#5d431c')
  return {
    group,
    shine(amount: number) {
      light.intensity = amount * 4
      glow.opacity = amount * 0.5
      halo.visible = amount > 0
      bulb.color.lerpColors(off, on, amount)
      metal.color.lerpColors(metalByDay, metalLit, amount)
      shade.emissiveIntensity = amount * 0.4
    },
  }
}

export interface Room {
  group: Group
  /** `night` runs from 0 (day) to 1 (night). */
  apply(time: number, night: number, outside: Outside, guests: Guests): void
}

export function createRoom(): Room {
  const group = new Group()
  const { group: window, view } = createWindow()
  const lamp = createLamp()
  group.add(window, lamp.group, createShaker())
  return {
    group,
    apply(time, night, outside, guests) {
      view.apply(time, night, outside, guests)
      // The lamp comes on in the second half of the change, once it's getting dark.
      lamp.shine(Math.max(0, night * 2 - 1))
    },
  }
}
