import { Camera } from './engine/camera'
import { Gestures, staleMs, type GestureFrame } from './engine/gestures'
import { Calibration, calibrationHint, defaultBounds, profile, type Bounds, type Hand, type Mode, type Tracking } from './engine/tracking'
import { buildTuning, clamp, defaultTuning, Intonation, Lesson, type Tuning } from './engine/music'
import { Synth } from './engine/synth'
import { defaults, loadSettings, saveSettings } from './settings'

export class Instrument {
  mode = $state.raw<Mode>({ right: defaults.right, two: defaults.two })
  assisted = $state(defaults.assisted)
  masterVolume = $state(defaults.masterVolume)
  tuning = $state.raw<Tuning>(defaultTuning)
  music = $derived(buildTuning(this.tuning))
  position = $state(0)
  pitch = $state(0)
  absolutePitch = $derived(this.music.base + this.pitch)
  level = $state(0)
  step = $state(0)
  pointer = $state<number>()
  hands = $state.raw<Hand[]>([])
  detected = $state.raw<GestureFrame>()
  tracking = $state.raw(defaults.tracking)
  pinch = $derived(this.tracking.volume === 'pinch')
  private calibrations = $state.raw(defaults.calibrations)
  private profile = $derived(profile(this.mode, this.tracking))
  calibrated = $derived(this.calibrations[this.profile])
  bounds = $derived(this.calibrated ?? defaultBounds(this.mode, this.pinch))
  private calibration = $state.raw<Calibration>()
  calibrating = $derived(!!this.calibration)
  draft = $state.raw<Bounds>()
  hint = $derived(this.draft ? calibrationHint(this.draft, this.pinch) : 'Покажите руки в кадре')
  error = $state('')
  private message = $state('')
  private camera = $state.raw<Camera>()
  live = $derived(!!this.camera)
  status = $derived.by(() => {
    if (!this.masterVolume && (!this.live || this.level)) return 'Звук выключен · прибавьте громкость'
    if (this.live) return this.message
    if (this.pointer === undefined) return 'Зажмите и ведите по полю'
    return this.level ? 'Отпустите для паузы' : 'Ведите вверх для звука'
  })

  private synth?: Synth
  private lesson = new Lesson(this.music.phrase)
  private tune = new Intonation()
  private gestures = new Gestures()
  private lastFrame = -Infinity
  private ignoreBefore = 0
  private frame = 0

  restoreSettings() {
    const { right, two, assisted, masterVolume, tracking, calibrations, ...tuning } = loadSettings()
    this.mode = { right, two }
    this.assisted = assisted
    this.masterVolume = masterVolume
    this.tracking = tracking
    this.calibrations = calibrations
    this.tuning = tuning
    this.resetLesson()
  }

  persistSettings() {
    saveSettings({
      ...this.mode, ...this.tuning, assisted: this.assisted, masterVolume: this.masterVolume,
      tracking: this.tracking, calibrations: this.calibrations,
    })
  }

  setMasterVolume(percent: number) {
    this.masterVolume = percent
    this.synth?.setMasterVolume(percent)
  }

  resetLesson() {
    this.lesson = new Lesson(this.music.phrase)
    this.step = 0
  }

  private tick = (now: number) => {
    this.frame = 0
    if (now - this.lastFrame >= staleMs && this.hands.length) {
      this.lost('Нет новых кадров')
      return
    }
    this.lesson.update(now, this.pitch, this.masterVolume ? this.level : 0)
    this.step = this.lesson.index
    if (this.level || this.hands.length) this.frame = requestAnimationFrame(this.tick)
  }

  private sound(position: number, volume: number) {
    this.position = clamp(position)
    this.level = clamp(volume)
    this.pitch = this.tune.pitch(this.position, this.assisted, this.music.intervals)
    this.synth?.play(this.absolutePitch, this.level, this.live ? this.lastFrame : undefined)
    if (!this.frame) this.tick(performance.now())
  }

  private startAudio() {
    try {
      const voice = this.synth ??= new Synth(this.masterVolume)
      voice.resume().catch(() => {
        if (voice === this.synth) this.stop('Не удалось запустить звук. Проверьте настройки браузера.')
      })
      return true
    } catch {
      this.stop('Браузер не поддерживает синтез звука.')
      return false
    }
  }

  press(id: number) {
    if (this.live || this.pointer !== undefined || !this.startAudio()) return false
    this.pointer = id
    return true
  }

