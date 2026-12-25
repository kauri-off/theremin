export const scales = {
  major: { label: 'Мажор', intervals: [0, 2, 4, 5, 7, 9, 11, 12] },
  minor: { label: 'Минор', intervals: [0, 2, 3, 5, 7, 8, 10, 12] },
  majorPentatonic: { label: 'Мажорная пентатоника', intervals: [0, 2, 4, 7, 9, 12] },
  minorPentatonic: { label: 'Минорная пентатоника', intervals: [0, 3, 5, 7, 10, 12] },
  chromatic: { label: 'Хроматическая', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
}

export type Scale = keyof typeof scales
export type Tuning = { root: number, octave: number, scale: Scale }
export const minOctave = 2
export const maxOctave = 6
export const defaultTuning: Tuning = { root: 0, octave: 4, scale: 'major' }
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const hz = (pitch: number) => 440 * 2 ** ((pitch - 9) / 12)
export const octaveOf = (pitch: number) => 4 + Math.floor(pitch / 12)

const sharp = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const flat = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
const syllables: Record<string, string> = { C: 'До', D: 'Ре', E: 'Ми', F: 'Фа', G: 'Соль', A: 'Ля', B: 'Си' }

export function noteName(root: number, scale: Scale, interval = 0) {
  const minor = scale === 'minor' || scale === 'minorPentatonic'
  const relativeMajor = (root + (minor ? 3 : 0)) % 12
  const spelling = [1, 3, 5, 8, 10].includes(relativeMajor) ? flat : sharp
  const key = (root + interval) % 12
  const symbol = relativeMajor === 6 && key === 5 && scale !== 'chromatic' ? 'E♯' : spelling[key]
  return { symbol, name: syllables[symbol[0]] + symbol.slice(1) }
}

export function buildTuning({ root, octave, scale }: Tuning) {
  const base = (octave - 4) * 12 + root
  const intervals = scales[scale].intervals
  const third = intervals.includes(4) ? 4 : 3
  const notes = Array.from({ length: 13 }, (_, i) => noteName(root, scale, i))
  return { base, intervals, notes, phrase: [0, third, 7, third, 0] }
}

export class Intonation {
  private step?: number

  reset() {
    this.step = undefined
  }

  pitch(x: number, assisted: boolean, intervals = scales.major.intervals) {
    if (!assisted) return clamp(x) * 12
    const position = clamp(x) * (intervals.length - 1)
    if (this.step === undefined || Math.abs(this.step - position) > 0.64)
      this.step = Math.round(position)
    return intervals[this.step]
  }
}

export class Lesson {
  index = 0
  private since?: number

  constructor(private phrase: number[]) {}

  update(now: number, pitch: number, level: number) {
    if (this.index === this.phrase.length) {
      if (level === 0) this.index++
    } else if (level > 0.05 && Math.abs(pitch - this.phrase[this.index]) < 0.35) {
      this.since ??= now
      if (now - this.since >= 150) {
        this.index++
        this.since = undefined
      }
    } else this.since = undefined
  }
}
