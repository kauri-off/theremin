<script lang="ts">
  import { onMount } from 'svelte'

  let { pitch, level }: { pitch: number, level: number } = $props()
  let canvas: HTMLCanvasElement
  let frame = 0
  let phase = 0
  let amplitude = 0
  let last = 0

  function draw() {
    const ctx = canvas.getContext('2d')!
    const w = canvas.width, h = canvas.height
    if (!w || !h || !canvas.clientWidth) return
    const ratio = w / canvas.clientWidth
    ctx.clearRect(0, 0, w, h)
    const color = ctx.createLinearGradient(0, 0, w, 0)
    color.addColorStop(0, '#39c7bb')
    color.addColorStop(.33, '#86ffda')
    color.addColorStop(.68, '#43d8cd')
    color.addColorStop(1, '#aaffcf')
    ctx.strokeStyle = color
    ctx.globalCompositeOperation = 'lighter'
    const steps = Math.ceil(w / (3 * ratio))
    const cycles = 2.15 + pitch * amplitude * .056
    for (let j = 0; j <= 56; j++) {
      const t = j / 56
      ctx.beginPath()
      for (let i = 0; i <= steps; i++) {
        const x = i / steps
        const a = 2 * Math.PI * x
        const envelope = .19 + .81 * Math.sin(Math.PI * x) ** .68
        const bend = .58 * Math.sin(a * 1.65 + phase * .35) + .32 * Math.cos(a * 2.8)
        const y = Math.sin(a * cycles - phase - 1.02 + bend + t * 1.6) * (.8 - .55 * t)
          + .28 * Math.sin(a * 3.15 + phase * .52 - t * 3.4)
          + .14 * Math.cos(a * 1.25 - phase * .6 + t * 4.1)
        ctx.lineTo(x * w, h * (.5 - y * envelope * (.355 + amplitude * .065)))
      }
      ctx.lineWidth = ratio * (j ? .86 : 1.6)
      ctx.globalAlpha = j ? .17 + .39 * (1 - t) ** 3 : .94
      ctx.stroke()
      if (!j) {
        ctx.globalAlpha = .06
        ctx.lineWidth = ratio * 8
        ctx.stroke()
      }
    }
  }

  function animate(now: number) {
    if (now - last >= 1000 / 40) {
      const dt = Math.min(60, now - last)
      last = now
      amplitude += (level - amplitude) * (1 - Math.exp(-dt / 85))
      phase += dt * (.001 + amplitude * .002)
      draw()
    }
    frame = level || amplitude > .001 ? requestAnimationFrame(animate) : 0
  }

  $effect(() => {
    if (level && !frame) frame = requestAnimationFrame(animate)
  })

  onMount(() => {
    const observer = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio, 2)
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
      draw()
    })
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  })
</script>

<canvas aria-hidden="true" class="pointer-events-none absolute inset-0 size-full" bind:this={canvas}></canvas>
