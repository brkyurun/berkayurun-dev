// The picture seen through the window, drawn in fine pixels, one layer behind another:
// sky, sun, moon and stars, clouds, hills, whatever is falling, and now and then a visitor.

import {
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
import { bird, shootingStar, ufo, type Outside, type Season } from './outside'

/** The size of the view in fine pixels. */
export const VIEW = { width: 40, height: 36 }
/** Clouds are drawn on a longer strip, so they take a while to come round again. */
const CLOUD_STRIP = 96
const CLOUD_PIXELS_PER_SECOND = 0.7
/** How far the sun and moon travel to be fully out of sight, and how low the sun is when the light is golden. */
const SET = 32
const LOW = 14

type Pixel = string | null
type Drawing = (x: number, y: number) => Pixel

/** Draws a small picture, one pixel at a time, from the bottom left. */
function picture(pixel: Drawing, width = VIEW.width, height = VIEW.height): DataTexture {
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
  texture.needsUpdate = true
  return texture
}

/** Draws from rows of letters, top row first. Dots and spaces are left empty. */
function sprite(rows: string[], colors: Record<string, string>, left: number, bottom: number): Drawing {
  return (x, y) => colors[rows[rows.length - 1 - (y - bottom)]?.[x - left] ?? '.'] ?? null
}

/** Bands of colour from the bottom up, with ragged edges between them. */
function bands(colors: string[]): Drawing {
  return (x, y) => {
    const place = ((y + (speckle(x, y) < 0.35 ? 1 : 0)) / VIEW.height) * colors.length
    return colors[Math.min(colors.length - 1, Math.floor(place))]!
  }
}

function disc(centreX: number, centreY: number, radius: number, x: number, y: number): boolean {
  return (x + 0.5 - centreX) ** 2 + (y + 0.5 - centreY) ** 2 < radius ** 2
}

const sunny: Drawing = (x, y) => (disc(29, 27, 3.6, x, y) ? '#fff3c4' : disc(29, 27, 5, x, y) ? '#ffe39a' : null)

const moonlit: Drawing = (x, y) => {
  if (!disc(29, 27, 4, x, y)) return null
  return disc(26.5, 27, 3.6, x, y) ? null : '#fbf3d5'
}

/** Every star belongs to one of two groups, which twinkle in turn. */
const stars =
  (group: number): Drawing =>
  (x, y) => {
    const chance = speckle(x * 3.1 + 7, y * 1.7 + 3)
    if (chance > 0.034 || y < 12 || disc(29, 27, 6.5, x, y)) return null
    return Math.floor(chance * 1000) % 2 === group ? (chance < 0.012 ? '#ffffff' : '#aebbe8') : null
  }

const cloudy: Drawing = (x, y) => {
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

interface Look {
  sky: string[]
  /** The nearer and farther hill, each with a lighter edge. */
  near: [string, string]
  far: [string, string]
  /** Light and dark parts of the treetops. Winter trees are firs with snow on them. */
  tree: [string, string]
  /** What drifts past, how thick it falls, and how fast, in pixels a second: across and down. */
  falling?: { colors: string[]; amount: number; speed: [number, number] }
}

const looks: Record<Season, Look> = {
  winter: {
    sky: ['#d3e5f2', '#b9d4e9', '#a0c4e1', '#8ab4d9', '#78a6d0'],
    near: ['#e4edf6', '#ffffff'],
    far: ['#c3d5e6', '#dce8f3'],
    tree: ['#ffffff', '#4f7a68'],
    falling: { colors: ['#ffffff'], amount: 0.034, speed: [1.1, 5] },
  },
  spring: {
    sky: ['#e2f3fa', '#cbe9f8', '#b0dcf4', '#97cff0', '#83c3ea'],
    near: ['#86c56a', '#a5da86'],
    far: ['#a5d398', '#bfe3b0'],
    tree: ['#ffc4d8', '#f29dbd'],
    falling: { colors: ['#ffc4d8', '#ffdbe7'], amount: 0.012, speed: [3, 2.2] },
  },
  summer: {
    sky: ['#d9effa', '#c3e5f7', '#a8d8f3', '#8ecaee', '#79bde8'],
    near: ['#74b25f', '#8fc873'],
    far: ['#93c48c', '#a9d49a'],
    tree: ['#5fa653', '#46883f'],
  },
  autumn: {
    sky: ['#f3ead9', '#dfe5e2', '#c3dae4', '#a9cbdf', '#93bcd8'],
    near: ['#c98f45', '#e0ab5c'],
    far: ['#c9ab6b', '#dcc185'],
    tree: ['#e2703a', '#b84a2c'],
    falling: { colors: ['#d9622f', '#e39a35', '#a8432a'], amount: 0.014, speed: [2.4, 3.2] },
  },
}

const nearHill = (x: number) => 6 + Math.round(2.4 * Math.sin(x * 0.17 + 0.6))
const farHill = (x: number) => 11 + Math.round(2.6 * Math.sin(x * 0.13 + 3.4))
const TREES = [6, 28, 36]

function hills({ near, far, tree }: Look, season: Season): Drawing {
  const [light, dark] = tree
  const shape = season === 'winter' ? ['..o..', '.o#..', '.###.', '.o##.', '#####', '..|..'] : ['.oo..', 'ooo#.', 'oo###', '.###.', '..|..']
  const trees = TREES.map((x) => sprite(shape, { o: light, '#': dark, '|': '#7a5638' }, x - 2, nearHill(x) - 1))
  return (x, y) => {
    for (const drawn of trees) {
      const color = drawn(x, y)
      if (color) return color
    }
    if (y < nearHill(x)) return y === nearHill(x) - 1 ? near[1] : near[0]
    if (y < farHill(x)) return y === farHill(x) - 1 ? far[1] : far[0]
    return null
  }
}

/** Flakes, petals or leaves. `layer` gives a second, different scatter. */
function scattered({ falling }: Look, layer: number): Drawing {
  if (!falling) return () => null
  // One flake at most in each little square, somewhere inside it, so they never clump together.
  const size = 4
  return (x, y) => {
    const column = Math.floor(x / size)
    const row = Math.floor(y / size)
    const chance = speckle(column * 7.3 + layer * 41 + 3, row * 5.9 + layer * 23 + 11)
    if (chance > falling.amount * size * size) return null
    const spot = Math.floor(speckle(column * 3.7 + layer * 13 + 29, row * 9.1 + 17) * size * size)
    if (x % size !== spot % size || y % size !== Math.floor(spot / size)) return null
    return falling.colors[Math.floor((chance / (falling.amount * size * size)) * falling.colors.length)]!
  }
}

/** Snow that has gathered in the corners of each pane. */
const drifts: Drawing = (x, y) => {
  // The bars across the middle are about a pixel wide.
  const across = x < 20 ? x : x - 20
  const up = y < 18 ? y : y - 19
  if (up < 0) return null
  const corner = Math.min(across, 19 - across)
  return up < 2.4 - corner * 0.42 || up === 0 ? '#ffffff' : null
}

const fireflies: Drawing = (x, y) => (y > 3 && y < 15 && speckle(x * 2.3 + 1, y * 4.7) < 0.014 ? '#f4ff9a' : null)

/** Where the bird lands: the bit of the sill that neither the bear nor his bottle hides. */
const VISITOR = { left: 22, bottom: 1 }
const birds = {
  rest: { w: '#f3ead9', b: '#8a6a4f', d: '#5d4635', r: '#a98a68', k: '#2a1a14', y: '#e8a53a' },
  // A robin comes in winter.
  winter: { w: '#f3ead9', b: '#7d6a5a', d: '#55483e', r: '#e0532f', k: '#2a1a14', y: '#4a3a30' },
}
const looking = {
  left: ['.bbb..', 'ykbb..', '.rrbb.', '.rrbdd', '..ww..', '..y.y.'],
  right: ['..bbb.', '..bbky', '.bbrr.', 'ddbrr.', '..ww..', '.y.y..'],
}

export interface View {
  group: Group
  /** `night` runs from 0 (day) to 1 (night). */
  apply(time: number, night: number, outside: Outside): void
}

export function createView(): View {
  const group = new Group()
  const shape = new PlaneGeometry(VIEW.width * FINE, VIEW.height * FINE)
  let order = 0
  const layer = (map: DataTexture | null) => {
    const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    const mesh = new Mesh(shape, material)
    // All layers lie on the same glass, so they're drawn strictly in this order.
    mesh.position.z = order * 0.0004
    mesh.renderOrder = -30 + order++
    group.add(mesh)
    return { mesh, material }
  }
  const blank = () => picture(() => null)

  const sky = layer(blank())
  const dawn = layer(picture(bands(['#fff1cc', '#ffdfc2', '#f9c9c9', '#d3c4e2', '#adcbec'])))
  const dusk = layer(picture(bands(['#ffd694', '#ffb483', '#f5958b', '#c487b3', '#8a87c6'])))
  const dark = layer(picture(bands(['#33406f', '#27325f', '#1d274f', '#161e42', '#111836'])))
  const starry = [layer(picture(stars(0))), layer(picture(stars(1)))]
  const streak = layer(
    picture((x, y) => (x - y === 0 && x > 14 && x < 21 ? (x < 16 ? '#ffffff' : x < 18 ? '#c9d3f5' : '#7f8cc4') : null)),
  )
  const sun = layer(picture(sunny))
  const moon = layer(picture(moonlit))
  const saucers = ['#ff5d5d', '#7dffb0'].map((lamp) =>
    layer(picture(sprite(['..ggg..', '.sssss.', 'slslsls', '.sssss.'], { g: '#9fe8ff', s: '#aab2c8', l: lamp }, 17, 16))),
  )
  const cloudStrip = picture(cloudy, CLOUD_STRIP)
  cloudStrip.wrapS = RepeatWrapping
  cloudStrip.repeat.x = VIEW.width / CLOUD_STRIP
  const clouds = layer(cloudStrip)
  const land = layer(blank())
  const glows = layer(picture(fireflies))
  const falling = [layer(blank()), layer(blank())]
  const corners = layer(picture(drifts))
  const visitors = {
    left: layer(blank()),
    right: layer(blank()),
  }

  /** Slides a picture by whole pixels, so everything stays on the same grid. */
  const slide = (material: MeshBasicMaterial, across: number, down: number) => {
    material.map!.offset.set(-Math.round(across) / VIEW.width, Math.round(down) / VIEW.height)
  }

  let drawn: Season | null = null
  const redraw = (season: Season) => {
    if (drawn === season) return
    drawn = season
    const look = looks[season]
    const replace = ({ material }: { material: MeshBasicMaterial }, drawing: Drawing) => {
      material.map?.dispose()
      material.map = picture(drawing)
      return material.map
    }
    replace(sky, bands(look.sky))
    replace(land, hills(look, season))
    falling.forEach((part, i) => {
      const map = replace(part, scattered(look, i))
      map.wrapS = map.wrapT = RepeatWrapping
      part.mesh.visible = look.falling !== undefined
    })
    corners.mesh.visible = season === 'winter'
    const feathers = season === 'winter' ? birds.winter : birds.rest
    for (const side of ['left', 'right'] as const) {
      replace(visitors[side], sprite(looking[side], feathers, VISITOR.left, VISITOR.bottom))
    }
  }

  const white = new Color('#ffffff')
  const tint = new Color()
  /** Colours a layer for the light it's in: plain by day, warm when the light is golden, blue at night. */
  const lit = (material: MeshBasicMaterial, warm: Color, cold: Color, golden: number, night: number) => {
    material.color.copy(tint.lerpColors(white, warm, golden).lerp(cold, night))
  }
  const light = {
    warmHills: new Color('#ffc6a0'),
    coldHills: new Color('#33456b'),
    warmClouds: new Color('#ffc4ae'),
    coldClouds: new Color('#5a6796'),
    warmFlakes: new Color('#ffe3d2'),
    coldFlakes: new Color('#a9b7e2'),
    lowSun: new Color('#ffbd80'),
  }

  return {
    group,
    apply(time, night, { season, golden, morning }) {
      redraw(season)
      const look = looks[season]
      dawn.material.opacity = morning ? golden : 0
      dusk.material.opacity = morning ? 0 : golden
      dark.material.opacity = night
      starry.forEach(({ material }, i) => {
        material.opacity = night * (0.72 + 0.28 * Math.sin(time * 1.1 + i * Math.PI))
      })
      slide(sun.material, 0, Math.max(night * SET, golden * LOW))
      sun.material.color.lerpColors(white, light.lowSun, golden)
      slide(moon.material, 0, (1 - night) * SET)

      cloudStrip.offset.x = Math.floor(time * CLOUD_PIXELS_PER_SECOND) / CLOUD_STRIP
      clouds.material.opacity = 1 - night * 0.65
      lit(clouds.material, light.warmClouds, light.coldClouds, golden, night)
      lit(land.material, light.warmHills, light.coldHills, golden, night)

      falling.forEach(({ material }, i) => {
        if (!look.falling) return
        const [across, down] = look.falling.speed
        // The farther layer is slower and fainter. Both sway a little on the way down.
        const near = i === 0 ? 1 : 0.6
        slide(material, time * across * near + Math.sin(time * 0.8 + i * 2) * 1.6, time * down * near)
        material.opacity = i === 0 ? 1 : 0.7
        lit(material, light.warmFlakes, light.coldFlakes, golden, night)
      })
      lit(corners.material, light.warmFlakes, light.coldFlakes, golden, night)

      glows.mesh.visible = season === 'summer' && night > 0.5
      glows.material.opacity = Math.max(0, Math.sin(time * 1.7)) * night
      slide(glows.material, Math.sin(time * 0.5) * 1.5, Math.sin(time * 0.7))

      const star = night > 0.9 ? shootingStar(time) : null
      streak.mesh.visible = star !== null
      if (star) {
        const flown = star.progress * 34
        slide(streak.material, 22 - flown, flown - 14)
        streak.material.opacity = Math.sin(star.progress * Math.PI)
      }

      const saucer = night > 0.9 ? ufo(time) : null
      saucers.forEach(({ mesh, material }, i) => {
        mesh.visible = saucer !== null && Math.floor(time * 4) % 2 === i
        if (saucer) slide(material, saucer.progress * 52 - 26, -9 + Math.sin(saucer.progress * 12) * 2)
      })

      // It keeps the day's hours, and looks one way and then the other while it's here.
      const guest = night < 0.1 ? bird(time) : null
      const side = guest && Math.floor(guest.progress * 6) % 2 === 1 ? 'right' : 'left'
      for (const key of ['left', 'right'] as const) {
        const { mesh, material } = visitors[key]
        mesh.visible = guest !== null && key === side
        if (!guest) continue
        const { progress } = guest
        const away = Math.max(0, 1 - progress / 0.06, (progress - 0.94) / 0.06)
        const hop = progress > 0.45 && progress < 0.47 ? 1 : 0
        slide(material, away * 12, -(away * 22 + hop))
      }
    },
  }
}
