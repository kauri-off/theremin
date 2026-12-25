import { hz } from './music'
import { staleMs } from './gestures'

export class Synth {
  private ctx = new AudioContext({ latencyHint: 'interactive' })
  private oscillator = this.ctx.createOscillator()
  private gain = this.ctx.createGain()
  private output = this.ctx.createGain()
  private level = 0

  constructor(masterVolume: number) {
    const harmonics = new Float32Array([0, 1, 0.14, 0.042, 0.016])
    this.oscillator.setPeriodicWave(this.ctx.createPeriodicWave(new Float32Array(5), harmonics))
    this.gain.gain.value = 0
    this.output.gain.value = masterVolume / 100
    this.oscillator.connect(this.gain).connect(this.output).connect(this.ctx.destination)
    this.oscillator.start()
  }

  setMasterVolume(percent: number) {
    this.output.gain.setTargetAtTime(percent / 100, this.ctx.currentTime, 0.012)
  }

  resume() {
    return this.ctx.resume()
  }

  play(pitch: number, level: number, frameTime?: number) {
    const t = this.ctx.currentTime
    const frequency = this.oscillator.frequency
    frequency.cancelScheduledValues(t)
    frequency.setTargetAtTime(hz(pitch), t, this.level ? 0.009 : 0.003)
    const gain = this.gain.gain
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(0.32 * level ** 1.5, t, level > this.level ? 0.022 : 0.014)
    if (level && frameTime !== undefined) {
      const remaining = Math.max(0, frameTime + staleMs - performance.now())
      gain.setTargetAtTime(0, t + remaining / 1000, 0.014)
    }
    this.level = level
  }

  close() {
    const t = this.ctx.currentTime
    this.gain.gain.cancelScheduledValues(t)
    this.gain.gain.setTargetAtTime(0, t, 0.014)
    this.oscillator.stop(t + 0.12)
    setTimeout(() => this.ctx.close(), 160)
  }
}
