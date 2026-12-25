<script lang="ts">
  import { ChevronDown, ScanLine, SlidersHorizontal } from '@lucide/svelte'
  import { pointNames, type Anchor, type Tracking } from '../engine/tracking'
  import type { Instrument } from '../instrument.svelte'

  let { instrument, video }: { instrument: Instrument, video?: HTMLVideoElement } = $props()
  const tracking = $derived(instrument.tracking)
</script>

{#snippet points()}
  {#each Object.entries(pointNames) as [key, name]}
    <option value={key}>{name}</option>
  {/each}
{/snippet}

<details class="group mt-4 text-sm">
  <summary class="mx-auto flex min-h-9 w-fit cursor-pointer items-center gap-2 rounded-md px-2 text-[13px] font-bold text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-teal-700">
    <SlidersHorizontal size={15} />Настройки камеры
    <ChevronDown size={16} class="group-open:rotate-180" />
  </summary>
  <div class="mt-2 grid items-end gap-4 border-t border-divider pt-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:gap-6">
    <label>
      Высота ноты ↔
      <span class="relative mt-1.5 block">
        <select class="key" aria-label="Точка высоты ноты" value={tracking.pitch}
          onchange={e => instrument.setTracking({ pitch: e.currentTarget.value as Anchor })}>
          {@render points()}
        </select>
        <ChevronDown size={15} class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
      </span>
    </label>
    <label>
      Громкость
      <span class="relative mt-1.5 block">
        <select class="key" aria-label="Управление громкостью" value={tracking.volume}
          onchange={e => instrument.setTracking({ volume: e.currentTarget.value as Tracking['volume'] })}>
          <option value="pinch">Щипок</option>
          <optgroup label="Движение вверх и вниз">{@render points()}</optgroup>
        </select>
        <ChevronDown size={15} class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
      </span>
    </label>
    <label class="flex min-h-10 cursor-pointer items-center gap-2">
      <input type="checkbox" class="size-4 accent-teal-800" checked={tracking.skeleton}
        onchange={e => instrument.setTracking({ skeleton: e.currentTarget.checked })}>
      Скелет кистей
    </label>
    <div class="flex flex-wrap items-center gap-3">
      <button class="key min-h-10 px-3 text-[13px] disabled:opacity-50" disabled={instrument.calibrating}
        onclick={() => video && instrument.startCalibration(video)}>
        <ScanLine size={17} />{instrument.live ? 'Калибровка' : 'Калибровка с камерой'}
      </button>
      {#if instrument.calibrated && !instrument.calibrating}
        <button class="text-xs text-muted underline underline-offset-2" aria-label="Сбросить калибровку"
          onclick={() => instrument.endCalibration('reset')}>Сбросить</button>
      {/if}
    </div>
  </div>
  {#if instrument.pinch}
    <p class="mt-3 text-center text-xs text-muted">Соедините большой и указательный пальцы для паузы. Чем шире щипок, тем громче звук.</p>
  {/if}
</details>

<style>
  summary::-webkit-details-marker { display: none }
  label { min-width: 0; font-size: 13px; font-weight: 750 }
  select {
    appearance: none;
    cursor: pointer;
    width: 100%;
    height: 38px;
    padding: 0 32px 0 12px;
    display: block;
    text-overflow: ellipsis;
  }
  select:focus-visible { outline: 3px solid #177164; outline-offset: 3px }
</style>
