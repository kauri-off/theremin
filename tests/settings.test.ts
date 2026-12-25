import { afterEach, expect, it, vi } from 'vitest'
import { defaults, loadSettings, saveSettings } from '../src/lib/settings'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('сохраняет нулевую громкость и проверяет каждую настройку отдельно', () => {
  const saved = { two: false, right: false, masterVolume: 0, assisted: 'false' }
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(saved) })
  expect(loadSettings()).toEqual({ ...defaults, ...saved, assisted: true })
  saved.masterVolume = 250
  expect(loadSettings().masterVolume).toBe(defaults.masterVolume)
})

it('использует стандартные настройки при повреждении данных', () => {
  vi.stubGlobal('localStorage', { getItem: () => '{' })
  expect(loadSettings()).toEqual(defaults)
})

it('продолжает работать без доступа к хранилищу', () => {
  const denied = () => { throw new Error('Нет доступа') }
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied })
  expect(loadSettings()).toEqual(defaults)
  expect(() => saveSettings(defaults)).not.toThrow()
})

it('отбрасывает неизвестную гамму и недопустимые высоты, сохраняя громкость', () => {
  const saved = { root: 12, octave: -2, scale: 'constructor', masterVolume: 45 }
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(saved) })
  expect(loadSettings()).toEqual({ ...defaults, masterVolume: 45 })
})

it('восстанавливает точки и только корректные диапазоны камеры', () => {
  const bounds = { left: .2, right: .8, quiet: .3, loud: 1.4 }
  const saved = {
    tracking: { pitch: 'toString', volume: 'pinch', skeleton: true },
    calibrations: {
      'one/palm/pinch': bounds,
      'right/index/wrist': bounds,
      'left/index/pinch': { ...bounds, left: .79 },
      'one/pink/pinch': bounds,
    },
  }
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(saved) })
  expect(loadSettings()).toEqual({
    ...defaults, tracking: { pitch: 'palm', volume: 'pinch', skeleton: true },
    calibrations: { 'one/palm/pinch': bounds },
  })
})
