<script lang="ts">
  import { Select } from 'bits-ui'
  import { Minus, Plus, ChevronDown, Check } from '@lucide/svelte'
  import { scales, minOctave, maxOctave, noteName, type Scale } from '../engine/music'
  import type { Instrument } from '../instrument.svelte'

  type Choice = { value: string, label: string, short: string }
  let { instrument }: { instrument: Instrument } = $props()
  const { root, octave, scale } = $derived(instrument.tuning)
  const roots = $derived(Array.from({ length: 12 }, (_, key) => {
    const { name, symbol } = noteName(key, scale)
    return { value: String(key), label: name + ' · ' + symbol, short: name }
  }))
  const tonic = $derived(instrument.music.notes[0].symbol)
  const compact: Partial<Record<Scale, string>> = {
    majorPentatonic: 'Маж. пент.',
    minorPentatonic: 'Мин. пент.',
    chromatic: 'Хромат.',
  }
  const modes = Object.entries(scales).map(([value, { label }]) => ({
    value, label, short: compact[value as Scale] ?? label,
  }))
  const currentMode = $derived(modes.find(mode => mode.value === scale)!)
</script>

{#snippet picker(title: string, items: Choice[], current: Choice, select: (v: string) => void)}
  <div class="setting">
    <span>{title}</span>
    <Select.Root type="single" {items} value={current.value} onValueChange={select} allowDeselect={false}>
      <Select.Trigger aria-label={title} title={current.label} class="key h-9 w-full min-w-0 justify-between px-3 max-sm:gap-1 max-sm:px-2">
        <span class="max-[670px]:hidden">{current.label}</span>
        <span class="min-[670px]:hidden">{current.short}</span>
        <ChevronDown size={15} class="text-muted" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content sideOffset={6} collisionPadding={10} align="start"
          class="z-30 max-h-[min(320px,var(--bits-floating-available-height))] min-w-40 overflow-y-auto rounded-xl border border-divider bg-[#faf9f5] p-1.5 text-sm shadow-lg">
          {#each items as item}
            <Select.Item value={item.value} label={item.label}
              class="flex min-h-10 cursor-pointer items-center justify-between gap-5 rounded-md px-3 outline-none select-none data-highlighted:bg-[#e6e6de] data-selected:font-extrabold">
              {item.label}
              {#if item.value === current.value}<Check size={17} class="text-orange-700" />{/if}
            </Select.Item>
          {/each}
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  </div>
{/snippet}

<section aria-label="Музыкальные настройки" class="grid items-center border-b border-divider">
  {@render picker('Тональность', roots, roots[root], value => instrument.setTuning({ root: Number(value) }))}
  {@render picker('Гамма', modes, currentMode, value => instrument.setTuning({ scale: value as Scale }))}
  <div class="setting">
    <span>Октава</span>
    <div class="octave flex h-9 items-center justify-between gap-1">
      <button class="key" aria-label="На октаву ниже" disabled={octave === minOctave}
        onclick={() => instrument.setTuning({ octave: octave - 1 })}><Minus size={16} /></button>
      <output aria-label="Октава" class="font-mono font-bold">
        <span class="max-[961px]:hidden whitespace-nowrap">{tonic}{octave}–{tonic}{octave + 1}</span>
        <span class="min-[961px]:hidden">{octave}</span>
      </output>
      <button class="key" aria-label="На октаву выше" disabled={octave === maxOctave}
        onclick={() => instrument.setTuning({ octave: octave + 1 })}><Plus size={16} /></button>
    </div>
  </div>
</section>

<style>
  section {
    grid-template-columns: 1fr 1.36fr 1.08fr;
    column-gap: clamp(18px, 3vw, 42px);
    padding-block: clamp(14px, 2svh, 22px);
    font-size: 14px;
    font-weight: 750;
  }
  .setting { display: grid; align-items: center; grid-template-columns: auto 1fr; gap: 14px }
  .octave button { width: 36px; height: 100% }
  .octave button:disabled { opacity: .4 }
  @media (max-width: 960px) {
    section { grid-template-columns: 1fr 1.55fr .85fr; gap: 16px }
    .setting { grid-template-columns: 1fr; gap: 6px }
    .setting > span { font-size: 12px; color: var(--color-muted) }
  }
  @media (max-width: 669px) {
    section { grid-template-columns: 1fr 1.2fr 1fr; gap: 10px; font-size: 12px }
    .setting > span { font-size: 11px }
    .octave button { width: 32px }
  }
  @media (max-width: 389px) {
    section { gap: 7px; font-size: 11px }
    .octave button { width: 29px }
  }
</style>
