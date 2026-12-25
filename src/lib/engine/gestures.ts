import { clamp } from './music'
import { anchor, defaultBounds, defaultTracking, type Hand, type Mode } from './tracking'

export const staleMs = 250
export const recoveryMs = 900
const holdMs = 120
export type GestureFrame = Extract<ReturnType<Gestures['read']>, { level: number }>

const distance = (a: Hand, b: Hand) => Math.hypot(a.x - b.x, a.y - b.y)

export class Gestures {
  private previous: Hand[] = []
  private lastValid = -Infinity
  private armed = false
  private lowFrames = 0
  private x = 0
  private y = 0

  reset() {
    this.previous = []
    this.lastValid = -Infinity
    this.armed = false
    this.lowFrames = 0
  }

  interrupt() {
    this.lowFrames = 0
    if (!this.armed) this.reset()
  }

  read(hands: Hand[], mode: Mode, now: number, tracking = defaultTracking,
    bounds = defaultBounds(mode, tracking.volume === 'pinch')) {
    const dt = now - this.lastValid
    const count = mode.two ? 2 : 1
    if (dt >= recoveryMs || this.previous.length !== count) this.reset()
    else if (dt >= staleMs) this.interrupt()

    const sorted = hands.slice().sort((a, b) => a.x - b.x)
    const [left, right] = sorted
    const problem = () => {
      if (sorted.length !== count) return mode.two ? 'Покажите обе руки' : 'Покажите одну руку'
      if (mode.two && (right.x - left.x < 0.14 || left.x > 0.53 || right.x < 0.47)) {
        if (right.x - left.x < 0.14) this.reset()
        return 'Разведите руки по сторонам'
      }
      if (this.previous.some((last, i) => distance(sorted[i], last) > 0.29 || sorted[i].side !== last.side))
        return 'Положение рук изменилось'
    }
    const error = problem()
    if (error) {
      this.interrupt()
      return { error, hold: this.armed && dt < holdMs }
    }
    const lead = mode.two && mode.right ? right : left
    const volume = mode.two && !mode.right ? right : left
    const pitchPoint = anchor(lead, tracking.pitch)
    const volumePoint = tracking.volume === 'pinch' ? undefined : anchor(volume, tracking.volume)
    const rawX = clamp(pitchPoint.x)
    const rawLevel = volumePoint ? clamp(1 - volumePoint.y) : volume.pinch
    if (!Number.isFinite(rawLevel) || rawLevel > 3 || !Number.isFinite(rawX)) {
      this.interrupt()
      return { error: 'Покажите кисть целиком', hold: this.armed && dt < holdMs }
    }
    const x = (rawX - bounds.left) / (bounds.right - bounds.left)
    const y = (rawLevel - bounds.quiet) / (bounds.loud - bounds.quiet)
    const blend = this.previous.length ? 1 - Math.exp(-dt / 26) : 1
    this.lastValid = now
    this.previous = sorted
    this.x += (clamp(x) - this.x) * blend
    this.y += (clamp(y) - this.y) * blend
    this.lowFrames = y <= 0 ? this.lowFrames + 1 : 0
    if (this.lowFrames >= 2) this.armed = true
    const level = this.armed && this.lowFrames < 2 ? clamp((this.y - 0.045) / 0.955) : 0
    return { x: this.x, level, armed: this.armed, volume, pitchPoint, volumePoint, rawX, rawLevel }
  }
}
