// Nothing may cut through anything else on the way from one thing to another either.

import { expect, it } from 'vitest'
import { settled, step } from './stage'
import { changes, clashes, FRAME } from './testing'

it.each(changes)('nothing overlaps while changing from %s to %s', (from, to) => {
  const found = new Set<string>()
  for (const start of [0, 2.3, 7.1]) {
    let stage = settled(from)
    for (let passed = 0; passed < (from === 'mope' || to === 'mope' ? 9.5 : to === 'lift' || to === 'greet' ? 8 : 5.5); passed += FRAME) {
      stage = step(stage, to, FRAME)
      for (const clash of clashes(stage, start + passed)) found.add(`${clash} at ${passed.toFixed(1)}s`)
    }
    expect({ ...stage, sat: 0 }).toEqual(settled(to))
  }
  expect([...found]).toEqual([])
})
