import { describe, expect, it } from 'vitest'
import { fresh, isDue, judge, levels, sharpnessFor, type Pace } from './quality'

/** Pictures a second on a screen that refreshes this often. */
function pictures(refresh: number): number {
  let last = 0
  let count = 0
  for (let i = 1; i <= refresh * 10; i++) {
    const now = (i * 1000) / refresh
    if (!isDue(now - last)) continue
    last = now
    count++
  }
  return count / 10
}

const watch = (pace: Pace, passed: number, seconds: number) => {
  for (let time = 0; time < seconds * 1000; time += passed) pace = judge(pace, passed)
  return pace
}

describe('how often it draws', () => {
  it.each([
    [30, 30],
    [60, 60],
    [90, 90],
    [120, 60],
    [144, 72],
  ])('a screen of %i a second gets %i', (refresh, expected) => {
    expect(pictures(refresh)).toBeCloseTo(expected, 0)
  })
})

describe('stepping down', () => {
  it('never happens on a device that keeps up', () => {
    for (const passed of [11, 16.7, 20]) expect(watch(fresh(), passed, 60).level).toBe(0)
  })

  it('happens within three seconds on one that does not', () => {
    for (const passed of [30, 50, 100, 200]) {
      expect(watch(fresh(), passed, 1).level).toBe(0)
      expect(watch(fresh(), passed, 3).level).toBe(1)
    }
  })

  it('goes on to the last step and stays there', () => {
    const slowest = watch(fresh(), 60, 60)
    expect(slowest.level).toBe(levels.length - 1)
    expect(watch(slowest, 16.7, 60).level).toBe(levels.length - 1)
  })

  it('takes no notice of a hiccup, or of a page that was out of sight', () => {
    let pace = fresh()
    for (let i = 0; i < 3000; i++) pace = judge(pace, i % 10 === 0 ? 80 : i % 200 === 1 ? 5000 : 16.7)
    expect(pace.level).toBe(0)
  })
})

describe('sharpness', () => {
  it('is what the screen has, up to twice the page', () => {
    expect(sharpnessFor(0, 1, 1280, 800)).toBe(1)
    expect(sharpnessFor(0, 2, 1440, 900)).toBe(2)
    expect(sharpnessFor(0, 3, 390, 700)).toBe(2)
  })

  it('never draws more than a 4K screen has, or less than one pixel for each of the page', () => {
    const ratio = sharpnessFor(0, 2, 2560, 1440)
    expect(ratio * ratio * 2560 * 1440).toBeCloseTo(3840 * 2160, -1)
    expect(sharpnessFor(2, 2, 6000, 3000)).toBe(1)
  })

  it('only ever goes down with each step', () => {
    for (let i = 1; i < levels.length; i++) {
      for (const part of ['sharpness', 'shadow', 'blur'] as const) {
        expect(levels[i]![part]).toBeLessThanOrEqual(levels[i - 1]![part])
      }
      expect(levels[i]!.every).toBeGreaterThanOrEqual(levels[i - 1]!.every)
    }
  })
})
