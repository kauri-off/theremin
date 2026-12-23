export const scale = [0, 2, 4, 5, 7, 9, 11, 12]
export const names = ['До', 'До♯', 'Ре', 'Ре♯', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Си', 'До']
export const phrase = [0, 4, 7, 4, 0]
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export const hz = (pitch: number) => 440 * 2 ** ((pitch - 9) / 12)

export class Intonation {
  private step?: number

  reset() {
    this.step = undefined
  }

  pitch(x: number, assisted: boolean) {
    const position = clamp(x) * 7
    if (!assisted) return clamp(x) * 12
    if (this.step === undefined || Math.abs(this.step - position) > 0.64)
      this.step = Math.round(position)
    return scale[this.step]
  }
}

export class Lesson {
  index = 0
  private since?: number

  update(now: number, pitch: number, level: number) {
    if (this.index === phrase.length) {
      if (level === 0) this.index++
    } else if (level > 0.05 && Math.abs(pitch - phrase[this.index]) < 0.35) {
      this.since ??= now
      if (now - this.since >= 150) {
        this.index++
        this.since = undefined
      }
    } else this.since = undefined
  }
}
