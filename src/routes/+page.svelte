<script lang="ts">
  import { onMount } from 'svelte'
  import { asset } from '$app/paths'
  import { Video, Square, ShieldCheck, CircleAlert } from '@lucide/svelte'
  import { Instrument } from '#lib/instrument.svelte.ts'
  import Screen from '#lib/components/Screen.svelte'
  import LessonStrip from '#lib/components/LessonStrip.svelte'
  import TuningControls from '#lib/components/TuningControls.svelte'
  import Controls from '#lib/components/Controls.svelte'
  import CameraSettings from '#lib/components/CameraSettings.svelte'
  import Tracking from '#lib/components/Tracking.svelte'
  import MasterVolume from '#lib/components/MasterVolume.svelte'
  import Help from '#lib/components/Help.svelte'

  const instrument = new Instrument()
  let video = $state<HTMLVideoElement>()
  onMount(() => {
    instrument.restoreSettings()
    return () => instrument.stop()
  })
</script>

<svelte:head>
  <title>Терменвокс — игра движением рук</title>
  <meta name="description" content="Играйте на терменвоксе с помощью камеры, мыши или сенсорного экрана. Управляйте высотой звука и громкостью движениями рук.">
</svelte:head>

<svelte:window
  onkeydown={e => { if (e.key === 'Escape') instrument.stop() }}
  onpagehide={() => instrument.stop()}
  onblur={() => { if (instrument.pointer !== undefined) instrument.stop() }}
/>
<svelte:document onvisibilitychange={() => { if (document.hidden) instrument.stop() }} />

<main class="mx-auto flex min-h-svh flex-col justify-center">
  <div class="case relative">
    <i class="screw top-3 left-3"></i>
    <i class="screw top-3 right-3"></i>
    <i class="screw bottom-3 left-3"></i>
    <i class="screw right-3 bottom-3"></i>

    <header class="flex items-center justify-between gap-2">
      <h1 class="flex items-center gap-2 text-[clamp(1.125rem,3vw,2rem)] tracking-[-.055em] font-extrabold">
        <img src={asset('icon.svg')} alt="" class="w-[1.55em]">
        Терменвокс
      </h1>
      <MasterVolume {instrument} />
      <div class="flex items-center gap-3 sm:gap-6">
        <Help onopen={() => instrument.stop()} />
        <button id="camera" class={['key h-10 px-4 text-sm sm:h-11 sm:px-5', instrument.live ? 'key-dark' : 'key-orange']}
          onclick={() => video && instrument.toggleCamera(video)}>
          {#if instrument.live}
            <Square size={15} fill="currentColor" class="text-signal" />Стоп
          {:else}
            <Video size={19} /><span class="max-sm:hidden">Включить камеру</span><span class="sm:hidden">Камера</span>
          {/if}
        </button>
      </div>
    </header>

    {#if instrument.error}
      <div role="alert" id="error" class="mb-4 flex items-center gap-2 text-sm text-red-900">
        <CircleAlert size={18} />{instrument.error}
      </div>
    {/if}

    <Screen {instrument} />
    <Tracking {instrument} bind:video />
    <TuningControls {instrument} />
    <LessonStrip {instrument} />
    <Controls {instrument} />
    <CameraSettings {instrument} {video} />
  </div>

  <footer class="flex items-center justify-between gap-3 px-1 pt-6 text-xs text-muted sm:px-3 sm:text-[13px] max-sm:justify-center">
    <span class="flex items-center gap-2"><ShieldCheck size={16} />Видео обрабатывается на устройстве</span>
    <span class="flex items-center gap-2 max-sm:hidden">
      <kbd class="rounded border border-black/25 px-1.5 py-px font-mono text-[11px]">Esc</kbd>
      Остановить звук и камеру
    </span>
  </footer>
</main>

<style>
  main {
    width: min(94%, 1180px);
    padding-block: clamp(16px, 2.4svh, 36px);
  }
  .case {
    --edge: clamp(24px, 3.2vw, 44px);
    padding: 0 var(--edge) clamp(32px, 4vh, 48px);
    border-radius: 24px;
    border: 1px solid #b1b2aa;
    background: linear-gradient(120deg, #f8f7f2, #edede7 60%, #e7e7e0);
    box-shadow: inset 0 2px 2px white, inset 0 -2px 2px #c9cac1, 0 4px 0 -1px #b5b6ae,
      0 5px 0 -1px #9fa097, 0 8px 10px -4px #292e2033, 0 24px 48px -16px #2c30202e;
  }
  .screw {
    position: absolute;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: linear-gradient(135deg,#c1c2bb 39%,#83857c 42% 53%,#eaebe4 57%,#b4b5ac);
    box-shadow: inset 0 1px 2px #77796e90,0 1px 1px white;
  }
  .screw:nth-child(2n) { transform: rotate(65deg) }
  header { min-height: clamp(84px, 11svh, 108px) }
  @media (max-width: 999px) {
    header { flex-wrap: wrap; padding-block: 20px 10px; row-gap: 4px }
  }
  @media (max-width: 639px) {
    main { width: calc(100% - 20px); padding-block: 12px 20px }
    .case { --edge: 12px; border-radius: 17px; padding-bottom: 20px }
    .screw { display: none }
    header { padding-block: 14px 6px }
    #camera { padding-inline: 11px; font-size: 13px; gap: 6px; height: 36px }
  }
  @media (max-width: 389px) {
    h1 { font-size: 16px; gap: 4px }
    #camera { padding-inline: 7px }
    #camera :global(svg) { display: none }
  }
</style>
