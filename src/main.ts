import './style.css'
import { createIcons, Hand, Video, CircleQuestionMark, Mouse, Volume2, Music2, RotateCcw, Magnet, Scan, ShieldCheck, X, ChevronRight, Square, createElement } from 'lucide'
import { Intonation, Lesson, scale, names, hz, clamp, phrase } from './music'
import { Gestures, staleMs, type Point, type Hand as TrackedHand } from './gestures'
import { Synth } from './synth'
import { Camera } from './camera'
import { waves } from './wave'

const get = (selector: string) => document.querySelector<HTMLElement>(selector)!
const field = get('#field')
const plot = get('#plot')
const cursor = get('#cursor')
const button = get('#camera')
const statusText = get('#status span')
const mode = { right: true, two: true }
const gestures = new Gestures()
const tune = new Intonation()
const draw = waves(document.querySelector('canvas')!)
let lesson = new Lesson()
let assisted = true
let synth: Synth | undefined
let camera: Camera | undefined
let pointer: number | undefined
let pitch = 0, level = 0, x = 0
let lastFrame = -Infinity, ignoreBefore = 0
let lastStep = -1

createIcons({ icons: { Hand, Video, CircleQuestionMark, Mouse, Volume2, Music2, RotateCcw, Magnet, Scan, ShieldCheck, X } })
const guides = scale.map(n => {
  const line = document.createElement('div')
  line.innerHTML = '<span>' + names[n] + '</span>'
  get('#guides').append(line)
  return line
})
const bars = Array.from({ length: 22 }, () => get('#bars').appendChild(document.createElement('b')))
const steps = phrase.map((n, i) => {
  if (i) get('#steps').append(createElement(ChevronRight))
  const step = document.createElement('span')
  step.textContent = names[n]
  get('#steps').append(step)
  return step
})

function showLesson() {
  const current = lesson.index
  if (current === lastStep) return
  lastStep = current
  steps.forEach((step, i) => step.className = i === current ? 'current' : i < current ? 'done' : '')
  guides.forEach((line, i) => line.classList.toggle('next', scale[i] === phrase[current]))
  get('#lessonHint').textContent = current > 5 ? 'Мелодия сыграна!' : current === 5
    ? 'Сделайте паузу' : camera ? 'Опустите руку для паузы' : 'Отпустите для паузы'
  get('.lesson').classList.toggle('finish', current >= 5)
  get('#reset').title = current > 5 ? 'Сыграть ещё раз' : 'Начать мелодию заново'
}

function display() {
  const nearest = Math.round(pitch)
  get('#aim').style.left = 100 * x + '%'
  get('#aim').hidden = !camera || !assisted || lastFrame === -Infinity
  const note = names[nearest] + '<sub>' + (nearest === 12 ? 5 : 4) + '</sub>'
  if (get('#note').innerHTML !== note) get('#note').innerHTML = note
  get('#frequency').textContent = hz(pitch).toFixed(1).replace('.', ',') + ' Гц'
  get('#percent').textContent = Math.round(level * 100) + '%'
  bars.forEach((bar, i) => bar.classList.toggle('on', i < level * bars.length))
  guides.forEach((line, i) => {
    line.style.left = 100 * (assisted ? i / 7 : scale[i] / 12) + '%'
    line.classList.toggle('selected', nearest === scale[i])
  })
  cursor.style.left = 100 * (assisted ? scale.indexOf(pitch) / 7 : x) + '%'
  cursor.style.bottom = level * 100 + '%'
  cursor.classList.toggle('playing', level > 0)
  showLesson()
}

function sound(position: number, volume: number) {
  x = clamp(position)
  level = clamp(volume)
  pitch = tune.pitch(x, assisted)
  synth?.play(pitch, level, camera ? lastFrame : undefined)
  display()
}

function hint() {
  statusText.textContent = pointer === undefined ? 'Зажмите и ведите по полю'
    : level ? 'Отпустите для паузы' : 'Ведите вверх для звука'
}

function stop(error = '') {
  lastFrame = -Infinity
  locate('#pitchHand', undefined)
  locate('#volumeHand', undefined)
  camera?.stop()
  camera = undefined
  pointer = undefined
  synth?.close()
  synth = undefined
  document.body.classList.remove('live')
  button.replaceChildren(createElement(Video), 'Включить камеру')
  button.classList.remove('on')
  get('#tracking').hidden = true
  get('#status svg').style.display = ''
  get('#error').textContent = error
  get('#error').hidden = !error
  lastStep = -1
  gestures.reset()
  tune.reset()
  hint()
  sound(x, 0)
}

function startAudio() {
  try {
    const voice = synth ??= new Synth()
    voice.resume().catch(() => {
      if (voice === synth) stop('Не удалось запустить звук. Проверьте настройки браузера.')
    })
    return true
  } catch {
    stop('Браузер не поддерживает синтез звука.')
    return false
  }
}

