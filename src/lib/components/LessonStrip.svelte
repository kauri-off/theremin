<script lang="ts">
  import { Music2, RotateCcw, ArrowRight } from '@lucide/svelte'
  import type { Instrument } from '../instrument.svelte'

  let { instrument }: { instrument: Instrument } = $props()
  const { notes, phrase } = $derived(instrument.music)
  const step = $derived(instrument.step)
  const finished = $derived(step > phrase.length)
</script>

<section class="flex items-center gap-6 border-b border-divider max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-3">
  <h2 class="flex items-center gap-2.5 font-extrabold tracking-tight max-sm:text-sm">
    <Music2 size={19} />Первая мелодия
  </h2>
  <div id="steps" class="flex items-center gap-2 max-md:col-span-2 max-md:row-start-2 max-md:justify-between">
    {#each phrase as note, i}
      {#if i}<ArrowRight size={14} class="text-[#909089]" />{/if}
      <span class={{ current: step === i, done: i < step }} aria-current={step === i ? 'step' : undefined}>
        {notes[note].name}
      </span>
    {/each}
  </div>
  <span id="lessonHint" role="status" class={['ml-auto text-[13px] text-muted', { prompt: step < phrase.length }]}>
    {finished ? 'Мелодия сыграна!' : step === phrase.length ? 'Сделайте паузу' : instrument.live ? 'Опустите руку для паузы' : 'Отпустите для паузы'}
  </span>
  <button class="key size-9 shrink-0 max-md:col-start-2 max-md:row-start-1" id="reset"
    aria-label={finished ? 'Сыграть ещё раз' : 'Начать мелодию заново'}
    title={finished ? 'Сыграть ещё раз' : 'Начать мелодию заново'} onclick={() => instrument.resetLesson()}>
    <RotateCcw size={17} />
  </button>
</section>

<style>
  section { padding-block: clamp(14px, 2svh, 22px) }
  #steps span {
    display: grid;
    place-items: center;
    font-size: 14px;
    font-weight: 760;
    height: 34px;
    min-width: 54px;
    border-radius: 6px;
    border: 1px solid #c5c6bf;
    background: #f9f8f4;
    box-shadow: 0 2px #d1d2ca;
  }
  #steps .current { background: #ff773f; border-color: #e85a20; box-shadow: 0 2px #ca4813 }
  #steps .done { background: #d5e7db; color: #1d5b49; border-color: #abcabb; box-shadow: 0 2px #aecabc }
  @media (max-width: 1040px) {
    section { gap: 14px }
    #lessonHint.prompt { display: none }
    #steps { margin-left: auto; gap: 5px }
    #steps span { min-width: 43px; font-size: 12px; padding-inline: 3px }
  }
  @media (max-width: 900px) {
    section:has(#lessonHint:not(.prompt)) h2 { display: none }
  }
  @media (max-width: 767px) {
    section { padding-block: 12px 16px; row-gap: 8px }
    #steps { width: 100% }
    #steps span { flex: 1; min-width: 0 }
    #lessonHint { margin: 0; grid-area: 1 / 1; font-weight: 800; color: var(--color-ink) }
  }
  @media (max-width: 420px) {
    #steps { gap: 3px }
    #steps span { font-size: 11px; padding: 0 }
    #steps :global(svg) { width: 11px }
  }
</style>
