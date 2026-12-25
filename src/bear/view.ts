// The picture seen through the window, drawn in fine pixels: sky, sun, moon, stars, clouds, hills.

import {
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import { FINE, speckle } from './blocks'

/** The size of the view in fine pixels. */
export const VIEW = { width: 40, height: 36 }
/** Clouds are drawn on a longer strip, so they take a while to come round again. */
const CLOUD_STRIP = 96
const CLOUD_PIXELS_PER_SECOND = 0.7
/** How far the sun and moon travel to be fully out of sight. */
const SET = 32

type Pixel = string | null

/** Draws a small picture, one pixel at a time, from the bottom left. */
function picture(width: number, height: number, pixel: (x: number, y: number) => Pixel): DataTexture {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = pixel(x, y)
      if (!color) continue
      const value = parseInt(color.slice(1), 16)
      data.set([value >> 16, (value >> 8) & 255, value & 255, 255], (y * width + x) * 4)
    }
  }
  const texture = new DataTexture(data, width, height)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping
  texture.needsUpdate = true
  return texture
}

/** Bands of colour from the bottom up, with ragged edges between them. */
function bands(colors: string[]): (x: number, y: number) => string {
  return (x, y) => {
    const place = ((y + (speckle(x, y) < 0.35 ? 1 : 0)) / VIEW.height) * colors.length
    return colors[Math.min(colors.length - 1, Math.floor(place))]!
  }
}

function disc(centreX: number, centreY: number, radius: number, x: number, y: number): boolean {
  return (x + 0.5 - centreX) ** 2 + (y + 0.5 - centreY) ** 2 < radius ** 2
}

const sunny = (x: number, y: number): Pixel =>
  disc(29, 27, 3.6, x, y) ? '#fff3c4' : disc(29, 27, 5, x, y) ? '#ffe39a' : null

const moonlit = (x: number, y: number): Pixel => {
  if (!disc(29, 27, 4, x, y)) return null
  return disc(26.5, 27, 3.6, x, y) ? null : '#fbf3d5'
}

/** Every star belongs to one of two groups, which twinkle in turn. */
const stars =
  (group: number) =>
  (x: number, y: number): Pixel => {
    const chance = speckle(x * 3.1 + 7, y * 1.7 + 3)
    if (chance > 0.034 || y < 12 || disc(29, 27, 6.5, x, y)) return null
    return Math.floor(chance * 1000) % 2 === group ? (chance < 0.012 ? '#ffffff' : '#aebbe8') : null
  }

const cloudy = (x: number, y: number): Pixel => {
  for (const [left, bottom, length] of [
    [4, 24, 13],
    [38, 17, 10],
    [66, 28, 15],
  ] as const) {
    const along = x - left
    if (y === bottom && along >= 0 && along < length) return '#e3eef7'
    if (y === bottom + 1 && along >= 1 && along < length - 1) return '#ffffff'
    if (y === bottom + 2 && along >= 3 && along < length - 4) return '#ffffff'
  }
  return null
}

const hilly = (x: number, y: number): Pixel => {
  const near = 6 + Math.round(2.4 * Math.sin(x * 0.17 + 0.6))
  const far = 11 + Math.round(2.6 * Math.sin(x * 0.13 + 3.4))
  if (y < near) return y === near - 1 ? '#8fc873' : '#74b25f'
  if (y < far) return y === far - 1 ? '#a9d49a' : '#93c48c'
  return null
}

export interface View {
  group: Group
  /** `night` runs from 0 (day) to 1 (night). */
  apply(time: number, night: number): void
}

export function createView(): View {
  const group = new Group()
  const shape = new PlaneGeometry(VIEW.width * FINE, VIEW.height * FINE)
  let order = 0
  const layer = (map: DataTexture) => {
    const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    const mesh = new Mesh(shape, material)
    // All layers lie on the same glass, so they're drawn strictly in this order.
    mesh.position.z = order * 0.0005
    mesh.renderOrder = -20 + order++
    group.add(mesh)
    return material
  }

  layer(picture(VIEW.width, VIEW.height, bands(['#d9effa', '#c3e5f7', '#a8d8f3', '#8ecaee', '#79bde8'])))
  const dark = layer(picture(VIEW.width, VIEW.height, bands(['#33406f', '#27325f', '#1d274f', '#161e42', '#111836'])))
  const starry = [layer(picture(VIEW.width, VIEW.height, stars(0))), layer(picture(VIEW.width, VIEW.height, stars(1)))]
  const sun = layer(picture(VIEW.width, VIEW.height, sunny))
  const moon = layer(picture(VIEW.width, VIEW.height, moonlit))
  const cloudStrip = picture(CLOUD_STRIP, VIEW.height, cloudy)
  cloudStrip.wrapS = RepeatWrapping
  cloudStrip.repeat.x = VIEW.width / CLOUD_STRIP
  const clouds = layer(cloudStrip)
  const hills = layer(picture(VIEW.width, VIEW.height, hilly))

  const white = new Color('#ffffff')
  const nightHills = new Color('#33456b')
  const nightClouds = new Color('#5a6796')
  /** Moves a picture down by whole pixels. */
  const sink = (material: MeshBasicMaterial, amount: number) => {
    material.map!.offset.y = Math.round(amount * SET) / VIEW.height
  }

  return {
    group,
    apply(time, night) {
      dark.opacity = night
      starry.forEach((material, i) => {
        material.opacity = night * (0.72 + 0.28 * Math.sin(time * 1.1 + i * Math.PI))
      })
      sink(sun, night)
      sink(moon, 1 - night)
      cloudStrip.offset.x = Math.floor(time * CLOUD_PIXELS_PER_SECOND) / CLOUD_STRIP
      clouds.opacity = 1 - night * 0.65
      clouds.color.lerpColors(white, nightClouds, night)
      hills.color.lerpColors(white, nightHills, night)
    },
  }
}
