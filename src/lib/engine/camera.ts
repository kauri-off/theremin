import type { Hand } from './tracking'

export class Camera {
  private stream?: MediaStream
  private worker?: Worker
  private stopped = false
  private frame = 0
  private timer = 0
  private videoTime = -1
  private busy = false

  constructor(
    private video: HTMLVideoElement,
    private receive: (hands: Hand[], time: number) => void,
    private failed: (message: string) => void,
    private status: (message: string) => void,
  ) {}

  async start() {
    if (!navigator.mediaDevices?.getUserMedia)
      return this.failed('Камера недоступна. Откройте сайт через HTTPS или localhost.')
    this.status('Разрешите доступ к камере')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false,
      })
      if (this.stopped) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      this.stream = stream
      const track = stream.getVideoTracks()[0]
      track.onended = () => this.fail('Камера отключена.')
      track.onmute = () => this.fail('Камера перестала передавать видео.')
      this.video.srcObject = stream
      this.timer = window.setTimeout(() => this.fail('Камера не передаёт видео.'), 8000)
      await this.video.play()
    } catch (error) {
      this.fail(error instanceof DOMException && error.name === 'NotAllowedError'
        ? 'Нет доступа к камере. Проверьте разрешение в браузере.'
        : 'Не удалось включить камеру. Проверьте подключение и доступ.')
      return
    }
    if (this.stopped) return
    clearTimeout(this.timer)
    this.status('Загрузка модели…')
    const modelError = 'Не удалось загрузить модель распознавания.'
    this.timer = window.setTimeout(() => this.fail(modelError), 20000)
    try {
      const worker = this.worker = new Worker(new URL('./tracker.worker.ts', import.meta.url), { type: 'module' })
      worker.onerror = () => this.fail(modelError)
      worker.onmessage = ({ data }) => {
        if (this.stopped) return
        if (data.error) return this.fail(data.time ? 'Ошибка распознавания.' : modelError)
        clearTimeout(this.timer)
        this.timer = window.setTimeout(() => this.fail('Распознавание остановилось.'), 5000)
        if (data.ready) {
          this.status('Ищу руки…')
          this.schedule()
        } else {
          this.busy = false
          this.receive(data.hands, data.time)
        }
      }
      worker.postMessage({ model: new URL('hand_landmarker.task', document.baseURI).href })
    } catch {
      this.fail(modelError)
    }
  }

  private schedule() {
    this.frame = this.video.requestVideoFrameCallback?.(this.capture) ?? requestAnimationFrame(this.capture)
  }

  private capture = async (now: number, info?: VideoFrameCallbackMetadata) => {
    if (this.stopped) return
    this.schedule()
    const frame = info?.mediaTime ?? this.video.currentTime
    if (this.busy || this.video.readyState < 2 || frame === this.videoTime) return
    this.videoTime = frame
    this.busy = true
    const time = Math.min(now, info?.captureTime ?? now)
    try {
      const bitmap = await createImageBitmap(this.video)
      if (this.stopped) bitmap.close()
      else this.worker!.postMessage({ bitmap, time }, [bitmap])
    } catch {
      this.fail('Не удалось получить кадр с камеры.')
    }
  }

  private fail(message: string) {
    if (!this.stopped) this.failed(message)
  }

  stop() {
    this.stopped = true
    clearTimeout(this.timer)
    if ('cancelVideoFrameCallback' in this.video) this.video.cancelVideoFrameCallback(this.frame)
    else cancelAnimationFrame(this.frame)
    this.worker?.terminate()
    this.stream?.getTracks().forEach(track => track.stop())
    this.video.srcObject = null
  }
}
