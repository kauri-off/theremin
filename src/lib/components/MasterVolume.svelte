<script lang="ts">
  import { Slider } from 'bits-ui'
  import { Volume2, VolumeX } from '@lucide/svelte'
  import type { Instrument } from '../instrument.svelte'

  let { instrument }: { instrument: Instrument } = $props()
  const volume = $derived(instrument.masterVolume)
</script>

<div class="volume flex items-center gap-3 text-sm font-bold">
  <span class="flex items-center gap-2">
    {#if volume}
      <Volume2 size={18} />
    {:else}
      <VolumeX size={18} class="text-orange-800" />
    {/if}
    Громкость
  </span>
  <Slider.Root type="single" value={volume} min={0} max={100} step={1}
    onValueChange={value => instrument.setMasterVolume(value)}
    onValueCommit={() => instrument.persistSettings()}
    class="relative flex h-11 flex-1 cursor-pointer items-center select-none">
    <span class="track relative w-full overflow-hidden rounded-full">
      <Slider.Range class="h-full bg-accent" />
    </span>
    <Slider.Thumb index={0} aria-label="Общая громкость" aria-valuetext={volume + '%'}
      class="fader flex h-7 w-[22px] cursor-grab items-center justify-center rounded-[5px] active:cursor-grabbing">
      <span class="h-4 w-0.5 rounded-full bg-[#ff915d]"></span>
    </Slider.Thumb>
  </Slider.Root>
  <span class="w-[4ch] text-right font-mono text-[13px] font-semibold">{volume}%</span>
</div>

<style>
  .volume { width: clamp(256px, 26vw, 328px) }
  .track {
    height: 6px;
    background: #cacbc4;
    box-shadow: inset 0 1px 3px #0005, 0 1px white;
  }
  .volume :global(.fader) {
    background: linear-gradient(100deg, #454741, #252722);
    box-shadow: inset 0 1px 1px #63655f, 0 1px 0 1px #191a18, 0 3px 4px #0003;
  }
  .volume :global(.fader:focus-visible) { outline: 3px solid #177164; outline-offset: 3px }
  @media (max-width: 999px) {
    .volume { width: 100%; order: 1; font-size: 13px }
  }
</style>
