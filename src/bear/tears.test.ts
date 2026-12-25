import { expect, it } from 'vitest'
import { tearsAt, wipeAt } from './tears'

const times = Array.from({ length: 120 * 110 }, (_, i) => i / 120)

it('wipes his eyes every 10 to 12 seconds', () => {
  const starts = times.filter((time) => time > 0 && wipeAt(time).amount > 0 && wipeAt(time - 1 / 120).amount === 0)
  expect(starts.length).toBe(10)
  for (let i = 1; i < starts.length; i++) {
    expect(starts[i]! - starts[i - 1]!).toBeGreaterThan(10)
    expect(starts[i]! - starts[i - 1]!).toBeLessThan(12)
  }
})

it('only loses a tear to his paw', () => {
  for (let i = 1; i < times.length; i++) {
    const before = tearsAt(times[i - 1]!)
    const now = tearsAt(times[i]!)
    for (const side of [0, 1] as const) {
      if (now.run[side] >= before.run[side]) continue
      const { amount, across } = wipeAt(times[i]!)
      expect(amount).toBeGreaterThan(0.9)
      expect(Math.sign(across)).toBe(side === 0 ? -1 : 1)
    }
  }
})

it('moves his paw smoothly', () => {
  for (let i = 1; i < times.length; i++) {
    const before = wipeAt(times[i - 1]!)
    const now = wipeAt(times[i]!)
    expect(Math.abs(now.amount - before.amount)).toBeLessThan(0.02)
    if (now.amount > 0) expect(Math.abs(now.across - before.across)).toBeLessThan(0.02)
  }
})
