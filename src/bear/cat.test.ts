import { expect, it } from 'vitest'
import { arrive, asleep, bearMust, disturb, dreaming, lasts, marmotAt, noticed, pass, sendOff, type CatPose, type Doing, type Marmot } from './marmot'

const poses = Array.from({ length: 120 * 33 }, (_, i) => dreaming(i / 120))

it('mostly just sleeps', () => {
  const twitching = poses.filter((pose) => pose.tip > 0 || pose.ear > 0).length / poses.length
  expect(twitching).toBeGreaterThan(0.03)
  expect(twitching).toBeLessThan(0.2)
})

it('never jumps from one frame to the next', () => {
  for (let i = 1; i < poses.length; i++) {
    expect(Math.abs(poses[i]!.breath - poses[i - 1]!.breath)).toBeLessThan(0.02)
    expect(Math.abs(poses[i]!.tip - poses[i - 1]!.tip)).toBeLessThan(0.06)
    expect(Math.abs(poses[i]!.ear - poses[i - 1]!.ear)).toBeLessThan(0.16)
  }
})

const way = { peek: 2.2, gone: 3.1 }
const wait = (cat: Marmot, seconds: number) => {
  for (let passed = 0; passed < seconds; passed += 0.05) cat = pass(cat, 0.05, way, false)
  return cat
}
const press = (cat: Marmot, times: number) => {
  for (let i = 0; i < times; i++) cat = wait(disturb(cat), 0.5)
  return cat
}

it('gets more annoyed every time, and leaves the fourth time', () => {
  expect([1, 2, 3].map((times) => press(asleep, times).temper)).toEqual([1, 2, 3])
  expect(press(asleep, 3).doing).toBe('sleeping')
  expect(press(asleep, 4).doing).toBe('leaving')
})

it('forgets about it when left alone', () => {
  const cat = wait(press(asleep, 3), 21)
  expect(cat.temper).toBe(0)
  expect(marmotAt(cat, 0, way).eyes).toEqual([0, 0])
})

it('takes a double click for one', () => {
  expect(disturb(disturb(asleep)).temper).toBe(1)
})

it('comes back after an apology, or by himself in the end', () => {
  const away = wait(press(asleep, 4), 16)
  expect(away.doing).toBe('away')
  expect(noticed(away).sad).toBe(true)
  const sulking = wait(disturb(away), 12)
  expect(sulking.doing).toBe('sulking')
  expect(noticed(sulking).sad).toBe(false)
  expect(wait(sulking, 30)).toMatchObject({ doing: 'sleeping', temper: 0 })
  expect(wait(away, 130)).toMatchObject({ doing: 'sleeping', temper: 0 })
})

it('opens one eye while the bear says hello, a little late', () => {
  let cat = asleep
  const eye = () => marmotAt(cat, 0, way).eyes[1]
  cat = pass(cat, 0.3, way, true)
  expect(eye()).toBe(0)
  for (let i = 0; i < 6; i++) cat = pass(cat, 0.1, way, true)
  expect(eye()).toBe(1)
  expect(marmotAt(wait(cat, 2), 0, way).eyes[1]).toBe(0)
})

it('is where he was going when nobody watches him walk', () => {
  const cat = (doing: Doing): Marmot => ({ ...asleep, doing })
  expect(['leaving', 'sorry', 'strolling', 'forgiving', 'away'].map((doing) => arrive(cat(doing as Doing)).doing)).toEqual([
    'away',
    'sulking',
    'sleeping',
    'sleeping',
    'away',
  ])
})

it.each(['leaving', 'sorry', 'strolling', 'forgiving'] as const)('moves smoothly while %s, and ends where the next thing starts', (doing) => {
  const frame = 1 / 120
  const end = lasts(doing, way)
  const at = (time: number): CatPose => marmotAt({ ...asleep, doing, time }, 0, way)
  const parts = ['far', 'yaw', 'face', 'up', 'stretch', 'steps', 'stride', 'lift', 'ears'] as const
  for (let time = frame; time < end; time += frame) {
    for (const part of parts) {
      expect(Math.abs(at(time)[part] - at(time - frame)[part]), `${part} at ${time.toFixed(2)}`).toBeLessThan(0.06)
    }
  }
  const after = marmotAt(arrive({ ...asleep, doing }), 0, way)
  const last = at(end - 1e-6)
  if (after.hidden) return expect(last.far).toBeCloseTo(way.gone, 1)
  for (const part of ['far', 'yaw', 'face', 'up'] as const) expect(last[part], part).toBeCloseTo(after[part], 1)
})

it('leaves the bear with no heart for anything until he comes back in', () => {
  const at = (doing: Doing, time: number, moping = true) => bearMust({ ...asleep, doing, time }, moping)
  expect(at('leaving', 3, false)).toBe('typing')
  expect(at('away', 1, false)).toBe('typing')
  expect(at('away', 60)).toBe('mope')
  expect(at('sorry', 1)).toBe('mope')
  // An apology that comes before he had even shut his laptop.
  expect(at('sorry', 1, false)).toBe('typing')
  expect(at('sorry', 5)).toBeUndefined()
  expect(at('sulking', 0)).toBeUndefined()
})

it('can be sent off without three warnings, but only from his spot', () => {
  expect(sendOff(asleep).doing).toBe('leaving')
  expect(wait(sendOff(asleep), 16).doing).toBe('away')
  for (const doing of ['leaving', 'away', 'sorry', 'sulking', 'forgiving', 'strolling'] as const) {
    const cat = { ...asleep, doing, time: 1 }
    expect(sendOff(cat)).toBe(cat)
  }
})
