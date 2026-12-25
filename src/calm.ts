// Whether the room should hold still. It does for people whose device asks for less motion,
// and for anyone who presses "Hold still". That choice is remembered on their device.

const KEY = 'still'

/** `device` is the device's own setting. `storage` is asked for when it's needed, because touching it can fail. */
export function createCalm(
  device: Pick<MediaQueryList, 'matches' | 'addEventListener'>,
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => localStorage,
) {
  let chosen = false
  try {
    chosen = storage().getItem(KEY) === 'yes'
  } catch {
    // Then the choice lasts until the page closes.
  }
  const listeners = new Set<() => void>()
  const tell = () => {
    for (const listener of listeners) listener()
  }
  device.addEventListener('change', tell)
  return {
    /** Whether to hold still, for whatever reason. */
    get on() {
      return chosen || device.matches
    },
    /** Whether the device asks for it. Then there's nothing to choose. */
    get byDevice() {
      return device.matches
    },
    toggle() {
      chosen = !chosen
      try {
        if (chosen) storage().setItem(KEY, 'yes')
        else storage().removeItem(KEY)
      } catch {
        // See above.
      }
      tell()
    },
    /** Calls back straight away, and again whenever it changes. */
    listen(listener: () => void) {
      listeners.add(listener)
      listener()
    },
  }
}

export type Calm = ReturnType<typeof createCalm>
