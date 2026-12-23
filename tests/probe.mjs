import { readFile } from 'node:fs/promises'

export async function setup(page) {
  const image = (await readFile(new URL('fixtures/right_hands.jpg',import.meta.url))).toString('base64')
  await page.addInitScript(src => {
    const raw = AudioNode.prototype.connect
    window.contexts = []
    window.pcm = []
    window.messages = []
    window.streams = []
    window.requests = 0
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        window.worker = this
        this.addEventListener('message', e => window.messages.push({...e.data, delay:performance.now()-e.data.time}))
      }
    }
    AudioNode.prototype.connect = function(target, ...args) {
      if (target instanceof AudioDestinationNode) {
        const ctx = this.context
        window.contexts.push(ctx)
        const code = `class Monitor extends AudioWorkletProcessor {
          process(input) {
            if (input[0][0]) this.port.postMessage(input[0][0])
            return true
          }
        }
        registerProcessor('monitor', Monitor)`
        ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], {type:'text/javascript'}))).then(() => {
          if (ctx.state === 'closed') return
          const node = new AudioWorkletNode(ctx, 'monitor')
          node.port.onmessage = ({ data }) => window.pcm.push(...data)
          raw.call(this, node)
          raw.call(node, target)
        })
      }
      return raw.call(this, target, ...args)
    }
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const ctx = canvas.getContext('2d')
    const photo = new Image()
    photo.src = 'data:image/jpeg;base64,' + src
    window.hands = []
    function draw() {
      ctx.fillStyle = 'white'
      ctx.fillRect(0,0,640,480)
      for (const [x,y,flip] of window.hands) {
        ctx.save()
        ctx.translate((1-x)*640, y*480)
        if (flip) ctx.scale(-1,1)
        ctx.drawImage(photo,360,0,360,382,-91,-123,180,191)
        ctx.restore()
      }
    }
    navigator.mediaDevices.getUserMedia = async () => {
      window.requests++
      if (window.deny) throw new DOMException('Denied', 'NotAllowedError')
      if (window.delayed) await new Promise(resolve => window.allow = resolve)
      await photo.decode()
      draw()
      const stream = canvas.captureStream(30)
      window.streams.push(stream)
      const timer = setInterval(() => stream.active ? draw() : clearInterval(timer),33)
      return stream
    }
    window.stats = (ms = 115, end = window.pcm.length) => {
      const rate = window.contexts.at(-1).sampleRate
      const samples = window.pcm.slice(Math.max(0, end - Math.round(rate * ms / 1000)), end)
      let total = 0, peak = 0, delta = 0
      const edges = []
      samples.forEach((value,i) => {
        total += value*value
        peak = Math.max(peak,Math.abs(value))
        if (i) {
          const prev = samples[i-1]
          delta = Math.max(delta, Math.abs(prev-value))
          if (prev <= 0 && value > 0) edges.push(i - value/(value-prev))
        }
      })
      return { freq: rate * (edges.length - 1) / (edges.at(-1) - edges[0]), rms: Math.sqrt(total/samples.length), peak, delta, size:samples.length }
    }
  },image)
}
