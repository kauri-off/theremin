<script lang="ts">
  import type { Instrument } from '../instrument.svelte'
  import type { Point } from '../engine/tracking'

  let { instrument, video = $bindable() }: { instrument: Instrument, video?: HTMLVideoElement } = $props()
  const mode = $derived(instrument.mode)
  const frame = $derived(instrument.detected)
  const tips = $derived(frame?.volume.points)
  const pinch = $derived(instrument.pinch)
  const calibrating = $derived(instrument.calibrating)
  const bounds = $derived(calibrating ? instrument.draft : instrument.bounds)
  const lead = $derived(mode.right ? 'Правая' : 'Левая')
  const other = $derived(mode.right ? 'левая' : 'правая')
  const chains = [[0,1,2,3,4], [5,6,7,8], [9,10,11,12], [13,14,15,16], [17,18,19,20], [0,5,9,13,17,0]]

  function showCalibration(node: HTMLButtonElement) {
    node.focus({ preventScroll: true })
    node.closest('section')?.scrollIntoView({ block: 'center' })
  }
</script>

{#snippet marker(point: Point, volume = false)}
  <b class={['absolute size-3 -translate-1/2 rounded-full border-2 border-white shadow-sm', volume ? 'bg-phosphor' : 'bg-accent']}
    style:left={point.x * 100 + '%'} style:top={point.y * 100 + '%'}></b>
{/snippet}

<section hidden={!instrument.live} class={['mt-4 flex items-center gap-4 border-b border-divider pb-4 sm:gap-6', { 'max-sm:flex-col': calibrating }]}>
  <div class={['relative shrink-0 overflow-hidden rounded-lg bg-ink', calibrating ? 'w-full max-w-72 sm:w-2/5' : 'w-2/5 max-w-56']}>
    <video bind:this={video} playsinline muted class="w-full -scale-x-100"></video>
    {#if bounds}
      <div class="absolute inset-y-0 border-x border-dashed border-signal bg-signal/15"
        style:left={bounds.left * 100 + '%'} style:width={(bounds.right - bounds.left) * 100 + '%'}></div>
      {#if !pinch}
        <div class="absolute inset-x-0 bottom-0 border-t border-dashed border-phosphor bg-phosphor/25"
          style:height={bounds.quiet * 100 + '%'}></div>
      {/if}
    {/if}
    {#if instrument.tracking.skeleton || tips && pinch}
      <svg class="absolute inset-0 size-full drop-shadow-sm" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">
        {#if instrument.tracking.skeleton}
          {#each instrument.hands as hand}
            <g stroke="white" fill="none" stroke-linecap="round" stroke-linejoin="round">
              {#each chains as chain}
                <polyline vector-effect="non-scaling-stroke" stroke-width="1.5"
                  points={chain.map(i => [hand.points[i].x * 1000, hand.points[i].y * 1000].join(',')).join(' ')} />
              {/each}
              {#each hand.points as p}
                <circle cx={p.x * 1000} cy={p.y * 1000} r="6" fill="var(--color-ink)" vector-effect="non-scaling-stroke" />
              {/each}
            </g>
          {/each}
        {/if}
        {#if pinch && tips}
          <line x1={tips[4].x * 1000} y1={tips[4].y * 1000} x2={tips[8].x * 1000} y2={tips[8].y * 1000}
            vector-effect="non-scaling-stroke" stroke="var(--color-phosphor)" stroke-width="3" stroke-linecap="round" />
        {/if}
      </svg>
    {/if}
    {#if frame}
      {#if pinch}
        {@render marker(frame.volume.points[4], true)}
        {@render marker(frame.volume.points[8], true)}
      {:else if frame.volumePoint && (mode.two || instrument.tracking.pitch !== instrument.tracking.volume)}
        {@render marker(frame.volumePoint, true)}
      {/if}
      {@render marker(frame.pitchPoint)}
    {/if}
  </div>
  <div>
    <h2 id="movement" class="text-sm font-extrabold sm:text-base">
      {#if mode.two}
        {lead} ↔ высота, {other} {pinch ? 'управляет громкостью щипком' : '↕ громкость'}
      {:else}
        Любая рука ↔ высота, {pinch ? 'щипок — громкость' : '↕ громкость'}
      {/if}
    </h2>
    {#if calibrating}
      <p class="mt-1 text-xs text-muted sm:text-sm">
        Проведите {mode.two ? 'ведущей рукой' : 'рукой'} от левой границы удобного диапазона до правой.
        {#if pinch}
          Сомкните и разведите большой и указательный пальцы{mode.two ? ' второй руки' : ''}.
        {:else}
          Опустите и поднимите {mode.two ? 'вторую руку' : 'кисть'}.
        {/if}
        Во время калибровки звук отключён.
      </p>
      <p class="my-2 text-sm font-bold">{instrument.hint || 'Диапазон готов'}</p>
      <div class="flex gap-3 text-[13px]">
        <button class="key key-dark h-9 px-3 disabled:opacity-50" disabled={!!instrument.hint}
          onclick={() => instrument.endCalibration('save')}>Сохранить</button>
        <button class="h-9 px-2" {@attach showCalibration} onclick={() => instrument.endCalibration()}>Отмена</button>
      </div>
    {:else}
      <p class="mt-1 text-xs text-muted sm:text-sm">
        Вправо в оранжевой зоне — выше нота.
        {pinch ? 'Сомкните большой и указательный пальцы для паузы. Разведите для звука.' : 'Вверх — громче, вниз до бирюзовой зоны — пауза.'}
      </p>
    {/if}
  </div>
</section>
