<script lang="ts">
  import type { Instrument } from '../instrument.svelte'

  let { instrument, video = $bindable() }: { instrument: Instrument, video?: HTMLVideoElement } = $props()
  const mode = $derived(instrument.mode)
</script>

<section hidden={!instrument.live} class="mt-4 flex items-center gap-4 border-b border-divider pb-4 sm:gap-6">
  <div class="relative w-1/3 max-w-48 shrink-0 overflow-hidden rounded-lg bg-ink">
    <video bind:this={video} playsinline muted class="w-full -scale-x-100"></video>
    <div class="absolute inset-y-0 border-x border-dashed border-signal bg-signal/15"
      style:left={mode.two ? mode.right ? '51%' : '9%' : '15%'} style:width={mode.two ? '40%' : '70%'}></div>
    <div class="absolute inset-x-0 bottom-0 h-[28%] border-t border-dashed border-phosphor bg-phosphor/25"></div>
    {#each [instrument.lead, instrument.volume] as hand, i}
      {#if hand}
        <b class={['absolute size-3.5 -translate-1/2 rounded-full border-2 border-white', i ? 'bg-phosphor' : 'bg-accent']}
          style:left={hand.x * 100 + '%'} style:top={hand.y * 100 + '%'}></b>
      {/if}
    {/each}
  </div>
  <div>
    <h2 id="movement" class="text-sm font-extrabold sm:text-base">
      {mode.two ? (mode.right ? 'Правая ↔ высота, левая ↕ громкость' : 'Левая ↔ высота, правая ↕ громкость') : 'Любая рука ↔ высота, ↕ громкость'}
    </h2>
    <p class="mt-1 text-xs text-muted sm:text-sm">Вправо в оранжевой зоне — выше нота. Вверх — громче, вниз до бирюзовой зоны — пауза.</p>
  </div>
</section>
