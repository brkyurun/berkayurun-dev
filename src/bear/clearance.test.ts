// Nothing may cut through anything else, whatever he does.

import { expect, it } from 'vitest'
import { asleep, bearMust, disturb, elsewhere, follow, marmotAt, noticed, pass, type Marmot } from './marmot'
import { settled, step, type Stage } from './stage'
import { wipeAt } from './tears'
import { acts, boxes, cat, clashes, FRAME, way } from './testing'

it.each(acts)('nothing overlaps while doing: %s', (act) => {
  const found = new Set<string>()
  for (let time = 0; time < 20; time += FRAME) for (const clash of clashes(settled(act), time)) found.add(clash)
  expect([...found]).toEqual([])
})

it('nothing overlaps when he is interrupted halfway', () => {
  const found = new Set<string>()
  let stage = settled('typing')
  let time = 0
  // Someone running the pointer up and down the list, at an awkward pace.
  for (const [act, seconds] of [
    ['guitar', 0.4],
    ['phone', 0.5],
    ['typing', 0.3],
    ['wave', 0.9],
    ['guitar', 1.1],
    ['typing', 0.45],
    ['guitar', 1.3],
    ['wave', 0.2],
    ['phone', 1],
    ['lift', 1.7],
    ['guitar', 0.8],
    ['lift', 4.5],
    ['typing', 2],
    ['mope', 1.1],
    ['guitar', 1.9],
    ['mope', 2.4],
    ['typing', 0.7],
    ['mope', 0.5],
    ['typing', 3],
  ] as const) {
    for (let passed = 0; passed < seconds; passed += FRAME) {
      stage = step(stage, act, FRAME)
      time += FRAME
      for (const clash of clashes(stage, time)) found.add(`${clash} on the way to ${act}`)
    }
  }
  expect([...found]).toEqual([])
})

it.each(['sorry', 'by himself'])('nothing overlaps while Marmot walks out and comes back: %s', (how) => {
  const found = new Set<string>()
  let stage = settled('typing')
  let marmot: Marmot = { ...asleep, temper: 3, since: 1 }
  let gaze = elsewhere
  let time = 0
  const play = (until: Marmot['doing']) => {
    for (let passed = 0; marmot.doing !== until && passed < 200; passed += FRAME) {
      marmot = pass(marmot, FRAME, way, false)
      gaze = follow(gaze, noticed(marmot).look, FRAME)
      stage = step(stage, bearMust(marmot, stage.lid > 0) ?? 'typing', FRAME)
      time += FRAME
      // Nothing happens for most of the time he's away or sulking.
      if ((marmot.doing === 'away' && marmot.time > 30) || (marmot.doing === 'sulking' && marmot.time > 1)) {
        marmot = pass(marmot, 1, way, false)
        continue
      }
      cat.apply(marmotAt(marmot, time, way))
      cat.group.updateMatrixWorld(true)
      for (const clash of clashes(stage, time, gaze)) found.add(`${clash} while ${marmot.doing} at ${marmot.time.toFixed(1)}s`)
    }
    expect(marmot.doing).toBe(until)
  }
  marmot = disturb(marmot)
  play('away')
  if (how === 'sorry') {
    marmot = disturb(marmot)
    play('sulking')
  }
  play('sleeping')
  // He may still have been wiping his eyes when Marmot came in.
  for (let passed = 0; passed < 9; passed += FRAME) stage = step(stage, 'typing', FRAME)
  expect(stage).toEqual(settled('typing'))
  expect([...found]).toEqual([])
})

it('nothing overlaps while he wipes his tears, also when Marmot comes back in the middle of it', () => {
  const found = new Set<string>()
  const watch = (stage: Stage, time: number, gaze = elsewhere) => {
    const when = `after ${stage.sat.toFixed(1)}s, with his paws ${stage.held.mope.toFixed(1)} together`
    for (const clash of clashes(stage, time, gaze)) found.add(`${clash} ${when}`)
    // His forearm passes close to his face. His shoulder may touch his chin, where nobody sees it.
    const forearm = boxes('left arm')[1]!
    if (wipeAt(stage.sat).amount > 0 && boxes('head').some((head) => forearm.intersectsOBB(head))) {
      found.add(`left forearm and head ${when}`)
    }
  }
  let stage = settled('mope')
  for (let time = 0; time < 24; time += FRAME) watch((stage = step(stage, 'mope', FRAME)), time)
  for (const sat of [6, 7, 7.6, 8.2, 8.8, 9.5, 10]) {
    let marmot = disturb({ ...asleep, doing: 'away', time: 20 })
    let gaze = elsewhere
    stage = { ...settled('mope'), sat }
    for (let passed = 0; passed < 15; passed += FRAME) {
      marmot = pass(marmot, FRAME, way, false)
      gaze = follow(gaze, noticed(marmot).look, FRAME)
      stage = step(stage, bearMust(marmot, stage.lid > 0) ?? 'typing', FRAME)
      watch(stage, passed, gaze)
    }
    expect(stage).toEqual(settled('typing'))
  }
  expect([...found]).toEqual([])
})
