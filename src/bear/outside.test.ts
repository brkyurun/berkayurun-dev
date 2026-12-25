import { describe, expect, it } from 'vitest'
import { bird, outsideAt, seasonOf, shootingStar, sunTimes, ufo } from './outside'

const at = (month: number, day: number, hour = 12, minute = 0) => new Date(2026, month - 1, day, hour, minute)

describe('seasons', () => {
  it('follow the calendar in the north', () => {
    expect(seasonOf(at(12, 25))).toBe('winter')
    expect(seasonOf(at(2, 28))).toBe('winter')
    expect(seasonOf(at(3, 1))).toBe('spring')
    expect(seasonOf(at(6, 1))).toBe('summer')
    expect(seasonOf(at(9, 1))).toBe('autumn')
    expect(seasonOf(at(11, 30))).toBe('autumn')
  })
})

describe('the sun', () => {
  it('sets early in December and late in June', () => {
    // Istanbul: about 8:25 and 17:38 on the shortest day, 5:32 and 20:39 on the longest.
    expect(sunTimes(at(12, 21)).rise).toBeCloseTo(8.42, 0)
    expect(sunTimes(at(12, 21)).set).toBeCloseTo(17.63, 0)
    expect(sunTimes(at(6, 21)).rise).toBeCloseTo(5.53, 0)
    expect(sunTimes(at(6, 21)).set).toBeCloseTo(20.65, 0)
  })

  it('is plain daylight around noon, all year', () => {
    for (let month = 1; month <= 12; month++) expect(outsideAt(at(month, 15)).golden).toBe(0)
  })

  it('turns golden in the evening and in the morning', () => {
    expect(outsideAt(at(12, 25, 17, 40))).toMatchObject({ golden: 1, morning: false })
    expect(outsideAt(at(12, 25, 8, 20))).toMatchObject({ morning: true })
    expect(outsideAt(at(12, 25, 8, 20)).golden).toBeGreaterThan(0.9)
    expect(outsideAt(at(6, 21, 17, 40)).golden).toBe(0)
  })

  it('never jumps from one minute to the next', () => {
    for (const month of [1, 4, 7, 10]) {
      let before = outsideAt(at(month, 10, 0, 0)).golden
      for (let minute = 1; minute < 24 * 60; minute++) {
        const { golden } = outsideAt(at(month, 10, 0, minute))
        expect(Math.abs(golden - before)).toBeLessThan(0.03)
        before = golden
      }
    }
  })
})

describe('rare moments', () => {
  const share = (event: (time: number) => unknown) => {
    const times = Array.from({ length: 40000 }, (_, i) => i * 0.25)
    return times.filter((time) => event(time)).length / times.length
  }

  it('are as rare as they should be', () => {
    expect(share(bird)).toBeGreaterThan(0.1)
    expect(share(bird)).toBeLessThan(0.3)
    expect(share(shootingStar)).toBeLessThan(0.05)
    expect(share(ufo)).toBeGreaterThan(0)
    expect(share(ufo)).toBeLessThan(0.03)
  })

  it("don't happen in the first moment, which is the one shown when everything is still", () => {
    for (const event of [bird, shootingStar, ufo]) expect(event(0)).toBeNull()
  })
})
