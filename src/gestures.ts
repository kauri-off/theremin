import { clamp } from './music'

export type Point = { x: number, y: number }
export type Hand = Point & { side: string }
export type Mode = { two: boolean, right: boolean }
export const staleMs = 250

export function palm(points: Point[], side: string): Hand {
  const anchors = [0, 5, 9, 13, 17]
  const mean = (axis: keyof Point) => anchors.reduce((sum, i) => sum + points[i][axis], 0) / anchors.length
  return { x: 1 - mean('x'), y: mean('y'), side }
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export class Gestures {
  private previous: Hand[] = []
  private time = -Infinity
  private armed = false
  private lowFrames = 0
  private x = 0
  private y = 0

  reset() {
    this.previous = []
    this.armed = false
    this.lowFrames = 0
  }

  read(hands: Hand[], mode: Mode, now: number) {
    if (now - this.time >= staleMs) this.reset()
    const dt = now - this.time
    this.time = now
    const sorted = hands.slice().sort((a, b) => a.x - b.x)
    const [left, right] = sorted
    const problem = () => {
      if (sorted.length !== (mode.two ? 2 : 1)) return mode.two ? 'Покажите обе руки' : 'Покажите одну руку'
      if (mode.two && (right.x - left.x < 0.14 || left.x > 0.53 || right.x < 0.47))
        return 'Разведите руки по сторонам'
      if (this.previous.length && sorted.some((hand, i) => {
        const last = this.previous[i]
        return distance(hand, last) > 0.29 || hand.side !== last.side
      })) return 'Положение рук изменилось'
    }
    const error = problem()
    if (error) {
      this.reset()
      return { error }
    }
    const lead = mode.two && mode.right ? right : left
    const volume = mode.two && !mode.right ? right : left
    const x = mode.two ? (lead.x - (mode.right ? 0.51 : 0.09)) / 0.4 : (lead.x - 0.15) / 0.7
    const y = (0.72 - volume.y) / 0.48
    const blend = this.previous.length ? 1 - Math.exp(-dt / 26) : 1
    this.previous = sorted
    this.x += (clamp(x) - this.x) * blend
    this.y += (clamp(y) - this.y) * blend
    this.lowFrames = y <= 0 ? this.lowFrames + 1 : 0
    if (this.lowFrames >= 2) this.armed = true
    const level = this.armed && this.lowFrames < 2 ? clamp((this.y - 0.045) / 0.955) : 0
    return { x: this.x, level, armed: this.armed, lead, volume }
  }
}
