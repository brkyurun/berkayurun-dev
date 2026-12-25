import { describe, expect, it } from 'vitest'
import { burst, FOOT_REACH, FOOT_REST, KEYS, only, poseAt, typing, type Act, type Pose } from './motion'
import { defaultSettings } from './settings'

const step = 1 / 120
const times = Array.from({ length: 180 / step }, (_, i) => i * step)
const poses = times.map((time) => poseAt(time, defaultSettings))
const all: Act[] = ['typing', 'guitar', 'phone', 'wave', 'lift']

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

it('bends his elbow before his paw reaches the guitar, and never otherwise', () => {
  const reaching = poseAt(3, defaultSettings, { ...only('guitar'), guitar: 0.7 })
  expect(reaching.leftElbow.amount).toBe(1)
  for (const act of ['typing', 'phone', 'wave'] as const) {
    expect(poseAt(3, defaultSettings, only(act)).leftElbow.amount).toBe(0)
  }
})
