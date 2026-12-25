<script lang="ts">
  import { Dialog } from 'bits-ui'
  import { CircleQuestionMark, X } from '@lucide/svelte'

  let { onopen }: { onopen: () => void } = $props()
</script>

<Dialog.Root onOpenChange={open => { if (open) onopen() }}>
  <Dialog.Trigger id="help" class="flex h-10 items-center justify-center gap-2 text-sm font-bold hover:underline max-sm:w-8" aria-label="Как играть">
    <CircleQuestionMark size={19} /><span class="max-sm:hidden">Как играть</span>
  </Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-10 bg-black/45" />
    <Dialog.Content class="fixed top-1/2 left-1/2 z-20 max-h-[90svh] w-[min(92vw,510px)] -translate-1/2 overflow-auto rounded-2xl bg-[#f7f6f1] p-6 text-sm leading-relaxed shadow-xl sm:p-8">
      <Dialog.Close aria-label="Закрыть" class="key float-right size-8"><X size={18} /></Dialog.Close>
      <Dialog.Title class="mb-4 text-2xl font-extrabold">Как играть</Dialog.Title>
      <Dialog.Description>Вправо — выше нота, вверх — громче. У нижней линии 0% можно найти нужную ноту в тишине.</Dialog.Description>
      <p class="mt-2">Ползунок «Громкость» задаёт максимальную громкость. При 0% звук отключён и ноты в упражнении не засчитываются. Браузер запоминает настройки игры.</p>
      <h3>Тональность, гамма и октава</h3>
      <p>Выберите первую ноту поля и гамму. Справа прозвучит та же нота на октаву выше. Кнопки «−» и «+» сдвигают весь диапазон. Например, для ля минора от 220 Гц выберите «Ля», «Минор» и октаву 3.</p>
      <p class="mt-2">С привязкой звучат только ноты гаммы. Без привязки можно плавно скользить между ними. На узком экране ноты могут обозначаться буквами от C (до) до B (си).</p>
      <h3>Мышью или касанием</h3>
      <p>Зажмите поле и ведите по нему. Отпустите для паузы. Для скольжения и вибрато отключите привязку к нотам.</p>
      <h3>Перед камерой</h3>
      <p>Покажите ладони при хорошем освещении. Ведущей рукой выбирайте ноту, второй меняйте громкость. Держите руки на своих сторонах. В режиме одной руки оба движения выполняет одна кисть.</p>
      <p class="mt-2">В «Настройках камеры» можно выбрать точку для каждой оси и показать скелет кистей. Оранжевая точка задаёт ноту, бирюзовая — громкость. Если точки совпадают, видна только оранжевая.</p>
      <p class="mt-2">Для начала опустите точку громкости в нижнюю зону, затем поднимите. Если выбрали «Щипок», сомкните большой и указательный пальцы, затем плавно разведите. После короткого сбоя верните руку в прежнее положение, и игра продолжится. После долгой паузы или пересечения рук повторите начальный жест.</p>
      <p class="mt-2">Для калибровки покажите крайние положения рук в удобном диапазоне и нажмите «Сохранить». Чтобы вернуть исходные границы, выберите «Сбросить» рядом с кнопкой калибровки.</p>
      <h3>Первая мелодия</h3>
      <p>Начните с крайней левой ноты. При смене тональности, гаммы или октавы упражнение начнётся заново. Удерживайте подсвеченную ноту не менее 150 мс выше отметки 5% на поле. После последней ноты сделайте паузу.</p>
      <p class="mt-4">«Стоп» и Esc выключают камеру и звук. Видео не записывается и никуда не отправляется.</p>
      <div class="mt-5 flex flex-wrap gap-3 text-xs text-muted underline">
        <a href="https://github.com/kauri-off/theremin/releases/tag/v0.0.4">Версия 0.0.4</a>
        <a href="https://github.com/kauri-off/theremin/blob/main/LICENSE">PolyForm Strict 1.0.0</a>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  h3 { margin: 18px 0 4px; font-weight: 800; font-size: 16px }
</style>
