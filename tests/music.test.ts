import { describe, expect, it } from 'vitest'
import { Gestures, recoveryMs, staleMs } from '../src/lib/engine/gestures'
import { trackHand, type Hand } from '../src/lib/engine/tracking'
import { buildTuning, defaultTuning, hz, Intonation, Lesson, octaveOf, scales, type Scale } from '../src/lib/engine/music'

const { intervals: scale, phrase } = buildTuning(defaultTuning)
const left = (x: number, y: number): Hand => ({ x, y, points: [], pinch: 0, side: 'Left' })
const right = (x: number, y: number): Hand => ({ x, y, points: [], pinch: 0, side: 'Right' })
const two = { two: true, right: true }
const one = { two: false, right: false }

describe('Высота', () => {
  it('подавляет дрожание у всех границ и пропускает уверенные переходы в обе стороны', () => {
    const tune = new Intonation()
    for (let i = 0; i < 7; i++) {
      const jitter = Array.from({length: 40}, (_, j) => (i + .5 + (-1)**j * .11) / 7)
      expect(new Set(jitter.map(x => Math.round(7*x))).size).toBe(2)
      expect(tune.pitch(i / 7, true)).toBe(scale[i])
      for (const x of jitter) expect(tune.pitch(x, true)).toBe(scale[i])
      expect(tune.pitch((i + .67) / 7, true)).toBe(scale[i+1])
      for (const x of jitter) expect(tune.pitch(x, true)).toBe(scale[i+1])
      expect(tune.pitch((i + .33) / 7, true)).toBe(scale[i])
    }
  })

  it('сохраняет вибрато 5 Гц при частоте кадров 30 Гц', () => {
    const input = new Gestures()
    const tune = new Intonation()
    const pitches = Array.from({length: 60}, (_, i) => {
      const hand = right(.5 + .012 * Math.sin(i*Math.PI/3), .4)
      return tune.pitch(input.read([hand],one,i*1000/30).x!,false)
    })
    expect(pitches.filter((p, i) => p > 6 && pitches[i-1] <= 6)).toHaveLength(10)
    expect(Math.max(...pitches) - Math.min(...pitches)).toBeGreaterThan(.23)
    expect(hz(tune.pitch(.75,false))).toBe(440)
  })

  it('не засчитывает тихий поиск, короткое попадание и фразу без паузы', () => {
    const lesson = new Lesson(phrase)
    lesson.update(0,0,1)
    lesson.update(80,0,0)
    lesson.update(400,0,0)
    expect(lesson.index).toBe(0)
    phrase.forEach((p, i) => {
      lesson.update(500+i*300,p,.65)
      lesson.update(700+i*300,p,.65)
    })
    expect(lesson.index).toBe(5)
    lesson.update(2200,0,0)
    expect(lesson.index).toBe(6)
  })
})

describe('Музыкальные настройки', () => {
  it.each(Object.keys(scales) as Scale[])('проверяет все тональности и октавы для %s', scale => {
    for (let root = 0; root < 12; root++) {
      for (let octave = 2; octave <= 6; octave++) {
        const { base, intervals, notes, phrase } = buildTuning({ root, octave, scale })
        const tune = new Intonation()
        expect(octaveOf(base)).toBe(octave)
        expect(octaveOf(base + 12)).toBe(octave + 1)
        expect(hz(base + 12)).toBeCloseTo(2 * hz(base))
        expect(notes[0]).toEqual(notes[12])
        expect(phrase.every(note => intervals.includes(note))).toBe(true)
        const steps = intervals.length - 1
        for (let i = 0; i < steps; i++) {
          expect(tune.pitch(i / steps, true, intervals)).toBe(intervals[i])
          expect(tune.pitch((i + .6) / steps, true, intervals)).toBe(intervals[i])
          expect(tune.pitch((i + .7) / steps, true, intervals)).toBe(intervals[i + 1])
        }
        expect(tune.pitch(.375, false, intervals)).toBe(4.5)
      }
    }
  })

  it('переходит через До и использует минорную терцию в упражнении', () => {
    const { base, intervals, notes, phrase } = buildTuning({ root: 9, octave: 3, scale: 'minor' })
    expect(intervals.map(i => notes[i].symbol)).toEqual(['A','B','C','D','E','F','G','A'])
    expect(hz(base)).toBe(220)
    expect(octaveOf(base + 3)).toBe(4)
    expect(phrase).toEqual([0,3,7,3,0])
    const lesson = new Lesson(phrase)
    phrase.forEach((note,i) => {
      lesson.update(i*300,note,.8)
      lesson.update(i*300+160,note,.8)
    })
    expect(lesson.index).toBe(5)
  })

  it('подписывает диезы и бемоли в соответствии с тональностью', () => {
    for (const [root, expected] of [[5, 'F G A B♭ C D E F'], [6, 'F♯ G♯ A♯ B C♯ D♯ E♯ F♯']] as const) {
      const { intervals, notes } = buildTuning({ root, octave: 4, scale: 'major' })
      expect(intervals.map(i => notes[i].symbol).join(' ')).toBe(expected)
    }
  })
})

