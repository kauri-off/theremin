import { chromium } from 'playwright'
import { preview } from 'vite'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { setup } from './probe.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0]
const executablePath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const errors = []
const resources = new Set()
const page = await browser.newPage({ viewport: { width:1280, height:800 }, hasTouch:true })
page.setDefaultTimeout(6000)
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => {
  if (m.type() === 'error' && !m.text().startsWith('INFO: Created TensorFlow Lite')) errors.push(m.text())
})
page.on('request', r => {
  if (r.url().startsWith('http')) {
    if (!r.url().startsWith(url)) errors.push(r.url())
    resources.add(r.url())
  }
})
await setup(page)
const wait = ms => page.waitForTimeout(ms)
const click = selector => page.click(selector)
const read = selector => page.textContent(selector)
const stats = ms => page.evaluate(ms => window.stats(ms),ms)
async function tone(expected, tolerance = .2) {
  await wait(270)
  const data = await stats()
  assert(data.rms > .001 && Math.abs(data.freq - expected) < tolerance, JSON.stringify({expected, data}))
  return data
}
async function silent() {
  await wait(230)
  const data = await stats(80)
  assert(data.size > 2000 && data.peak < .0002, JSON.stringify(data))
}
async function moveHands(to, duration = 450) {
  await page.evaluate(async ({to,duration}) => {
    const from = window.hands
    if (to.length === from.length && duration) {
      const t = performance.now()
      for (let k=0; k<1;) {
        await new Promise(resolve => requestAnimationFrame(resolve))
        k = Math.min(1,(performance.now()-t)/duration)
        window.hands = to.map(([x,y,flip],i) =>
          [from[i][0]*(1-k)+x*k,from[i][1]*(1-k)+y*k,flip])
      }
    }
    window.hands = to
  }, {to,duration})
}
async function status(text) {
  try {
    await page.waitForFunction(text => document.querySelector('#status').textContent.includes(text), text)
  } catch (e) {
    console.error(await page.evaluate(() => [document.querySelector('#error')?.textContent, document.querySelector('#status').textContent,window.messages.slice(-3)]))
    throw e
  }
}
async function stopped() {
  await wait(240)
  assert(await page.evaluate(() => !window.streams.some(s=>s.active) && window.contexts.every(c=>c.state==='closed') && !document.querySelector('video').srcObject))
}
async function controlsTest() {
  const help = page.getByRole('button', { name: 'Как играть' })
  const dialog = page.getByRole('dialog', { name: 'Как играть' })
  await help.click()
  await dialog.waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'hidden'})
  await page.waitForFunction(() => document.activeElement?.id === 'help')
  await help.click()
  await dialog.getByRole('button', { name: 'Закрыть' }).click()
  const one = page.getByRole('radio', { name: 'Одна рука' })
  const two = page.getByRole('radio', { name: 'Две руки' })
  const right = page.getByRole('radio', { name: 'Правая' })
  await two.press('ArrowRight')
  assert(await one.isChecked() && await right.isDisabled())
  await one.press('ArrowLeft')
  assert(await two.isChecked() && await right.isEnabled())
  const assist = page.getByRole('switch', { name: 'Привязка к нотам' })
  await assist.press('Space')
  assert(!await assist.isChecked())
  await assist.press('Space')
  assert(await assist.isChecked())
}
async function volumeTest() {
  const slider = page.getByRole('slider', { name: 'Общая громкость' })
  const assist = page.getByRole('switch', { name: 'Привязка к нотам' })
  const one = page.getByRole('radio', { name: 'Одна рука' })
  const left = page.getByRole('radio', { name: 'Левая' })
  assert.equal(await slider.getAttribute('aria-valuenow'), '100')
  await left.click()
  await one.click()
  await assist.click()
  const track = await page.locator('[data-slider-root]').boundingBox()
  await page.touchscreen.tap(track.x + track.width / 2, track.y + track.height / 2)
  assert.equal(await slider.getAttribute('aria-valuenow'), '50')
  await page.reload()
  await page.waitForSelector('[role=slider][aria-valuenow="50"]')
  assert(await one.isChecked() && await left.isChecked() && await left.isDisabled())
  assert(!await assist.isChecked())
  assert.deepEqual(await page.evaluate(() => [window.requests,window.contexts.length]), [0,0])

  await page.getByRole('radio', { name: 'Две руки' }).click()
  await page.getByRole('radio', { name: 'Правая' }).click()
  await assist.click()
  const rect = await page.locator('#plot').boundingBox()
  await page.mouse.move(rect.x, rect.y)
  await page.mouse.down()
  const half = await tone(261.63)
  await slider.press('End')
  const full = await tone(261.63)
  assert(Math.abs(half.rms / full.rms - .5) < .01, JSON.stringify({half,full}))
  await slider.press('Home')
  await silent()
  await page.mouse.up()
  await page.reload()
  await page.waitForSelector('[role=slider][aria-valuenow="0"]')
  await status('Звук выключен')
  await page.mouse.move(rect.x, rect.y)
  await page.mouse.down()
  await silent()
  assert.equal(await page.locator('#steps .done').count(),0)
  await page.mouse.up()
  await slider.press('End')
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  console.log('Общая громкость, пик при 50% и 100%', half.peak, full.peak)
}
async function choose(name, label) {
  await page.getByRole('combobox', { name }).click()
  await page.getByRole('option', { name: label, exact: true }).click()
}
async function tuningTest() {
  const lower = page.getByRole('button', { name: 'На октаву ниже' })
  const higher = page.getByRole('button', { name: 'На октаву выше' })
  await lower.click()
  await lower.click()
  assert(await lower.isDisabled())
  await higher.click()
  await choose('Тональность', 'Ля · A')
  await choose('Гамма', 'Минорная пентатоника')
  await page.reload()
  const labels = page.locator('#plot .guide span')
  await page.waitForFunction(() => document.querySelectorAll('#plot .guide').length === 6)
  assert.deepEqual(await labels.allTextContents(), ['Ля','До','Ре','Ми','Соль','Ля'])
  assert.deepEqual(await page.locator('#steps span').allTextContents(), ['Ля','До','Ми','До','Ля'])
  assert.equal(await read('#note'),'Ля3')
  assert.deepEqual(await page.evaluate(() => [window.requests,window.contexts.length]), [0,0])
  const rect = await page.locator('#plot').boundingBox()
  async function play(x, frequency, name) {
    await page.mouse.move(rect.x + rect.width * x, rect.y + rect.height / 3)
    await page.mouse.down()
    await tone(frequency, .6)
    if (name) assert.equal(await read('#note'), name)
    await page.mouse.up()
    await silent()
  }
  await play(0, 220, 'Ля3')
  await play(.2, 261.63, 'До4')
  await play(.6, 329.63, 'Ми4')
  await play(.2, 261.63)
  await play(0, 220)
  assert.equal(await read('#lessonHint'), 'Мелодия сыграна!')
  await higher.click()
  assert.equal(await page.locator('#steps .done').count(),0)
  await play(1, 880, 'Ля5')
  await click('#assist')
  await play(.375, 570.61)
  await click('#assist')
  await choose('Гамма','Хроматическая')
  assert.equal(await labels.count(),13)
  await play(.5,622.25)
  await higher.click()
  await higher.click()
  assert(await higher.isDisabled())
  await lower.click()
  await lower.click()
  await choose('Тональность', 'До · C')
  await choose('Гамма', 'Мажор')
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  console.log('Смена тоники, гаммы и октавы, минорное упражнение и свободный режим пройдены')
}
async function pointerTest() {
  assert.deepEqual(await page.evaluate(() => [window.requests,window.contexts.length]), [0,0])
  const rect = await page.locator('#plot').boundingBox()
  const move = (x,level) => page.mouse.move(rect.x+x*rect.width,rect.y+rect.height*(1-level))
  await move(0,0)
  assert.equal(await page.evaluate(()=>window.contexts.length),0)
  await page.mouse.down()
  await silent()
  const notes = []
  for (const [pos, expected] of [[0,261.63],[2,329.63],[4,392],[2,329.63],[0,261.63]]) {
    await move(pos/7,0)
    await wait(100)
    await move(pos/7,.8)
    const s = await tone(expected)
    notes.push(+s.freq.toFixed(2))
    await move(pos/7,0)
    await silent()
  }
  await page.mouse.up()
  assert.equal(await read('#lessonHint'),'Мелодия сыграна!')
  console.log('Фраза, Гц',notes,'пауза',await stats(80))
  await click('#reset')
  assert.equal(await page.locator('#steps .done').count(),0)
  await move(0,1)
  await page.mouse.down()
  for (const step of [.46,.59,.42,.6,.51]) {
    await move(step/7,1)
    await wait(40)
    assert.equal(await read('#note'),'До4')
  }
  await move(.68/7,1)
  await tone(293.66)
  await move(.31/7,1)
  await tone(261.63)
  await page.mouse.move(rect.x, 0)
  await silent()
  await page.mouse.up()
  await click('#assist')
  await move(.375,.7)
  await page.mouse.down()
  const between = await tone(339.29)
  const glideStart = await page.evaluate(()=>window.pcm.length)
  for(let i=1;i<=24;i++) {
    await move(.375 + i/96,.7)
    await wait(15)
  }
  await tone(403.48)
  const glide = await page.evaluate(start=>{
    const f = [], step = window.contexts[0].sampleRate*.04
    for(let i=start+step;i<window.pcm.length;i+=step) f.push(window.stats(40,Math.round(i)).freq)
    return f
  },glideStart)
  assert(new Set(glide.map(Math.round)).size >= 8)
  assert(glide.every((v,i)=>!i || v >= glide[i-1]-.1))
  await move(.375,.7)
  await tone(339.29)
  const start = await page.evaluate(()=>window.pcm.length)
  for(let i=0;i<60;i++) {
    await move(.375+.02*Math.sin(i*Math.PI/6),.7)
    await wait(10)
  }
  const vibrato = await page.evaluate(start=>{
    const f = [], step = window.contexts[0].sampleRate*.033
    for(let i=start+step;i<window.pcm.length;i+=step) f.push(window.stats(33,Math.round(i)).freq)
    return [Math.min(...f),Math.max(...f)]
  },start)
  assert(vibrato[0] < 337 && vibrato[1] > 342, vibrato.join())
  await page.mouse.up()
  await silent()
  const overall = await stats(30000)
  assert(overall.peak < .33 && overall.delta < .03 && overall.peak > .30)
  console.log('Свободная игра, Гц',between.freq,vibrato,'пик',overall.peak,'макс. шаг',overall.delta)
  await click('#assist')
  await page.keyboard.press('Escape')
  await stopped()
}
async function failureTest() {
  await page.evaluate(()=>window.delayed=true)
  await click('#camera')
  await click('#camera')
  await page.evaluate(()=>window.allow())
  await stopped()
  assert.equal(await page.evaluate(()=>window.streams.length),1)
  await page.evaluate(()=>{window.delayed=false; window.deny=true})
  await click('#camera')
  await page.waitForSelector('#error')
  assert.match(await read('#error'),/Нет доступа/)
  await stopped()
  await page.evaluate(()=>window.deny=false)
  const intercepted = '**/hand_landmarker.task'
  await page.route(intercepted,route=>route.fulfill({contentType:'application/octet-stream',body:'invalid'}))
  await click('#camera')
  await page.getByRole('alert').filter({ hasText: 'модель' }).waitFor()
  await stopped()
  await page.unroute(intercepted)
  assert.equal(errors.length,1)
  assert.match(errors.pop(), /Unable to open zip archive/)
  const rect = await page.locator('#plot').boundingBox()
  const session = await page.context().newCDPSession(page)
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+4/7*rect.width,y:rect.y+rect.height*.3}]})
  await tone(392)
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await silent()
  await page.keyboard.press('Escape')
  await stopped()
  console.log('Позднее разрешение, отказ, ошибка модели, касание и остановка пройдены')
}
async function modelTest() {
  await click('#mode button[data-value="one"]')
  await moveHands([[.37,.4]])
  await click('#camera')
  await status('Опустите')
  await silent()
  await moveHands([[.37,.79]],700)
  await status('Тишина')
  const one = []
  for (const y of [.58,.32,.49]) {
    await moveHands([[.37,y]])
    one.push(await tone(329.63))
  }
  assert(one[1].rms > one[2].rms && one[2].rms > one[0].rms)
  const slider = page.getByRole('slider', { name: 'Общая громкость' })
  await slider.press('Home')
  await silent()
  await slider.press('End')
  await tone(329.63)
  await page.getByRole('button', { name: 'На октаву выше' }).click()
  await tone(659.26)
  await page.getByRole('button', { name: 'На октаву ниже' }).click()
  await tone(329.63)
  await moveHands([[.37,.79]],550)
  await silent()
  console.log('Одна рука, фото, Гц / RMS',one.map(s=>[s.freq,s.rms]))
  await click('#reset')
  const melody = []
  for (const [pos, expected] of [[.17,261.63],[.37,329.63],[.57,392],[.37,329.63],[.17,261.63]]) {
    await moveHands([[pos,.78]],420)
    await silent()
    await moveHands([[pos,.4]],620)
    melody.push(+(await tone(expected)).freq.toFixed(2))
    await moveHands([[pos,.78]],620)
    await silent()
  }
  assert.equal(await read('#lessonHint'),'Мелодия сыграна!')
  console.log('Фраза через модель, Гц', melody)
  await moveHands([[.37,.39]],900)
  await tone(329.63)
  await moveHands([])
  await status('Покажите')
  await silent()
  await moveHands([[.37,.39]])
  await status('Опустите')
  await silent()
  await click('#mode button[data-value="two"]')
  await moveHands([[.26,.78,true],[.76,.46]])
  await status('Тишина')
  await moveHands([[.26,.44,true],[.76,.46]],700)
  const g = await tone(392)
  await moveHands([[.26,.44,true],[.645,.46]])
  const e = await tone(329.63)
  assert(Math.abs(g.rms-e.rms) < .008)
  await moveHands([[.26,.31,true],[.645,.46]])
  const louder = await tone(329.63)
  assert(louder.rms>e.rms*1.5)
  console.log('Две руки, фото, Гц / RMS', [g,e,louder].map(s=>[s.freq,s.rms]))
  await click('#side button[data-value="left"]')
  assert.match(await read('#movement'),/Левая ↔ высота, правая ↕ громкость/)
  await silent()
  await moveHands([[.302,.44,true],[.7,.78]],750)
  await status('Тишина')
  await moveHands([[.302,.44,true],[.7,.43]],750)
  await tone(392)
  await moveHands([[.46,.44,true],[.54,.43]],500)
  await silent()
  await moveHands([[.72,.44,true],[.28,.43]],500)
  await silent()
  await click('#camera')
  await stopped()
  await click('#mode button[data-value="one"]')
  await moveHands([[.37,.79]])
  await click('#camera')
  await status('Тишина')
  await moveHands([[.37,.4]],700)
  await tone(329.63)
  assert.equal(await page.evaluate(()=>window.contexts.filter(c=>c.state==='running').length),1)
  const before = await page.evaluate(() => {
    window.worker.terminate()
    const samples = window.pcm.length
    const end = performance.now() + 550
    while (performance.now() < end) {}
    return samples
  })
  await page.waitForFunction(before=>window.pcm.length-before>window.contexts.at(-1).sampleRate*.5, before)
  const watchdog = await page.evaluate(before=>window.stats(65,before+Math.round(.49*window.contexts.at(-1).sampleRate)),before)
  assert(watchdog.peak < .0002, JSON.stringify(watchdog))
  console.log('Пик при блокировке главного потока',watchdog.peak)
  await status('Нет новых кадров')
  await silent()
  await click('#camera')
  await stopped()
  await click('#camera')
  await moveHands([[.37,.79]],800)
  await status('Тишина')
  await moveHands([[.37,.4]],700)
  await tone(329.63)
  const durations = await page.evaluate(()=>window.messages.map(m=>m.delay).filter(Number.isFinite).sort((a,b)=>a-b))
  console.log('Кадр → результат, мс, медиана и p95', durations[Math.floor(durations.length/2)],durations[Math.floor(durations.length*.95)])
  await click('#camera')
  await stopped()
  const final = await stats(12)
  assert(final.peak < .001,JSON.stringify(final))
  console.log('Смена рук, пересечение, остановка Worker, перезапуск, пик хвоста',final.peak)
}
try {
  await page.goto(url)
  await page.evaluate(()=>document.fonts.ready)
  await controlsTest()
  await volumeTest()
  await tuningTest()
  await pointerTest()
  await failureTest()
  await modelTest()
  for (const [mode, count] of [['Мажор', 8], ['Хроматическая', 13], ['Минорная пентатоника', 6]]) {
    if (mode !== 'Мажор') {
      await choose('Гамма', mode)
      if (mode === 'Хроматическая') await choose('Тональность', 'Ля♭ · A♭')
    }
    for (const width of [320,375,390,430,640,768,800,900,1000,1024,1440]) {
      await page.setViewportSize({width,height:800})
      for (let pass = 0; pass < 2; pass++) {
        assert(await page.evaluate(count => {
          const labels = [...document.querySelectorAll('#plot .guide span')].map(el => el.getBoundingClientRect())
          return document.documentElement.scrollWidth <= innerWidth &&
            labels.length === count && labels.every((box,i) => !i || box.left > labels[i-1].right)
        },count), mode + ', подписи нот при ширине ' + width + ', режим ' + pass)
        await click('#assist')
      }
    }
  }
  assert([...resources].some(r=>r.endsWith('.wasm')))
  assert([...resources].some(r=>r.endsWith('.task')))
  assert.deepEqual(errors,[])
  console.log('Сборка, локальные ресурсы и адаптивность проверены',browser.version())
} catch (error) {
  console.error(errors,await read('#status'),await page.locator('#error').allTextContents(),await page.evaluate(()=>JSON.stringify(window.messages.slice(-3))))
  throw error
} finally {
  await browser.close()
  await server.close()
}