  move(event: PointerEvent, position: number, level: number) {
    if (this.live) return
    if (this.pointer === event.pointerId) this.sound(position, level)
    else if (this.pointer === undefined && event.pointerType === 'mouse') this.sound(position, 0)
  }

  release(id: number) {
    if (this.pointer !== id) return
    this.pointer = undefined
    this.sound(this.position, 0)
  }

  setTuning(change: Partial<Tuning>) {
    if (change.scale && change.scale !== this.tuning.scale) this.tune.reset()
    this.tuning = { ...this.tuning, ...change }
    this.resetLesson()
    this.sound(this.position, this.level)
    this.persistSettings()
  }

  setAssisted(enabled: boolean) {
    this.assisted = enabled
    this.persistSettings()
    this.tune.reset()
    this.sound(this.position, this.level)
  }

  setMode(mode: Mode) {
    this.mode = mode
    this.persistSettings()
    this.endCalibration()
  }

  setTracking(change: Partial<Tracking>) {
    this.tracking = { ...this.tracking, ...change }
    this.persistSettings()
    if (change.pitch || change.volume) this.endCalibration()
  }

  startCalibration(video: HTMLVideoElement) {
    if (!this.live) this.toggleCamera(video)
    if (!this.live) return
    this.calibration = new Calibration()
    this.ignoreBefore = performance.now()
    this.resetTracking('Покажите руки в кадре')
  }

  endCalibration(action: 'save' | 'reset' | 'cancel' = 'cancel') {
    if (action !== 'cancel') {
      const updated = { ...this.calibrations }
      if (action === 'reset') delete updated[this.profile]
      else if (this.draft && !this.hint) updated[this.profile] = this.draft
      else return
      this.calibrations = updated
      this.persistSettings()
    }
    this.calibration = undefined
    this.draft = undefined
    if (this.live) {
      this.ignoreBefore = performance.now()
      this.resetTracking(this.pinch ? 'Сомкните пальцы' : 'Опустите руку в нижнюю зону')
    }
  }

  toggleCamera(video: HTMLVideoElement) {
    if (this.live) return this.stop()
    this.stop()
    if (!this.startAudio()) return
    this.camera = new Camera(video, this.receive,
      message => this.stop(message + ' Играйте мышью или касанием.'),
      message => { this.message = message })
    void this.camera.start()
  }

  private receive = (hands: Hand[], time: number) => {
    if (time < this.ignoreBefore || time <= this.lastFrame) return
    if (performance.now() - time >= staleMs) return this.lost('Кадры запаздывают')
    const result = this.gestures.read(hands, this.mode, time, this.tracking, this.bounds)
    if (result.error !== undefined) {
      if (result.hold && this.detected && !this.calibration) return
      return this.lost(result.error, hands, time)
    }
    this.hands = hands
    this.lastFrame = time
    this.detected = result
    if (this.calibration) {
      this.calibration.add(result.rawX, result.rawLevel, this.pinch)
      this.draft = this.calibration.bounds
      this.message = this.hint || 'Диапазон готов · сохраните калибровку'
      this.sound(result.x, 0)
      return
    }
    this.sound(result.x, result.level)
    const side = this.mode.two ? this.mode.right ? 'левую ' : 'правую ' : ''
    if (this.pinch) {
      this.message = !result.armed ? 'Сомкните большой и указательный пальцы'
        : this.level ? 'Идёт игра' : 'Тишина · разведите пальцы для звука'
      return
    }
    this.message = !result.armed ? 'Опустите ' + side + 'руку в нижнюю зону'
      : this.level ? 'Идёт игра' : 'Тишина · поднимите руку для звука'
  }

  private resetTracking(message: string) {
    this.gestures.reset()
    this.lost(message)
  }

  private lost(message: string, hands: Hand[] = [], time = -Infinity) {
    this.message = message
    this.hands = hands
    this.lastFrame = time
    this.detected = undefined
    this.calibration?.interrupt()
    this.gestures.interrupt()
    this.tune.reset()
    this.sound(this.position, 0)
  }

  stop(error = '') {
    this.camera?.stop()
    this.camera = undefined
    this.calibration = undefined
    this.draft = undefined
    this.synth?.close()
    this.synth = undefined
    this.pointer = undefined
    this.error = error
    if (this.frame) cancelAnimationFrame(this.frame)
    this.frame = 0
    this.resetTracking('')
  }
}
