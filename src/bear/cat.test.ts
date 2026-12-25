import { expect, it } from 'vitest'
import { catAt } from './cat'

const poses = Array.from({ length: 120 * 33 }, (_, i) => catAt(i / 120))

it('mostly just sleeps', () => {
  const twitching = poses.filter((pose) => pose.tail > 0 || pose.ear > 0).length / poses.length
  expect(twitching).toBeGreaterThan(0.03)
  expect(twitching).toBeLessThan(0.2)
})

it('never jumps from one frame to the next', () => {
  for (let i = 1; i < poses.length; i++) {
    expect(Math.abs(poses[i]!.breath - poses[i - 1]!.breath)).toBeLessThan(0.02)
    expect(Math.abs(poses[i]!.tail - poses[i - 1]!.tail)).toBeLessThan(0.06)
    expect(Math.abs(poses[i]!.ear - poses[i - 1]!.ear)).toBeLessThan(0.16)
  }
})