function move(e: PointerEvent) {
  const rect = plot.getBoundingClientRect()
  return [(e.clientX - rect.left) / rect.width, (rect.bottom - e.clientY) / rect.height] as const
}
field.onpointerdown = e => {
  if (camera || pointer !== undefined || e.button !== 0 || !startAudio()) return
  pointer = e.pointerId
  field.setPointerCapture(pointer)
  sound(...move(e))
  hint()
}
field.onpointermove = e => {
  if (camera) return
  if (pointer === e.pointerId) {
    const bounds = field.getBoundingClientRect()
    if (!e.buttons || e.clientX < bounds.left || e.clientX > bounds.right ||
        e.clientY < bounds.top || e.clientY > bounds.bottom) return release(e)
    sound(...move(e))
    hint()
  } else if (pointer === undefined && e.pointerType === 'mouse') {
    sound(move(e)[0], 0)
  }
}
function release(e: PointerEvent) {
  if (e.pointerId === pointer) {
    pointer = undefined
    sound(x, 0)
    hint()
  }
}
field.oncontextmenu = e => e.preventDefault()
field.onpointerup = field.onpointercancel = field.onlostpointercapture = release

function locate(selector: string, point: Point | undefined) {
  const node = get(selector)
  node.hidden = !point
  if (point) {
    node.style.left = point.x * 100 + '%'
    node.style.top = point.y * 100 + '%'
  }
}

function lost(message: string) {
  lastFrame = -Infinity
  gestures.reset()
  tune.reset()
  locate('#pitchHand', undefined)
  locate('#volumeHand', undefined)
  sound(x, 0)
  statusText.textContent = message
}

function receive(hands: TrackedHand[], time: number) {
  if (time < ignoreBefore || time <= lastFrame) return
  if (performance.now() - time >= staleMs) return lost('Кадры запаздывают')
  const result = gestures.read(hands, mode, time)
  if (result.error !== undefined) return lost(result.error)
  lastFrame = time
  locate('#pitchHand', result.lead)
  locate('#volumeHand', mode.two ? result.volume : undefined)
  sound(result.x, result.level)
  statusText.textContent = !result.armed ? 'Опустите ' + (mode.two ? mode.right ? 'левую ' : 'правую ' : '') + 'руку в нижнюю зону'
    : level ? 'Идёт игра' : 'Тишина · поднимите руку для звука'
}

function directions() {
  const lead = mode.right ? 'Правая' : 'Левая'
  const other = mode.right ? 'левая' : 'правая'
  get('#movement').textContent = mode.two ? lead + ' ↔ высота, ' + other + ' ↕ громкость' : 'Любая рука ↔ высота, ↕ громкость'
  get('#instructions').textContent = 'Двигайтесь вправо в фиолетовой зоне, чтобы повысить ноту. Вверх — громче, вниз до голубой зоны — пауза.'
  get('#range').style.left = (mode.two ? mode.right ? 51 : 9 : 15) + '%'
  get('#range').style.width = (mode.two ? 40 : 70) + '%'
}

button.onclick = () => {
  if (camera) return stop()
  stop()
  if (!startAudio()) return
  camera = new Camera(document.querySelector('video')!, receive,
    message => stop(message + ' Играйте мышью или касанием.'),
    message => { statusText.textContent = message })
  document.body.classList.add('live')
  get('#tracking').hidden = false
  get('#status svg').style.display = 'none'
  button.replaceChildren(createElement(Square), 'Стоп')
  button.classList.add('on')
  directions()
  lastStep = -1
  showLesson()
  void camera.start()
}

for (const selector of ['#mode', '#side']) {
  const options = document.querySelectorAll<HTMLButtonElement>(selector + ' button')
  options.forEach(option => option.onclick = () => {
    if (option.ariaPressed === 'true') return
    options.forEach(other => other.ariaPressed = String(other === option))
    if (selector === '#mode') mode.two = option.value === 'two'
    else mode.right = option.value === 'right'
    document.querySelectorAll<HTMLButtonElement>('#side button').forEach(b => b.disabled = !mode.two)
    get('#side').parentElement!.classList.toggle('disabled', !mode.two)
    directions()
    if (camera) {
      ignoreBefore = performance.now()
      lost('Покажите руки и опустите громкость')
    }
  })
}
get('#assist').onclick = () => {
  assisted = !assisted
  get('#assist').ariaChecked = String(assisted)
  get('#aidText').textContent = assisted ? 'Мягко выравнивает высоту звука' : 'Свободное скольжение и вибрато'
  tune.reset()
  sound(x, level)
}
get('#reset').onclick = () => {
  lesson = new Lesson()
  lastStep = -1
  showLesson()
}
get('#help').onclick = () => {
  stop()
  document.querySelector('dialog')!.showModal()
}
window.addEventListener('keydown', e => { if (e.key === 'Escape') stop() })
window.addEventListener('pagehide', () => stop())
window.addEventListener('blur', () => { if (pointer !== undefined) stop() })
document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })

let phase = 0, lastDraw = 0, decay = 0
function animate(now: number) {
  if (camera && lastFrame > -Infinity && now - lastFrame >= staleMs) lost('Нет новых кадров')
  lesson.update(now, pitch, level)
  showLesson()
  decay += (level - decay) * .12
  if (now - lastDraw > 32 && (level || decay > .001)) {
    phase += .016 + decay * .043
    draw(phase, decay, pitch)
    lastDraw = now
  }
  requestAnimationFrame(animate)
}
display()
hint()
animate(0)