describe('Кисти', () => {
  it('отражает центр ладони и исключает кончики пальцев', () => {
    const points = Array.from({length:21}, () => ({x:.25,y:.75}))
    points[8] = {x:.7,y:.2}
    expect(trackHand(points, points.map(p => ({...p, z: 0})), 'Left')).toMatchObject({ x: .75, y: .75, side: 'Left' })
  })

  it.each([true,false])('разделяет оси при перестановке массива, ведущая правая %s', leadRight => {
    const g = new Gestures()
    const mode = {two:true,right:leadRight}
    const hands = (v:number,p:number) => leadRight ? [left(.2,v),right(p+.42,.36)] : [left(p,.36),right(.68,v)]
    g.read(hands(.8,.21),mode,0)
    g.read(hands(.8,.21).reverse(),mode,33)
    const a = g.read(hands(.55,.21),mode,66)
    const b = g.read(hands(.35,.21).reverse(),mode,99)
    expect(a.level).toBeGreaterThan(0)
    expect(b.level).toBeGreaterThan(a.level!)
    expect(a.x).toEqual(b.x)
    const c = g.read(hands(.35,.33),mode,132)
    expect(c.x).toBeGreaterThan(b.x!)
    expect(g.read([left(.48,.4),right(.52,.35)],mode,165).error).toBeTruthy()
    expect(g.read(hands(.4,.21),mode,198).level).toBe(0)
    expect(g.read([right(.21,.4),left(.71,.4)], mode,231).error).toBeTruthy()
  })

  it('продолжает игру после короткой задержки, пропуска и ошибочной смены стороны', () => {
    const g = new Gestures()
    const read = (y: number, t: number) => g.read([right(.43, y)], one, t)
    expect(read(.5, 0).level).toBe(0)
    read(.75, 33)
    read(.75, 66)
    expect(read(.5, 99).level).toBeGreaterThan(0)
    expect(read(.5, 99 + staleMs).level).toBeGreaterThan(0)
    expect(g.read([left(.43, .5)], one, 400).hold).toBe(true)
    expect(read(.5, 433).level).toBeGreaterThan(0)
    expect(g.read([], one, 466).hold).toBe(true)
    expect(g.read([], one, 599).hold).toBe(false)
    expect(read(.5, 700).level).toBeGreaterThan(0)
    expect(g.read([right(.9, .2)], one, 733).error).toBeTruthy()
    expect(read(.5, 766).level).toBeGreaterThan(0)
    expect(g.read([right(.6, .5)], two, 800).error).toBeTruthy()
  })

  it('отсчитывает время восстановления от последнего достоверного кадра', () => {
    const g = new Gestures()
    g.read([right(.4, .8)], one, 0)
    g.read([right(.4, .8)], one, 50)
    expect(g.read([right(.4, .55)], one, 100).level).toBeGreaterThan(0)
    for (let t = 150; t < 100 + recoveryMs; t += 50) {
      expect(g.read(t % 100 ? [] : [left(.4, .55)], one, t).error).toBeTruthy()
    }
    expect(g.read([right(.4, .55)], one, 100 + recoveryMs).armed).toBe(false)
  })

  it('требует два подряд достоверных кадра тишины при старте и после сброса', () => {
    const g = new Gestures()
    const quiet = [right(.4, .8)]
    g.read(quiet, one, 0)
    g.read([], one, 33)
    expect(g.read(quiet, one, 66).armed).toBe(false)
    expect(g.read(quiet, one, 66 + staleMs).armed).toBe(false)
    expect(g.read(quiet, one, 400).armed).toBe(true)
    g.reset()
    expect(g.read([right(.4, .55)], one, 433).level).toBe(0)
  })
})
