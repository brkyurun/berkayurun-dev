// Puts the bear and his room on the page: camera, light, resizing, pausing and cleaning up.

import {
  Box3,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  VSMShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { createCat } from './cat'
import { arrive, asleep, bearMust, disturb, elsewhere, follow, marmotAt, noticed, pass, sendOff, type Marmot, type Way } from './marmot'
import { createBear } from './model'
import { poseAt, type Act } from './motion'
import { attend, guestsAt, outsideAt, type Asked, type Guest, type Outside } from './outside'
import { onHisWay } from './places'
import { fresh, isDue, judge, levels, sharpnessFor } from './quality'
import { createRoom, WALL } from './room'
import { defaultSettings, type BearSettings } from './settings'
import { settled, step } from './stage'

const FIELD_OF_VIEW = 22
/** The middle of the scene, and how much room it needs around that. */
const CENTRE = new Vector3(0.25, 1.95, 0)
const ROOM = { halfWidth: 1.98, halfHeight: 2.42 }
/** The colour of a low sun. */
const GOLD = new Color('#ffb27a')
/** Milliseconds between looks at the clock and the calendar. */
const MINUTE = 60_000
/** Milliseconds between checks on Marmot while nothing moves. */
const SECOND = 1000
/** Seconds for day to turn into night, or back. */
const DUSK = 1.45

interface Mood {
  color: Color
  /** What light from below looks like. Only the sky has this. */
  ground?: Color
  intensity: number
}
const mood = (color: string, intensity: number, ground?: string): Mood => ({
  color: new Color(color),
  intensity,
  ground: ground ? new Color(ground) : undefined,
})
const moods = {
  sky: [mood('#fffaf2', 1.9, '#d8b699'), mood('#8d98d0', 1, '#6b5560')],
  sun: [mood('#fff1dc', 1.9), mood('#a9bcff', 0.7)],
  fill: [mood('#ffe3cf', 0.7), mood('#ffb98c', 0.75)],
} as const

type Pressable = 'bear' | 'lamp' | 'cat'

export interface BearScene {
  settings: Readonly<BearSettings>
  change(next: Partial<BearSettings>): void
  /** Changes what he's doing. */
  act(next: Act): void
  /** Presses Marmot, or the spot where he used to be. How he takes it depends on how often he's been pressed. */
  disturbCat(): void
  /** Marmot walks out, without three warnings first. */
  sendCatOff(): void
  /** Something turns up outside the window, as soon as the light is right for it. */
  invite(guest: Guest): void
  /** Hears about it whenever something turns up outside or leaves again, asked for or not. */
  onGuest(listener: (guest: Guest, here: boolean) => void): void
  /** Hears about it whenever Marmot starts something else or his patience changes, and once right away. */
  onMarmot(listener: (marmot: Marmot) => void): void
  /** Lays an element over the bear, the lamp or the cat, wherever they are on the page, so each can be pressed. */
  cover(thing: Pressable, element: HTMLElement): void
  /** Draws one exact moment, in seconds. Used for checking. */
  drawAt(time: number): void
  /** What he's drawn on. Its picture only lasts until the browser next paints. */
  canvas: HTMLCanvasElement
  stop(): void
}

/** Hands back the graphics memory of everything in the scene. */
function clear(scene: Scene): void {
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    object.material.map?.dispose()
    object.material.dispose()
  })
}

/**
 * Draws into all of `container`, with the bear filling `stage`, which is somewhere inside it.
 * That lets light and shadow run on behind the text.
 */
