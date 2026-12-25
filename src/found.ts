// What a visitor has discovered so far. It decides when "Try things" shows up, and which things in it have a name.
// Only kept on their own device.

/** The rare things, which are "???" until they've been seen. */
export const finds = ['curls', 'exit', 'star', 'ufo'] as const
export type Find = (typeof finds)[number]

export interface Found {
  /** Whether "Try things" has shown up. Once it has, it's there on every visit. */
  readonly open: boolean
  has(find: Find): boolean
  add(find: Find): void
  unlock(): void
  /** Calls back straight away, and again whenever something changes. */
  listen(listener: () => void): void
}

const KEY = 'found'

/** Reads what was saved, and ignores anything that doesn't look right. */
export function read(saved: string | null): { open: boolean; seen: Find[] } {
  try {
    const { open, seen } = JSON.parse(saved ?? '{}')
    return { open: open === true, seen: Array.isArray(seen) ? finds.filter((find) => seen.includes(find)) : [] }
  } catch {
    return { open: false, seen: [] }
  }
}

/** `storage` is asked for when it's needed, because merely touching it can fail when it's switched off. */
export function createFound(storage: () => Pick<Storage, 'getItem' | 'setItem'> = () => localStorage): Found {
  let saved: string | null = null
  try {
    saved = storage().getItem(KEY)
  } catch {
    // Then it's forgotten when the page closes.
  }
  const first = read(saved)
  let open = first.open
  const seen = new Set(first.seen)
  const listeners = new Set<() => void>()
  const changed = () => {
    try {
      storage().setItem(KEY, JSON.stringify({ open, seen: [...seen] }))
    } catch {
      // See above.
    }
    for (const listener of listeners) listener()
  }
  return {
    get open() {
      return open
    },
    has: (find) => seen.has(find),
    add(find) {
      if (seen.has(find)) return
      seen.add(find)
      changed()
    },
    unlock() {
      if (open) return
      open = true
      changed()
    },
    listen(listener) {
      listeners.add(listener)
      listener()
    },
  }
}
