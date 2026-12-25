import { expect, it } from 'vitest'
import { createCalm } from './calm'

const device = (matches = false) => {
  const listeners = new Set<() => void>()
  return {
    matches,
    addEventListener: (_: string, listener: unknown) => void listeners.add(listener as () => void),
    change(to: boolean) {
      this.matches = to
      for (const listener of listeners) listener()
    },
  }
}
const shelf = () => {
  const saved = new Map<string, string>()
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  }
}

it('moves until somebody asks it not to, and remembers', () => {
  const storage = shelf()
  const calm = createCalm(device(), () => storage)
  expect(calm.on).toBe(false)
  calm.toggle()
  expect(calm.on).toBe(true)
  expect(createCalm(device(), () => storage).on).toBe(true)
  calm.toggle()
  expect(createCalm(device(), () => storage).on).toBe(false)
})

it('always follows a device that asks for less motion, also when that changes', () => {
  const phone = device(true)
  const calm = createCalm(phone, shelf)
  let calls = 0
  calm.listen(() => calls++)
  expect([calm.on, calm.byDevice]).toEqual([true, true])
  phone.change(false)
  expect([calm.on, calm.byDevice]).toEqual([false, false])
  expect(calls).toBe(2)
})

it('works for this visit when storage is switched off', () => {
  const calm = createCalm(device(), () => {
    throw new Error('Storage is switched off.')
  })
  calm.toggle()
  expect(calm.on).toBe(true)
})
