export function waves(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const mist = document.createElement('canvas')
  const base = mist.getContext('2d')!
  let w = 0, h = 0
  let ink: CanvasGradient
  const colors = ['#496aff','#518aff','#47dcff','#7598ff','#9061ff','#bb7aff','#e37dff','#956aff','#7357ff']

  function resize() {
    const dpr = Math.min(window.devicePixelRatio, 2)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = mist.width = w * dpr
    canvas.height = mist.height = h * dpr
    ctx.scale(dpr, dpr)
    base.scale(dpr, dpr)
    ink = ctx.createLinearGradient(0, 0, w, 0)
    colors.forEach((c, i) => ink.addColorStop(i / (colors.length - 1), c))
    for (const [x, y, i] of [[.23, .6, 2], [.51, .58, 4], [.77, .5, 6]]) {
      const glow = base.createRadialGradient(x*w, y*h, 0, x*w, y*h, h*.65)
      glow.addColorStop(0, colors[i] + '21')
      glow.addColorStop(1, colors[i] + '00')
      base.fillStyle = glow
      base.fillRect(0, 0, w, h)
    }
    let seed = 59
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < w; i++) {
      const x = random(), y = (random() + random() + random()) / 3
      base.fillStyle = colors[Math.floor(x * colors.length)]
      base.globalAlpha = random() ** 2 * .7
      base.beginPath()
      base.arc(w*x, h*(.12 + y*.87), random()*.95, 0, Math.PI*2)
      base.fill()
    }
  }

  function draw(phase: number, level: number, pitch: number) {
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(mist, 0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = ink
    const steps = Math.ceil(w / 4)
    for (let layer = 0; layer < 3; layer++) {
      const count = layer === 0 ? 56 : 32
      for (let j = 0; j <= count; j++) {
        const f = j / count
        ctx.beginPath()
        for (let k = 0; k <= steps; k++) {
          const x = k / steps
          const t = x * 2 * Math.PI
          const a = phase + pitch * .035
          const b = Math.sin(t * 1.24 + a * .38)
          const strength = .48 + .52 * Math.sin(x*Math.PI)
          const v = layer === 0
            ? .22 * Math.sin(2.24*t + 1.85 + f*1.72 + a) * (.78 + .22*Math.cos(t*2 - f*4)) + .065 * Math.cos(t*1.5 - f*3 - a) + .11 * (f-.5)
            : layer === 1
              ? .135 * Math.cos(t*1.75 + f*1.75 - a*.8) - .08 * Math.cos(t*2.7 + f*2.1 + a)
              : .1 * Math.sin(t*2.84 - f*1.64 + a*.6) + .068 * Math.sin(t*1.2 - a) + .07*(f-.5)
          const y = .55 + .032*b + v * strength * (1 + level*.38)
          ctx.lineTo(x*w, y*h)
        }
        ctx.globalAlpha = (layer === 0 ? .46 : .23) * (.18 + .82 * (1-f)**2)
        ctx.lineWidth = j === 0 ? 1.6 : .83
        ctx.stroke()
        if (j === 0) {
          ctx.globalAlpha = layer ? .035 : .075
          ctx.lineWidth = 9
          ctx.stroke()
        }
      }
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
  new ResizeObserver(() => { resize(); draw(0,0,0) }).observe(canvas)
  return draw
}
