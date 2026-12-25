<script lang="ts">
  import { Mouse, Video, Volume2, VolumeX } from '@lucide/svelte'
  import type { Instrument } from '../instrument.svelte'
  import { hz, octaveOf } from '../engine/music'
  import Wave from './Wave.svelte'

  let { instrument }: { instrument: Instrument } = $props()
  let plot: HTMLDivElement
  const { notes, intervals, phrase } = $derived(instrument.music)
  const steps = $derived(intervals.length - 1)
  const dense = $derived(!instrument.assisted || steps === 12)
  const accidentals = $derived(intervals.some(i => notes[i].symbol.length > 1))
  const nearest = $derived(Math.round(instrument.pitch))
  const position = $derived(instrument.assisted ? intervals.indexOf(instrument.pitch) / steps : instrument.position)
  const output = $derived(instrument.level * instrument.masterVolume)

  function move(e: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (instrument.live) return
    if (instrument.pointer === e.pointerId) {
      const bounds = e.currentTarget.getBoundingClientRect()
      if (!e.buttons || e.clientX < bounds.left || e.clientX > bounds.right ||
          e.clientY < bounds.top || e.clientY > bounds.bottom) return instrument.release(e.pointerId)
    }
    const rect = plot.getBoundingClientRect()
    instrument.move(e, (e.clientX - rect.left) / rect.width, (rect.bottom - e.clientY) / rect.height)
  }

  function press(e: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (e.button !== 0 || !instrument.press(e.pointerId)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    move(e)
  }

  function release(e: PointerEvent) {
    instrument.release(e.pointerId)
  }
</script>

<section class={['screen', { live: instrument.live }]} aria-label="Инструмент">
  <div class="readout grid grid-cols-[1fr_auto_1fr] items-center">
    <div class="flex items-baseline gap-4 max-sm:gap-2">
      <strong id="note">{notes[nearest].name}<sub>{octaveOf(instrument.music.base + nearest)}</sub></strong>
      <span class="font-mono text-base font-medium text-phosphor max-sm:text-[13px]">{hz(instrument.absolutePitch).toFixed(1).replace('.', ',')} Гц</span>
    </div>
    <div id="status" role="status" class="flex items-center justify-center gap-2 text-center text-sm text-[#c5d2cd]">
      {#if instrument.live}<Video size={16} />{:else}<Mouse size={16} />{/if}
      {instrument.status}
    </div>
    <div class="flex items-center justify-end gap-3 text-phosphor max-sm:gap-1.5">
      {#if instrument.masterVolume}
        <Volume2 size={19} />
      {:else}
        <VolumeX size={19} class="text-signal" />
      {/if}
      <div class="bars flex gap-[3px]" aria-hidden="true">
        {#each Array(24) as _, i}
          <b class={{ on: i < output * 24 / 100 }}></b>
        {/each}
      </div>
      <span class="w-[4ch] text-right font-mono text-base max-sm:text-sm">{Math.round(output)}%</span>
    </div>
  </div>

  <div role="group" id="field" aria-label="Игровое поле. Вправо выше нота, вверх громче. Отпустите для паузы."
    onpointerdown={press} onpointermove={move} onpointerup={release} onpointercancel={release}
    onlostpointercapture={release} oncontextmenu={e => e.preventDefault()}>
    <div id="plot" bind:this={plot} class={{ dense, accidentals }} style:--columns={dense ? 36 : steps * 5}>
      {#each [100, 75, 50, 25, 0] as tick}
        <div class="horizontal" style:top={100 - tick + '%'}><span>{tick}%</span></div>
      {/each}
      {#each intervals as note, i}
        <div class={['guide', { selected: nearest === note, target: phrase[instrument.step] === note }]}
          data-note={note}
          style:left={(instrument.assisted ? i / steps : note / 12) * 100 + '%'}>
          <span data-symbol={notes[note].symbol}>{notes[note].name}</span>
        </div>
      {/each}
      <Wave pitch={instrument.pitch} level={instrument.level} />
      {#if instrument.detected && instrument.assisted}
        <div class="absolute top-0 size-2.5 -translate-1/2 rounded-full bg-white" style:left={instrument.position * 100 + '%'}></div>
      {/if}
      <div class={['cursor', { playing: instrument.level > 0 }]}
        style:left={position * 100 + '%'} style:bottom={instrument.level * 100 + '%'}></div>
    </div>
  </div>
</section>

<style>
  .screen {
    --pad: clamp(18px, 2.4vw, 32px);
    border-radius: 15px;
    background: radial-gradient(ellipse at 50% 45%, #1c3431, #112321 62%, #101e1d);
    color: #eef9f4;
    border: 4px solid #343734;
    box-shadow: inset 0 2px 6px #0009, 0 1px 1px 1px white, 0 -1px 2px 1px #0004;
    overflow: hidden;
  }
  .readout {
    min-height: clamp(72px, 9.5svh, 90px);
    padding: 10px var(--pad);
    border-bottom: 1px solid #a2dac22e;
    background: #04110e38;
  }
  #note { font-size: 34px; letter-spacing: -.05em; font-weight: 720; line-height: 1 }
  sub { font-size: .56em; bottom: -.12em; margin-left: .09em }
  .bars b { width: 4px; height: 17px; background: #39514d; border-radius: 1px }
  .bars b.on { background: var(--color-phosphor); box-shadow: 0 0 6px #82ffcb50 }
  #field {
    position: relative;
    height: clamp(240px, 100svh - 564px, 440px);
    cursor: crosshair;
    touch-action: none;
    user-select: none;
  }
  .live #field { cursor: auto; touch-action: auto; height: clamp(208px, 100svh - 684px, 375px) }
  #plot {
    position: absolute;
    inset: 30px 5% 62px calc(var(--pad) + 60px);
    pointer-events: none;
    container-type: inline-size;
    background-image: linear-gradient(90deg, #a4ffda0b 1px, transparent 1px),
      linear-gradient(#a4ffda0b 1px, transparent 1px);
    background-size: calc(100% / var(--columns)) 6.25%;
  }
  .horizontal { position: absolute; width: 100%; border-top: 1px dashed #bbe9df32 }
  .horizontal span {
    position: absolute;
    right: calc(100% + 24px);
    transform: translateY(-50%);
    font: 500 12px var(--font-mono);
    color: #a4b9b2;
  }
  .guide { position: absolute; height: 100%; width: 1px; background: #c1e3d738 }
  .guide::before, .guide::after {
    content: '';
    position: absolute;
    height: 6px;
    width: 1px;
    background: #88a09c;
  }
  .guide::before { bottom: 100% }
  .guide::after { top: 100% }
  .guide span {
    position: absolute;
    top: calc(100% + 15px);
    transform: translateX(-50%);
    color: #d3e2dd;
    font-size: 15px;
    line-height: 30px;
    font-weight: 700;
    text-align: center;
    min-width: 56px;
    border-radius: 5px;
  }
  .guide.target span { color: var(--color-signal); box-shadow: inset 0 0 0 1px #ff8248aa }
  .guide.selected { background: #ff8248a6 }
  .guide.selected span { background: var(--color-signal); color: #231f19; box-shadow: none }
  .cursor {
    position: absolute;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    transform: translate(-50%,50%);
    background: var(--color-signal);
    border: 2px solid #ffe6c9;
    box-shadow: 0 0 0 6px #ff712030, 0 0 16px #ff560977;
  }
  .cursor.playing { box-shadow: 0 0 0 8px #ff71203b, 0 0 24px #ff6a19 }
  @media (max-width: 940px) {
    .readout { grid-template-columns: auto 1fr auto; gap: 8px }
    #status { font-size: 12px }
    .bars b:nth-child(2n) { display:none }
    #note { font-size: 29px }
  }
  @media (max-width: 720px) {
    .readout { grid-template-columns: 1fr auto; min-height: 85px; padding: 15px 14px 10px }
    #status { grid-area: 2 / 1 / 3 / 3 }
    #plot { inset: 24px 7% 50px 13% }
    #field { height: clamp(245px, 39svh, 380px) }
    .horizontal span { right: calc(100% + 10px); font-size: 10px }
    .guide span { min-width: 36px; font-size: 13px; top: calc(100% + 13px); line-height: 25px }
    .cursor { width: 13px; height: 13px }
  }
  @media (max-width: 480px) {
    .screen { border-width: 3px; border-radius: 11px }
    #note { font-size: 25px }
    .bars { gap: 2px }
    .bars b { width: 3px; height: 14px }
    #plot { left: 15% }
    .horizontal span { font-size: 9px; right: calc(100% + 13px) }
    .guide span { min-width: 29px; font-size: 11px }
  }
  @media (max-width: 389px) {
    .bars { display: none }
    .guide span { min-width: 24px; font-size: 10px }
    #plot { left: 16% }
    .horizontal span { right: calc(100% + 12px) }
  }
  .dense .guide span { min-width: min(7cqw, 56px); padding: 0 2px }
  @container (width < 600px) {
    .dense .guide span { font-size: 0; padding: 0 1px }
    .dense .guide span::after { content: attr(data-symbol); font-size: clamp(10px, 4cqw, 13px) }
  }
  @container (width < 300px) {
    .accidentals .guide span { font-size: 0 }
    .accidentals .guide span::after { content: attr(data-symbol); font-size: 11px }
  }
</style>
