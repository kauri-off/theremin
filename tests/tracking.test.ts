import { expect, it } from 'vitest'
import { Gestures } from '../src/lib/engine/gestures'
import { anchor, Calibration, calibrationHint, defaultTracking, profile, trackHand } from '../src/lib/engine/tracking'

const one = { two: false, right: true }
const pinch = { ...defaultTracking, volume: 'pinch' } as const

function hand(gap: number, scale = 1) {
  const points = Array.from({ length: 21 }, () => ({ x: .6, y: .5, z: 0 }))
  points[4] = { x: .3, y: .3, z: 0 }
  points[8] = { x: .3, y: .3, z: gap }
  points[17].x += 1
  const world = points.map(({ x, y, z }) => ({ x: x * scale, y: y * scale, z: z * scale }))
  return trackHand(points, world, 'Right')
}

it('отражает точки, учитывает глубину щипка и масштаб кисти', () => {
  const tracked = hand(.8)
  expect(anchor(tracked, 'index')).toEqual({ x: .7, y: .3 })
  expect(anchor(tracked, 'midpoint')).toEqual({ x: .7, y: .3 })
  expect(tracked.pinch).toBeCloseTo(.8)
  expect(hand(.8, .03).pinch).toBeCloseTo(.8)
})

it('сохраняет управление щипком после короткой потери и некорректного кадра', () => {
  const g = new Gestures()
  let t = 0
  const read = (gap: number) => g.read([hand(gap)], one, t += 33, pinch)
  expect(read(1).level).toBe(0)
  read(.1)
  expect(read(1).level).toBe(0)
  read(.1)
  expect(read(.1).armed).toBe(true)
  const soft = read(.6)
  expect(soft.level).toBeGreaterThan(0)
  expect(read(1.2).level).toBeGreaterThan(soft.level!)
  read(.15)
  expect(read(.15).level).toBe(0)
  g.read([], one, t += 33, pinch)
  expect(read(1.2).level).toBeGreaterThan(0)
  expect(read(NaN).error).toBeTruthy()
  expect(read(.8).level).toBeGreaterThan(0)
  t += 1000
  expect(read(1.2).level).toBe(0)
})

it('раздельно выбирает точки обеих осей и применяет калибровку', () => {
  const g = new Gestures()
  const tracking = { ...defaultTracking, pitch: 'index', volume: 'wrist' } as const
  const bounds = { left: .4, right: .8, quiet: .4, loud: .7 }
  const tracked = hand(.6)
  tracked.points[0].y = .7
  const read = (t: number) => g.read([tracked], one, t, tracking, bounds)
  expect(read(0).x).toBeCloseTo(.75)
  expect(read(33).armed).toBe(true)
  tracked.points[0].y = .2
  expect(read(200).level).toBeGreaterThan(.99)
})

it('в режиме двух рук измеряет щипок на второй руке', () => {
  const g = new Gestures()
  const read = (gap: number, t: number) => g.read([
    { ...hand(1), x: .8 }, { ...hand(gap), x: .3, side: 'Left' },
  ], { two: true, right: true }, t, pinch)
  read(.1, 0)
  expect(read(.1, 33).armed).toBe(true)
  expect(read(1, 66).level).toBeGreaterThan(0)
  g.read([{ ...hand(1), x: .8 }], { two: true, right: true }, 99, pinch)
  expect(read(1, 400).level).toBeGreaterThan(0)
})

it('отбрасывает одиночные скачки и требует заметного движения при калибровке', () => {
  const c = new Calibration()
  for (const x of [.3, .9, .3]) c.add(x, .2, true)
  expect(calibrationHint(c.bounds!, true)).toBeTruthy()
  c.interrupt()
  for (const x of [.6, .6, .6]) c.add(x, .9, true)
  expect(c.bounds).toEqual({ left: .3, right: .6, quiet: .28, loud: .9 })
  expect(calibrationHint(c.bounds!, true)).toBe('')
  expect(calibrationHint({ ...c.bounds!, quiet: .5 }, true)).toBeTruthy()
  expect(profile(one, pinch)).not.toBe(profile(one, defaultTracking))
  expect(profile(one, pinch)).toBe(profile({ ...one, right: false }, pinch))
})