export function startBear(container: HTMLElement, stage: HTMLElement, start: Partial<BearSettings> = {}): BearScene {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = VSMShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.domElement.setAttribute('aria-hidden', 'true')
  container.append(renderer.domElement)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 60)
  const bear = createBear()
  scene.add(bear.group)

  const room = createRoom()
  const cat = createCat()
  scene.add(room.group, cat.group)

  const sky = new HemisphereLight()
  // The main light comes from the front, so his face is never in shade. At night it's the moon.
  const sun = new DirectionalLight()
  sun.position.set(-2.2, 10, 4.6)
  sun.target.position.copy(CENTRE)
  sun.castShadow = true
  sun.shadow.normalBias = 0.04
  // Any weaker, and a faint line shows where the wall meets the floor.
  sun.shadow.bias = -0.004
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 })
  // A faint light from beside us, so the side in shade keeps its colour.
  const fill = new DirectionalLight()
  fill.position.set(4, 2.5, 8)
  scene.add(sky, sun, sun.target, fill)

  // The floor and wall are invisible except where a shadow falls on them.
  const shade = new ShadowMaterial()
  const floor = new Mesh(new PlaneGeometry(30, 14), shade)
  floor.rotation.x = -Math.PI / 2
  floor.position.z = WALL + 7
  const wall = new Mesh(new PlaneGeometry(30, 14), shade)
  wall.position.set(0, 7, WALL)
  for (const surface of [floor, wall]) {
    surface.receiveShadow = true
    surface.renderOrder = -40
    scene.add(surface)
  }

  const settings: BearSettings = { ...defaultSettings, ...start }
  const dark = matchMedia('(prefers-color-scheme: dark)')

  let time = 0
  let last = 0
  let pace = fresh()
  /** Pictures drawn since the shadows were. */
  let sinceShadows = 0
  let frame = 0
  let inView = true
  /** 0 is day, 1 is night. */
  let night = 0
  let doing: Act = 'typing'
  let acting = settled(doing)
  let outside: Outside = outsideAt(new Date())
  /** Every visit starts at a different moment outside, so who sees the bird, or anything rarer, is up to luck. */
  let luck = Math.random() * 20_000
  let marmot: Marmot = asleep
  let way: Way = { peek: 2, gone: 3 }
  let gaze = elsewhere
  /** He sulks a little to the side of where he sleeps, and his pressable area goes with him. */
  let moved = false
  let hear: (marmot: Marmot) => void = () => {}
  let asked: Asked | null = null
  const here = new Set<Guest>()
  let greetGuest: (guest: Guest, here: boolean) => void = () => {}
  /** The light outside as it's drawn. It turns golden gradually, also when somebody asks for a sunset. */
  let sunlight = outside

  const isStill = () => settings.still
  const isNight = () => (settings.time === 'auto' ? dark.matches : settings.time === 'night')

  const light = (lamp: DirectionalLight | HemisphereLight, [day, dusk]: readonly [Mood, Mood], amount: number) => {
    lamp.color.lerpColors(day.color, dusk.color, amount)
    lamp.intensity = day.intensity + (dusk.intensity - day.intensity) * amount
    if (lamp instanceof HemisphereLight) lamp.groundColor.lerpColors(day.ground!, dusk.ground!, amount)
  }

  const covers = new Map<HTMLElement, { thing: Pressable; box: Box3 }>()
  /** The space something takes up right now. */
  const around = (thing: Pressable) => {
    const box = new Box3()
    const parts = thing === 'bear' ? ['head', 'body', 'legs'] : [thing]
    for (const name of parts) box.expandByObject(scene.getObjectByName(name)!)
    return box
  }

  const draw = () => {
    const still = isStill()
    // Slow at both ends, like a sunset.
    const amount = night * night * (3 - 2 * night)
    light(sky, moods.sky, amount)
    light(sun, moods.sun, amount)
    light(fill, moods.fill, amount)
    // A low sun warms the whole room a little.
    const warmth = sunlight.golden * (1 - amount)
    sun.color.lerp(GOLD, warmth * 0.6)
    sky.color.lerp(GOLD, warmth * 0.25)
    shade.opacity = 0.17 + amount * 0.2
    const guests = guestsAt(time + luck, amount, asked, still)
    // Outside, everything just stops where it is.
    room.apply(time + luck, amount, sunlight, guests)
    for (const guest of ['bird', 'star', 'ufo'] as const) {
      if (here.has(guest) === (guests[guest] !== null)) continue
      if (guests[guest] === null) here.delete(guest)
      else here.add(guest)
      greetGuest(guest, here.has(guest))
    }
    cat.apply(marmotAt(marmot, still ? 0 : time, way))
    const what = still ? acting : { ...acting, notice: gaze.now }
    bear.apply(poseAt(time, { ...settings, still }, acting.held, what), acting, still ? 0 : time, amount)
    bear.setSad(noticed(marmot).sad)
    // A single picture always gets its own shadows.
    if (!frame || ++sinceShadows >= levels[level()]!.every) {
      sinceShadows = 0
      renderer.shadowMap.needsUpdate = true
    }
    renderer.render(scene, camera)
    if (moved) {
      moved = false
      for (const [element, { thing }] of covers) if (thing === 'cat') covers.set(element, { thing, box: around(thing) })
      placeCovers()
    }
  }

  const setMarmot = (next: Marmot) => {
    const news = next.doing !== marmot.doing || next.temper !== marmot.temper
    marmot = next
    if (!news) return
    moved = marmot.doing === 'sleeping' || marmot.doing === 'sulking'
    hear(marmot)
  }

  /** One gold goes before the other comes: a sunrise never turns straight into a sunset. */
  const turnLight = (from: Outside, to: Outside, amount: number): Outside => {
    const goal = from.morning === to.morning ? to.golden : 0
    const golden = goal > from.golden ? Math.min(goal, from.golden + amount) : Math.max(goal, from.golden - amount)
    return { season: to.season, golden, morning: golden === 0 ? to.morning : from.morning }
  }

  /** What he's asked to do, unless Marmot has left. Then nothing else matters. */
  const wanted = () => bearMust(marmot, acting.lid > 0) ?? doing

  const tick = (now: number) => {
    if (!isDue(now - last)) {
      frame = requestAnimationFrame(tick)
      return
    }
    const before = level()
    pace = judge(pace, now - last)
    if (level() !== before) applyQuality()
    // A long gap means the page was busy. Carry on from here rather than leaping ahead.
    const passed = Math.min((now - last) / 1000, 0.1)
    time += passed
    night = isNight() ? Math.min(1, night + passed / DUSK) : Math.max(0, night - passed / DUSK)
    setMarmot(pass(marmot, passed, way, acting.held.greet > 0.5))
    acting = step(acting, wanted(), passed)
    gaze = follow(gaze, noticed(marmot).look, passed)
    sunlight = turnLight(sunlight, outside, passed / DUSK)
    if (asked) asked = attend(asked, passed, night, false)
    last = now
    draw()
    frame = requestAnimationFrame(tick)
  }

  /** Checks the clock and the calendar. */
  const lookOutside = () => {
    const now = new Date()
    if (settings.hour >= 0) now.setHours(0, settings.hour * 60)
    outside = outsideAt(now, settings.season === 'auto' ? undefined : settings.season)
    if (!frame) draw()
  }
  const clock = window.setInterval(lookOutside, MINUTE)

  /** While nothing moves, Marmot still calms down and comes back. He just does it between two pictures. */
  const catClock = window.setInterval(() => {
    if (frame) return
    setMarmot(arrive(pass(marmot, SECOND / 1000, way, false)))
    acting = settled(wanted())
    if (asked) asked = attend(asked, SECOND / 1000, night, isStill())
    if (!document.hidden && inView) draw()
  }, SECOND)

  /** Skips to the end of any change under way. */
  const settle = () => {
    night = isNight() ? 1 : 0
    sunlight = outside
    setMarmot(arrive(marmot))
    acting = settled(wanted())
    gaze = elsewhere
  }

  const update = () => {
    cancelAnimationFrame(frame)
    frame = 0
    const moving = !isStill() && !document.hidden && inView
    if (!moving) settle()
    draw()
    if (!moving) return
    last = performance.now()
    pace = fresh(pace.level)
    frame = requestAnimationFrame(tick)
  }

  /** Keeps the pressable areas over what they belong to. */
  const placeCovers = () => {
    const whole = container.getBoundingClientRect()
    const part = stage.getBoundingClientRect()
    camera.updateMatrixWorld()
    for (const [element, { box }] of covers) {
      const across: number[] = []
      const down: number[] = []
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const point = new Vector3(x, y, z).project(camera)
            across.push(whole.left - part.left + ((point.x + 1) / 2) * whole.width)
            down.push(whole.top - part.top + ((1 - point.y) / 2) * whole.height)
          }
        }
      }
      const left = Math.min(...across)
      const top = Math.min(...down)
      Object.assign(element.style, {
        left: `${left}px`,
        top: `${top}px`,
        width: `${Math.max(...across) - left}px`,
        height: `${Math.max(...down) - top}px`,
      })
      // From its middle to the edge of the page, so a label can stay inside it.
      const middle = (left + Math.max(...across)) / 2
      element.style.setProperty('--space', `${Math.max(0, part.width - middle - 10)}px`)
    }
  }

  /** Finds how far Marmot has to walk to leave the picture, which depends on how wide the page is. */
  const measureWay = () => {
    camera.updateMatrixWorld()
    const shown = (far: number) => new Vector3(...onHisWay(far)).project(camera).x < 1
    let edge = 0
    while (edge < 14 && shown(edge)) edge += 0.05
    way = { peek: Math.max(0.3, edge + 0.12), gone: edge + 0.95 }
  }

  const frameHim = () => {
    const { clientWidth: width, clientHeight: height } = container
    if (width === 0 || height === 0) return
    const whole = container.getBoundingClientRect()
    const part = stage.getBoundingClientRect()
    const slope = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / height
    const distance = Math.max(ROOM.halfHeight / (slope * part.height), ROOM.halfWidth / (slope * part.width)) + 1.2
    const angle = (settings.angle * Math.PI) / 180
    const above = (settings.height * Math.PI) / 180
    camera.position
      .set(Math.sin(angle) * Math.cos(above), Math.sin(above), Math.cos(angle) * Math.cos(above))
      .multiplyScalar(distance)
      .add(CENTRE)
    camera.lookAt(CENTRE)
    // Slides the picture so its middle lands in the middle of the stage.
    const right = part.left + part.width / 2 - (whole.left + width / 2)
    const down = part.top + part.height / 2 - (whole.top + height / 2)
    camera.aspect = width / height
    camera.setViewOffset(width, height, -right, -down, width, height)
    placeCovers()
    measureWay()
  }

  const level = () => (settings.quality >= 0 ? settings.quality : pace.level)
  const applyQuality = () => {
    const { shadow, blur } = levels[level()]!
    if (sun.shadow.mapSize.x !== shadow) {
      sun.shadow.mapSize.set(shadow, shadow)
      // As soft as before, on a smaller picture.
      sun.shadow.radius = (9 * shadow) / 1024
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapPass?.dispose()
      sun.shadow.mapPass = null
    }
    sun.shadow.blurSamples = blur
    const { clientWidth: width, clientHeight: height } = container
    if (width === 0 || height === 0) return
    renderer.setPixelRatio(sharpnessFor(level(), devicePixelRatio, width, height))
    renderer.setSize(width, height)
  }

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = container
    if (width === 0 || height === 0) return
    applyQuality()
    frameHim()
    draw()
  }

  const watchSize = new ResizeObserver(resize)
  const watchView = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? true
    update()
  })

  night = isNight() ? 1 : 0
  bear.adjust(settings)
  resize()
  update()
  watchSize.observe(container)
  watchSize.observe(stage)
  watchView.observe(stage)
  dark.addEventListener('change', update)
  document.addEventListener('visibilitychange', update)

  return {
    settings,
    canvas: renderer.domElement,
    change(next) {
      Object.assign(settings, next)
      // Whoever was still on the way doesn't come if the light turns out wrong after all.
      if (asked && isNight() === (asked.guest === 'bird')) asked = null
      bear.adjust(settings)
      if ('quality' in next) applyQuality()
      frameHim()
      lookOutside()
      update()
    },
    act(next) {
      doing = next
      // While he's moving, the next frame picks this up.
      if (!frame) update()
    },
    disturbCat() {
      // While nothing moves, his clock only ticks once a second, which is too slow to tell a double click.
      setMarmot(frame ? disturb(marmot) : arrive(disturb({ ...marmot, since: 1 })))
      if (!frame) acting = settled(wanted())
      if (!frame) draw()
    },
    sendCatOff() {
      setMarmot(frame ? sendOff(marmot) : arrive(sendOff(marmot)))
      if (!frame) acting = settled(wanted())
      if (!frame) draw()
    },
    invite(guest) {
      if (asked?.guest === guest) return
      asked = { guest, since: 0 }
      if (!frame) draw()
    },
    onGuest(listener) {
      greetGuest = listener
    },
    onMarmot(listener) {
      hear = listener
      hear(marmot)
    },
    cover(thing, element) {
      covers.set(element, { thing, box: around(thing) })
      placeCovers()
    },
    drawAt(moment) {
      cancelAnimationFrame(frame)
      frame = 0
      time = moment
      luck = 0
      settle()
      draw()
    },
    stop() {
      cancelAnimationFrame(frame)
      clearInterval(clock)
      clearInterval(catClock)
      watchSize.disconnect()
      watchView.disconnect()
      dark.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
      clear(scene)
      sun.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
