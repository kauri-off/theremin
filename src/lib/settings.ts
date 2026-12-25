import type { Mode } from './engine/gestures'
import { defaultTuning, minOctave, maxOctave, scales, type Scale, type Tuning } from './engine/music'

type Settings = Mode & Tuning & { assisted: boolean, masterVolume: number }

const key = 'theremin.settings.v1'
export const defaults: Settings = { ...defaultTuning, two: true, right: true, assisted: true, masterVolume: 100 }

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!saved) return defaults
    const { two, right, assisted, masterVolume, root, octave, scale } = saved
    return {
      root: Number.isInteger(root) && root >= 0 && root < 12 ? root : defaults.root,
      octave: Number.isInteger(octave) && octave >= minOctave && octave <= maxOctave ? octave : defaults.octave,
      scale: typeof scale === 'string' && Object.hasOwn(scales, scale) ? scale as Scale : defaults.scale,
      two: typeof two === 'boolean' ? two : defaults.two,
      right: typeof right === 'boolean' ? right : defaults.right,
      assisted: typeof assisted === 'boolean' ? assisted : defaults.assisted,
      masterVolume: Number.isInteger(masterVolume) && masterVolume >= 0 && masterVolume <= 100
        ? masterVolume : defaults.masterVolume,
    }
  } catch {
    return defaults
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings))
  } catch {}
}
