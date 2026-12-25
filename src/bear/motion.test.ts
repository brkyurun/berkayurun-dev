import { describe, expect, it } from 'vitest'
import { burst, FOOT_REACH, FOOT_REST, KEYS, only, poseAt, typing, type Act, type Pose } from './motion'
import { defaultSettings } from './settings'
import { settled, step as change, type Stage } from './stage'

const step = 1 / 120
const times = Array.from({ length: 180 / step }, (_, i) => i * step)
const poses = times.map((time) => poseAt(time, defaultSettings))
const all: Act[] = ['typing', 'guitar', 'phone', 'wave', 'lift', 'greet', 'mope']

/** How far a paw moves between two poses. */
const moved = (a: Pose, b: Pose, paw: 'leftPaw' | 'rightPaw') =>
  Math.hypot(...a[paw].map((value, i) => value - b[paw][i]!))

describe('feet', () => {
  it('stay within their range', () => {
    for (const { leftFoot, rightFoot } of poses) {
      expect(Math.abs(leftFoot - FOOT_REST)).toBeLessThanOrEqual(FOOT_REACH + 1e-9)
      expect(Math.abs(rightFoot - FOOT_REST)).toBeLessThanOrEqual(FOOT_REACH + 1e-9)
    }
  })

  it('are out of step, but never exact opposites', () => {
    const apart = poses.map((pose) => Math.abs(pose.leftFoot - pose.rightFoot))
    expect(Math.max(...apart)).toBeGreaterThan(FOOT_REACH * 0.5)
    expect(Math.max(...apart)).toBeLessThan(FOOT_REACH * 1.8)
  })

  it('hang still when the swing is turned down to nothing', () => {
    const pose = poseAt(12.3, { ...defaultSettings, footSwing: 0 })
    expect(pose.leftFoot).toBe(FOOT_REST)
    expect(pose.rightFoot).toBe(FOOT_REST)
  })
})

describe('typing', () => {
  it('has a real pause between bursts', () => {
    for (let slot = 0; slot < 200; slot++) {
      expect(burst(slot + 1).start - burst(slot).end).toBeGreaterThan(0.4)
    }
  })

  it('has bursts of different lengths', () => {
    const lengths = Array.from({ length: 30 }, (_, slot) => burst(slot).end - burst(slot).start)
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(1)
  })

  it('rests both paws on the keys during a pause', () => {
    times.forEach((time, i) => {
      if (typing(time) > 0) return
      expect(poses[i]!.leftPaw).toEqual([-KEYS.x, KEYS.y, KEYS.z])
      expect(poses[i]!.rightPaw).toEqual([KEYS.x, KEYS.y, KEYS.z])
    })
  })

  it('uses both paws', () => {
    expect(poses.some((pose) => pose.leftPaw[1] > KEYS.y + 0.07)).toBe(true)
    expect(poses.some((pose) => pose.rightPaw[1] > KEYS.y + 0.07)).toBe(true)
  })
})

describe('blinking', () => {
  it('is short and occasional', () => {
    const shut = poses.filter((pose) => pose.eyes < 0.5).length / poses.length
    expect(shut).toBeGreaterThan(0.01)
    expect(shut).toBeLessThan(0.06)
  })
})

it.each(all)('never jumps from one frame to the next while doing: %s', (act) => {
  const seen = times.slice(0, 60 / step).map((time) => poseAt(time, defaultSettings, only(act)))
  for (let i = 1; i < seen.length; i++) {
    const now = seen[i]!
    const before = seen[i - 1]!
    expect(Math.abs(now.leftFoot - before.leftFoot)).toBeLessThan(0.02)
    expect(Math.abs(now.rightFoot - before.rightFoot)).toBeLessThan(0.02)
    expect(Math.abs(now.headTilt - before.headTilt)).toBeLessThan(0.01)
    expect(Math.abs(now.headNod - before.headNod)).toBeLessThan(0.01)
    expect(moved(now, before, 'leftPaw')).toBeLessThan(0.035)
    expect(moved(now, before, 'rightPaw')).toBeLessThan(0.035)
  }
})

it.each(all)('never changes when he is still: %s', (act) => {
  const settings = { ...defaultSettings, still: true }
  expect(poseAt(0, settings, only(act))).toEqual(poseAt(123.4, settings, only(act)))
  expect(poseAt(0, settings, only(act)).eyes).toBe(1)
})

it('is halfway between two things when he is halfway through changing', () => {
  // His left paw goes straight from the keys to the desk when he waves. For other things it takes a detour.
  const typingPose = poseAt(3, defaultSettings, only('typing'))
  const wavingPose = poseAt(3, defaultSettings, only('wave'))
  const between = poseAt(3, defaultSettings, { ...only('typing'), typing: 0.5, wave: 0.5 })
  between.leftPaw.forEach((value, i) => {
    expect(value).toBeCloseTo((typingPose.leftPaw[i]! + wavingPose.leftPaw[i]!) / 2)
  })
})

it('has his elbow round the guitar before his paw gets there', () => {
  const reaching = poseAt(3, defaultSettings, { ...only('guitar'), guitar: 0.8 })
  expect(reaching.leftArm).toEqual(poseAt(3, defaultSettings, only('guitar')).leftArm)
})

it('keeps his other paw on the keys while he says hello or lifts', () => {
  for (const act of ['greet', 'lift'] as const) {
    let stage = settled('typing')
    for (let passed = 0; passed < 9; passed += step) {
      stage = change(stage, act, step)
      const [, y, z] = poseAt(3, defaultSettings, stage.held, stage).leftPaw
      expect(y).toBeGreaterThanOrEqual(KEYS.y - 1e-9)
      expect(z).toBeCloseTo(KEYS.z)
    }
  }
})

describe('saying hello', () => {
  /** Runs the whole thing, frame by frame. */
  const run = (seconds: number, doing: Act, from: Stage) => {
    const stages: Stage[] = []
    let stage = from
    for (let passed = 0; passed < seconds; passed += step) stages.push((stage = change(stage, doing, step)))
    return stages
  }
  const arriving = run(4.15, 'greet', settled('typing'))
  const leaving = run(3.5, 'typing', arriving.at(-1)!)

  it('turns first, and only then waves', () => {
    const waves = arriving.findIndex((stage) => stage.held.greet > 0)
    expect(waves).toBeGreaterThan(0)
    expect(arriving[waves]!.greeting).toBe(1)
    expect(arriving.at(-1)).toEqual(settled('greet'))
  })

  it('lowers his paw before he turns back to work', () => {
    const turns = leaving.findIndex((stage) => stage.greeting < 1)
    expect(leaving[turns]!.held.greet).toBe(0)
    expect(leaving.at(-1)).toEqual(settled('typing'))
  })

  it('moves his head smoothly the whole time', () => {
    const turn = [...arriving, ...leaving].map((stage) => poseAt(3, defaultSettings, stage.held, stage).headTurn)
    for (let i = 1; i < turn.length; i++) expect(Math.abs(turn[i]! - turn[i - 1]!)).toBeLessThan(0.012)
  })
})
