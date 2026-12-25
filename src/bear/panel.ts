// Sliders for finding what feels right. Only loaded while developing.

import GUI from 'lil-gui'
import type { BearScene } from './scene'
import { defaultSettings, type BearSettings } from './settings'

const looks = { size: 1, spacing: 1.55 }

export function openPanel(bear: BearScene): void {
  // Day and night belong to the lamp, the window to "Try things", and holding still has its own link.
  const { time: _, season: __, hour: ___, still: ____, ...values }: BearSettings = { ...defaultSettings }
  const root = document.documentElement
  const show = () => {
    root.style.setProperty('--type-size', String(looks.size))
    root.style.setProperty('--type-spacing', String(looks.spacing))
    bear.change(values)
  }

  const gui = new GUI({ title: 'Sliders', width: 270 })
  const page = gui.addFolder('Page')
  page.add(looks, 'size', 0.85, 1.4, 0.05).name('Text size')
  page.add(looks, 'spacing', 1.3, 2, 0.05).name('Line spacing')
  const him = gui.addFolder('Bear')
  him.add(values, 'typingSpeed', 0.3, 2, 0.05).name('Typing speed')
  him.add(values, 'footSwing', 0, 1.6, 0.05).name('Foot swing')
  him.add(values, 'footSpeed', 0.3, 2, 0.05).name('Foot speed')
  him.add(values, 'smileWidth', 6, 16, 2).name('Smile width')
  him.add(values, 'headSize', 0.8, 1.25, 0.01).name('Head size')
  him.add(values, 'angle', -50, 50, 1).name('Viewing angle')
  him.add(values, 'height', 0, 30, 1).name('Looking down')
  him.add(values, 'quality', { 'As the device needs': -1, Full: 0, 'Softer shadows': 1, 'Less sharp': 2 }).name('Quality')
  him.close()
  gui.onChange(show)
  gui.add({ reset: () => gui.reset() }, 'reset').name('Start again')
  gui.close()

  Object.assign(globalThis, { bear })
}
