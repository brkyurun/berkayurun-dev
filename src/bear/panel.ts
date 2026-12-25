// Sliders for finding what feels right. Only loaded while developing.

import GUI from 'lil-gui'
import type { BearScene } from './scene'
import { defaultSettings, type BearSettings } from './settings'

const looks = { size: 1, spacing: 1.55 }

export function openPanel(bear: BearScene): void {
  // Day and night belong to the lamp.
  const { time: _, ...values }: BearSettings = { ...defaultSettings }
  const root = document.documentElement
  const show = () => {
    root.style.setProperty('--type-size', String(looks.size))
    root.style.setProperty('--type-spacing', String(looks.spacing))
    bear.change(values)
  }

  const gui = new GUI({ title: 'Try things', width: 270 })
  const page = gui.addFolder('Page')
  page.add(looks, 'size', 0.85, 1.4, 0.05).name('Text size')
  page.add(looks, 'spacing', 1.3, 2, 0.05).name('Line spacing')
  const window = gui.addFolder('Window')
  window
    .add(values, 'season', { 'By the calendar': 'auto', Winter: 'winter', Spring: 'spring', Summer: 'summer', Autumn: 'autumn' })
    .name('Season')
  window.add(values, 'hour', -1, 24, 0.25).name('Hour (-1 is now)')
  const him = gui.addFolder('Bear')
  him.add(values, 'typingSpeed', 0.3, 2, 0.05).name('Typing speed')
  him.add(values, 'footSwing', 0, 1.6, 0.05).name('Foot swing')
  him.add(values, 'footSpeed', 0.3, 2, 0.05).name('Foot speed')
  him.add(values, 'smileWidth', 6, 16, 2).name('Smile width')
  him.add(values, 'headSize', 0.8, 1.25, 0.01).name('Head size')
  him.add(values, 'angle', -50, 50, 1).name('Viewing angle')
  him.add(values, 'height', 0, 30, 1).name('Looking down')
  him.add(values, 'still').name('Still')
  him.close()
  gui.onChange(show)
  gui.add({ reset: () => gui.reset() }, 'reset').name('Start again')
  gui.close()

  Object.assign(globalThis, { bear })
}
