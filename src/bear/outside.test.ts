import { describe, expect, it } from 'vitest'
import { attend, bird, guestsAt, outsideAt, seasonOf, shootingStar, stays, sunTimes, ufo, type Asked, type Guest } from './outside'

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
    return times.filter((time) => event(time) !== null).length / times.length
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

describe('asking for something outside', () => {
  const right = (guest: Guest) => (guest === 'bird' ? 0 : 1)

  it.each(['bird', 'star', 'ufo'] as const)('brings the %s once the light is right, and lets it leave', (guest) => {
    let asked: Asked | null = { guest, since: 0 }
    const wrong = 1 - right(guest)
    for (let i = 0; i < 100; i++) asked = attend(asked!, 0.1, wrong, false)
    expect(asked).toEqual({ guest, since: 0 })
    expect(guestsAt(0, wrong, asked, false)[guest]).toBeNull()

    let seconds = 0
    let before = -1
    while (asked) {
      const now = guestsAt(0, right(guest), asked, false)[guest]!
      expect(now).toBeGreaterThan(before)
      expect(now).toBeLessThanOrEqual(1)
      before = now
      asked = attend(asked, 0.05, right(guest), false)
      seconds += 0.05
    }
    expect(seconds).toBeCloseTo(stays(guest, false), 0)
    expect(guestsAt(0, right(guest), asked, false)[guest]).toBeNull()
  })

  it('holds it still, and long enough to see, when animations are off', () => {
    expect(guestsAt(0, 1, { guest: 'star', since: 0 }, true).star).toBe(0.5)
    expect(guestsAt(0, 1, { guest: 'star', since: 3 }, true).star).toBe(0.5)
    expect(attend({ guest: 'star', since: 3 }, 0.5, 1, true)).not.toBeNull()
    expect(attend({ guest: 'star', since: 4 }, 0.5, 1, true)).toBeNull()
  })

  it('brings nobody by chance when animations are off', () => {
    for (let time = 0; time < 500; time++) {
      expect(guestsAt(time, 0, null, true).bird).toBeNull()
      expect(guestsAt(time, 1, null, true).ufo).toBeNull()
    }
  })
})
