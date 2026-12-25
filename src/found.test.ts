import { expect, it } from 'vitest'
import { createFound, read } from './found'

const shelf = (saved: Record<string, string> = {}) => ({
  saved,
  getItem: (key: string) => saved[key] ?? null,
  setItem: (key: string, value: string) => void (saved[key] = value),
})

it('starts with nothing found and the menu away', () => {
  const found = createFound(() => shelf())
  expect(found.open).toBe(false)
  expect(found.has('ufo')).toBe(false)
})

it('remembers on the next visit', () => {
  const storage = shelf()
  const first = createFound(() => storage)
  first.add('ufo')
  first.unlock()
  const second = createFound(() => storage)
  expect(second.open).toBe(true)
  expect(second.has('ufo')).toBe(true)
  expect(second.has('exit')).toBe(false)
})

it('gives a thing its name without bringing up the menu by itself', () => {
  const found = createFound(() => shelf())
  found.add('curls')
  expect(found.open).toBe(false)
})

it('only calls back when something changes', () => {
  const found = createFound(() => shelf())
  let calls = 0
  found.listen(() => calls++)
  found.add('star')
  found.add('star')
  found.unlock()
  found.unlock()
  expect(calls).toBe(3)
})

it('ignores anything odd that was saved', () => {
  for (const odd of ['', 'null', '5', '[]', '{', '{"open":"yes","seen":"ufo"}', '{"seen":["dog",3]}']) {
    expect(read(odd), odd).toEqual({ open: false, seen: [] })
  }
  expect(read('{"open":true,"seen":["ufo","dog"]}')).toEqual({ open: true, seen: ['ufo'] })
})

it('works for this visit when storage is switched off', () => {
  const found = createFound(() => {
    throw new Error('Storage is switched off.')
  })
  found.add('exit')
  found.unlock()
  expect(found.open).toBe(true)
  expect(found.has('exit')).toBe(true)
})
