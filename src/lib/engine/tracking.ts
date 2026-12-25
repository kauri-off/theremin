export type Point = { x: number, y: number }
type Point3D = Point & { z: number }
export type Hand = Point & { side: string, points: Point[], pinch: number }
export type Mode = { two: boolean, right: boolean }

export const pointNames = {
  palm: 'Центр ладони',
  wrist: 'Запястье',
  index: 'Указательный',
  middle: 'Средний',
  thumb: 'Большой',
  ring: 'Безымянный',
  pinky: 'Мизинец',
  midpoint: 'Между большим и указательным',
}
export type Anchor = keyof typeof pointNames
export type Tracking = { pitch: Anchor, volume: Anchor | 'pinch', skeleton: boolean }
export const defaultTracking: Tracking = { pitch: 'palm', volume: 'palm', skeleton: false }
const tips = { wrist: 0, thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 }

function distance(a: Point3D, b: Point3D) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

export function trackHand(landmarks: Point[], world: Point3D[], side: string): Hand {
  const points = landmarks.map(({ x, y }) => ({ x: 1 - x, y }))
  const anchors = [0, 5, 9, 13, 17]
  const mean = (axis: keyof Point) => anchors.reduce((sum, i) => sum + points[i][axis], 0) / anchors.length
  const pinch = distance(world[4], world[8]) / distance(world[5], world[17])
  return { x: mean('x'), y: mean('y'), side, points, pinch }
}

export function anchor(hand: Hand, key: Anchor): Point {
  if (key === 'palm') return hand
  if (key === 'midpoint') {
    const { 4: a, 8: b } = hand.points
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }
  return hand.points[tips[key]]
}

export type Bounds = { left: number, right: number, quiet: number, loud: number }

export function profile(mode: Mode, tracking: Tracking) {
  const side = mode.two ? mode.right ? 'right' : 'left' : 'one'
  return [side, tracking.pitch, tracking.volume].join('/')
}

export function defaultBounds(mode: Mode, pinch: boolean): Bounds {
  const left = mode.two ? mode.right ? .51 : .09 : .15
  return {
    left, right: left + (mode.two ? .4 : .7),
    quiet: pinch ? .28 : 1 - .72,
    loud: pinch ? 1.25 : 1 - .24,
  }
}

export function calibrationHint(bounds: Bounds, pinch: boolean) {
  const { left, right, quiet, loud } = bounds
  if (!(left >= 0 && right <= 1 && right - left >= .12)) return 'Проведите рукой левее и правее'
  if (pinch && quiet > .4) return 'Сомкните большой и указательный пальцы'
  if (!(quiet >= 0 && loud <= (pinch ? 3 : 1) && loud - quiet >= (pinch ? .35 : .15)))
    return pinch ? 'Разведите пальцы шире' : 'Поднимите и опустите руку громкости'
  return ''
}

export class Calibration {
  private samples: Point[] = []
  bounds?: Bounds

  interrupt() {
    this.samples = []
  }

  add(x: number, y: number, pinch: boolean) {
    this.samples.push({ x, y })
    if (this.samples.length < 3) return
    const median = (axis: keyof Point) => this.samples.map(p => p[axis]).sort((a,b) => a - b)[1]
    const pitch = median('x')
    const level = median('y')
    this.samples.shift()
    const previous = this.bounds
    this.bounds = {
      left: Math.min(previous?.left ?? 1, pitch),
      right: Math.max(previous?.right ?? 0, pitch),
      quiet: Math.min(previous?.quiet ?? Infinity, level + (pinch ? .08 : .025)),
      loud: Math.max(previous?.loud ?? 0, level),
    }
  }
}
