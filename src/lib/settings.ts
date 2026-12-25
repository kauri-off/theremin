import { calibrationHint, defaultTracking, pointNames, type Anchor, type Bounds, type Mode, type Tracking } from './engine/tracking'
import { defaultTuning, minOctave, maxOctave, scales, type Scale, type Tuning } from './engine/music'

type Settings = Mode & Tuning & {
  assisted: boolean
  masterVolume: number
  tracking: Tracking
  calibrations: Record<string, Bounds>
}

function isAnchor(value: unknown): value is Anchor {
  return typeof value === 'string' && Object.hasOwn(pointNames, value)
}

function loadCalibrations(saved: Record<string, Bounds> = {}) {
  const valid: Record<string, Bounds> = {}
  for (const [key, bounds] of Object.entries(saved ?? {})) {
    const [mode, pitch, volume, extra] = key.split('/')
    if (!['one', 'left', 'right'].includes(mode) || !isAnchor(pitch) || extra !== undefined ||
      !(isAnchor(volume) || volume === 'pinch') || !bounds) continue
    const { left, right, quiet, loud } = bounds
    if ([left, right, quiet, loud].every(Number.isFinite) && !calibrationHint(bounds, volume === 'pinch'))
      valid[key] = { left, right, quiet, loud }
  }
  return valid
}

const key = 'theremin.settings.v1'
export const defaults: Settings = {
  ...defaultTuning, two: true, right: true, assisted: true, masterVolume: 100,
  tracking: defaultTracking, calibrations: {},
}

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!saved) return defaults
    const { two, right, assisted, masterVolume, root, octave, scale } = saved
    const { pitch, volume, skeleton } = saved.tracking ?? {}
    return {
      tracking: {
        pitch: isAnchor(pitch) ? pitch : defaultTracking.pitch,
        volume: volume === 'pinch' || isAnchor(volume) ? volume : defaultTracking.volume,
        skeleton: typeof skeleton === 'boolean' ? skeleton : defaultTracking.skeleton,
      },
      calibrations: loadCalibrations(saved.calibrations),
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
