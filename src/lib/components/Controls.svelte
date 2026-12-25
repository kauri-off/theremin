<script lang="ts">
  import { RadioGroup, Switch } from 'bits-ui'
  import { Scan, Hand, Magnet } from '@lucide/svelte'
  import type { Instrument } from '../instrument.svelte'

  let { instrument }: { instrument: Instrument } = $props()
  const mode = $derived(instrument.mode)
</script>

{#snippet selector(id: string, title: string, items: string[][], value: string, select: (v: string) => void, disabled = false)}
  <RadioGroup.Root {id} aria-label={title} {value} onValueChange={select} {disabled}
    orientation="horizontal" class="selector grid grid-cols-2 gap-1">
    {#each items as [key, label]}
      <RadioGroup.Item value={key} class="segment flex items-center justify-center gap-2">
        {label}
      </RadioGroup.Item>
    {/each}
  </RadioGroup.Root>
{/snippet}

<section aria-label="Настройки игры" class="grid grid-cols-2 min-[900px]:grid-cols-3">
  <div>
    <h2><Scan size={18} />Режим камеры</h2>
    {@render selector('mode', 'Режим камеры', [['two','Две руки'], ['one','Одна рука']], mode.two ? 'two' : 'one',
      value => instrument.setMode({ ...mode, two: value === 'two' }))}
  </div>
  <div class={{ 'opacity-45': !mode.two }}>
    <h2><Hand size={18} />Ведущая рука</h2>
    {@render selector('side', 'Ведущая рука', [['left','Левая'], ['right','Правая']], mode.right ? 'right' : 'left',
      value => instrument.setMode({ ...mode, right: value === 'right' }), !mode.two)}
  </div>
  <div class="flex items-center justify-between gap-2 max-[900px]:col-span-2">
    <div>
      <h2><Magnet size={18} />Привязка к нотам</h2>
      <p class="text-[13px] text-muted max-md:text-xs">
        {instrument.assisted ? 'Выравнивает высоту звука' : 'Свободное скольжение и вибрато'}
      </p>
    </div>
    <Switch.Root id="assist" aria-label="Привязка к нотам" checked={instrument.assisted}
      onCheckedChange={value => instrument.setAssisted(value)}
      class="flex h-[30px] w-[54px] shrink-0 items-center rounded-full bg-[#93948c] px-[3px] shadow-[inset_0_2px_4px_#0004,0_1px_1px_white] data-[state=checked]:bg-accent">
      <Switch.Thumb class="size-6 rounded-full bg-linear-to-b from-white to-[#e9e9e4] shadow-[0_1px_3px_#0005] motion-safe:transition-transform data-[state=checked]:translate-x-6"/>
    </Switch.Root>
  </div>
</section>

<style>
  section { padding-top: clamp(20px, 3svh, 34px) }
  section > div { padding: 0 clamp(16px, 2.4vw, 36px) }
  section > div:first-child { padding-left: 0 }
  section > div:last-child { padding-right: 0 }
  section > div + div { border-left: 1px solid var(--color-divider) }
  h2 { display: flex; align-items: center; gap: 9px; margin-bottom: 12px; font-size: 15px; font-weight: 780 }
  section :global(.selector) {
    padding: 4px;
    border-radius: 10px;
    background: #d7d8d1;
    box-shadow: inset 0 1px 3px #28292142, 0 1px 0 white;
  }
  section :global(.segment) {
    height: 36px;
    font-weight: 700;
    font-size: 14px;
    border-radius: 7px;
    color: #585a54;
  }
  section :global(.segment[data-state=unchecked]:enabled:hover) { background: #ffffff54 }
  section :global(.segment[data-state=checked]) {
    background: linear-gradient(#40423d, #2c2e2a);
    box-shadow: inset 0 1px 1px #545750, 0 1px 2px #16171766;
    color: white;
  }
  section :global(.segment[data-state=checked]::before) {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #ff8043;
    box-shadow: 0 0 6px #ff5b1ca6;
  }
  @media (max-width: 930px) {
    section :global(.segment) { font-size: 12px; gap: 5px }
    h2 { font-size: 14px }
  }
  @media (max-width: 899px) {
    section { row-gap: 18px }
    section > div { padding-inline: 8px }
    section > div:nth-child(2) { border: 0; padding-right: 0 }
    section > div:last-child { padding: 16px 3px 0; border: 0; border-top: 1px solid var(--color-divider) }
    h2 { margin-bottom: 8px; gap: 6px }
    section > div:last-child h2 { margin-bottom: 2px }
  }
  @media (max-width: 540px) {
    section { display: flex; flex-direction: column; gap: 12px; padding-top: 14px }
    section > div { display: flex; align-items: center; justify-content: space-between; padding: 0 }
    h2 { font-size: 13px; margin: 0 }
    section :global(.selector) { width: 55%; padding: 3px }
    section :global(.segment) { height: 34px; font-size: 11px }
    section :global(.segment[data-state=checked]::before) { display:none }
    section > div:last-child { padding-top: 12px }
  }
  @media (max-width: 389px) {
    h2 :global(svg) { display: none }
    section :global(.segment) { font-size: 10px }
  }
</style>
