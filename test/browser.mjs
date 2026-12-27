import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

// Simulate a browser restoring a magnified tab even though regular game
// gestures should never change page scale. Test real two-finger input.
async function checkPinch(page) {
  const cdp = await page.context().newCDPSession(page)
  async function pinch(from, to) {
    const send = (type, radius) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: radius ? [1, -1].map((side, id) => ({ id, x: 490 + side * radius, y: 160 })) : [],
      })
    await send('touchStart', from)
    for (let i = 1; i <= 6; i++) await send('touchMove', from + ((to - from) * i) / 6)
    await send('touchEnd')
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
  }
  await pinch(40, 145)
  assert.equal(await page.evaluate(() => visualViewport.scale), 1)
  // Chrome fixes page scale at 1 in fullscreen. Keep the match running
  // in a normal tab for the recovery part of the test.
  await page.evaluate(async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
  })
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.12 })
  await page.waitForFunction(() => visualViewport.scale > 1.1 && document.documentElement.matches('.zoomed'))
  await pinch(145, 40)
  await page.waitForFunction(() => visualViewport.scale === 1 && !document.documentElement.matches('.zoomed'))
  await cdp.detach()
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      // Software rendering runs on shared CPU cores in CI. Keep the full
      // CSS viewport and render fewer physical pixels there.
      deviceScaleFactor: process.env.CI ? 0.5 : 1,
      hasTouch: touch,
      isMobile: touch,
    })
    page.setDefaultTimeout(60000)
    const errors = []
    const probes = [],
      skies = [],
      fixtures = []
    let districtTextures = 0,
      forestTextures = 0
    let models = 0,
      banks = 0
    page.on('response', (res) => {
      const probe = res.url().match(/assets\/([a-z0-9_]+)_probe\.webp$/)
      if (probe && res.ok()) probes.push(probe[1])
      const atlas = res.url().match(/\/sky(\d+)\.webp$/)
      const lights = res.url().match(/\/lights(\d+)\.webp$/)
      if (lights && res.ok()) fixtures.push(Number(lights[1]))
      if (atlas && res.ok()) skies.push(Number(atlas[1]))
      if (/\/(shopfronts|market-goods)\.webp$/.test(res.url()) && res.ok()) districtTextures++
      if (/\/(fir|lodge)\.webp$/.test(res.url()) && res.ok()) forestTextures++
      if (res.url().endsWith('/field.wav') && res.ok()) banks++
      if (res.url().endsWith('/operator.glb') && res.ok()) models++
    })
    page.on('console', (msg) => {
      if (
        msg.type() === 'error' ||
        /backup character|backup weapon|Model unavailable|Shopfront texture unavailable|Sound bank unavailable|GL_INVALID|Sky grid unavailable|Fixture lighting unavailable|Rain recording unavailable/.test(
          msg.text(),
        )
      )
        errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    await page.addInitScript(() => {
      // Observe each request without letting Chrome lock the cursor.
      // Observe the real mix after the compressor. Chrome itself is muted.
      const connect = DynamicsCompressorNode.prototype.connect
      DynamicsCompressorNode.prototype.connect = function (target) {
        if (target === this.context.destination) {
          window.mix = this.context.createAnalyser()
          window.mix.fftSize = 32768
          connect.call(this, window.mix)
        }
        return connect.apply(this, arguments)
      }
      window.footfalls = []
      window.rainStarts = window.rainStops = 0
      const stop = AudioBufferSourceNode.prototype.stop
      AudioBufferSourceNode.prototype.stop = function () {
        if (this.loop) window.rainStops++
        return stop.apply(this, arguments)
      }
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (at, offset, length) {
        if (this.loop) window.rainStarts++
        if (offset >= 16.09) window.footfalls.push(offset)
        return start.apply(this, arguments)
      }
      window.captureAttempts = []
      Element.prototype.requestPointerLock = async function () {
        window.captureAttempts.push(this.id)
      }
    })
    const attempts = () => page.evaluate(() => window.captureAttempts)
    const site = 'https://riftline.test/'
    await page.route('**/*', (route) => {
      const url = route.request().url()
      if (url === site) return route.fulfill({ path: 'dist/index.html' })
      const path = url.slice(site.length)
      if (url.startsWith(site) && /^assets\/[\w.-]+\.(webp|glb|wav|mp3)$/.test(path))
        return route.fulfill({ path: 'dist/' + path })
      errors.push(url)
      return route.abort()
    })
    await page.goto(site)
    const press = (selector) => (touch ? page.tap(selector) : page.click(selector))
    if (touch) {
      await press('#name')
      assert.ok(await page.locator('#name').evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 16))
      await page.locator('#name').blur()
      await checkPinch(page)
    }
    await press('#help')
    assert.equal(await page.isVisible('#assistSettings'), touch)
    assert.equal(await page.inputValue('#replayMode'), 'on')
    await press('#replayModeChoices [data-value="off"]')
    if (touch) {
      assert.equal(await page.inputValue('#aimAssist'), 'light')
      await press('#aimAssistChoices [data-value="off"]')
      await page.reload()
      assert.equal(await page.inputValue('#aimAssist'), 'off')
    } else {
      assert.equal(await page.inputValue('#aimKey'), 'KeyQ')
      await press('#aimKeyChoices [data-value="KeyE"]')
      await press('#aimModeChoices [data-value="hold"]')
      await page.reload()
      assert.equal(await page.inputValue('#aimKey'), 'KeyE')
      assert.equal(await page.inputValue('#aimMode'), 'hold')
    }
    assert.equal(await page.locator('select').count(), 0)
    await press('#edit')
    await press('#tabClasses')
    assert.equal(await page.locator('#classGrid button').count(), 12)
    if (touch) await press('#classGrid [data-index="11"]')
    else {
      await page.keyboard.press('=')
      await press('#tabGun')
    }
    assert.equal(await page.inputValue('#gun'), '26')
    await press('#pickPerk')
    await press('#perkGrid [data-index="10"]')
    assert.equal(await page.inputValue('#perk'), '10')
    await press('#tabMap')
    assert.equal(await page.locator('#mapGrid button').count(), 28)
    await press('#regions [data-index="1"]')
    await press('#mapGrid [data-index="27"]')
    assert.equal(await page.inputValue('#map'), '27')
    const selected = await page.inputValue('#map')
    await press('#regions [data-index="3"]')
    assert.equal(await page.locator('#mapGrid button:visible').count(), 5)
    assert.equal(await page.inputValue('#map'), selected)
    await press('#shuffle')
    assert.ok([16, 17, 18, 19, 20].includes(Number(await page.inputValue('#map'))))
    await press('#regions [data-index="4"]')
    await press('#mapGrid [data-index="22"]')
    await press('#planToggle')
    assert.ok(await page.isVisible('#preview'))
    await press('#modeGrid [data-index="4"]')
    assert.match(await page.textContent('#objective'), /zone/)
    assert.equal(await page.locator('#modeGrid [aria-pressed="true"]').count(), 1)
    await press('#modeGrid [data-index="3"]')
    await press('#botGrid [data-index="0"]')
    await press('#done')
    assert.equal(await page.textContent('#practiceTitle'), 'Practice solo')
    await page.reload()
    assert.equal(await page.inputValue('#perk'), '10')
    assert.equal(await page.inputValue('#count'), '0')
    assert.equal(await page.inputValue('#map'), '22')
    assert.equal(await page.inputValue('#mode'), '3')
    await press('#edit')
    await press('#tabMap')
    await press(touch ? '#mapGrid [data-index="12"]' : '#mapGrid [data-index="26"]')
    await press('#modeGrid [data-index="0"]')
    // Leave the range empty for aim, fire and reload. A random death resets
    // the magazine and can clear the reload prompt before Playwright reads it.
    assert.equal(await page.locator('#botGrid [aria-pressed="true"]').count(), 1)
    assert.equal(await page.inputValue('#count'), '0')
    await press('#tabClasses')
    await press('#classGrid [data-index="0"]')
    if (touch) {
      const cdp = await page.context().newCDPSession(page)
      const box = await page.locator('#showcase').boundingBox()
      for (const [type, fraction] of [
        ['touchStart', 0.75],
        ['touchMove', 0.5],
        ['touchMove', 0.25],
        ['touchEnd', 0],
      ]) {
        const point = { x: box.x + box.width * fraction, y: box.y + box.height / 2 }
        await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fraction ? [point] : [] })
      }
    } else {
      await page.keyboard.press('ArrowRight')
    }
    assert.equal(await page.inputValue('#gun'), '1')
    await page.waitForSelector('#turntable[data-model="1"]')
    await press('#done')
    // Hold one image until the briefing can be inspected on a fast machine.
    let release
    const pending = new Promise((resolve) => {
      release = resolve
    })
    await page.route('**/assets/sky' + (touch ? 12 : 26) + '.webp', async (route) => {
      await pending
      await route.fallback()
    })
    // A captive portal may serve a non-audio response on the first load.
    if (touch)
      await page.route(
        '**/assets/field.wav',
        (route) => route.fulfill({ contentType: 'text/plain', body: 'not audio' }),
        { times: 1 },
      )
    await press('#solo')
    await page.waitForSelector('#loading')
    assert.equal(await page.textContent('#briefTitle'), touch ? 'Night Market' : 'Redoubt')
    assert.match(await page.textContent('#briefControls'), touch ? /Look/ : /Hold E/)
    assert.equal(await page.locator('#briefKey span').count(), 1)
    assert.equal(await page.locator('#ammo b').count(), 0)
    release()
    await page.waitForSelector('#ammo b')
    await page.waitForSelector('#loading', { state: 'hidden' })
    const rounds = Number(await page.textContent('#ammo b'))
    await page.waitForSelector(touch ? '#touch.labels #aim' : '#reminder')
    if (touch) await press('#scorebar')
    else await page.keyboard.down('Tab')
    await page.waitForSelector('#board tr.current .weaponMark')
    assert.equal(await page.locator('#board tbody tr').count(), 1)
    if (touch) await press('#closeBoard')
    else await page.keyboard.up('Tab')
    await page.waitForSelector('#board', { state: 'hidden' })
    if (touch) {
      await press('#aim')
      await page.waitForSelector('#cross', { state: 'hidden' })
      await press('#aim')
    } else {
      await page.keyboard.down('e')
      await page.waitForSelector('#cross', { state: 'hidden' })
      await page.click('#world', { button: 'right' })
      assert.equal(await page.isVisible('#cross'), false)
      await page.keyboard.up('e')
    }
    await page.waitForSelector('#cross')
    const duck = () => (touch ? press('#crouch') : page.keyboard.press('c'))
    await duck()
    await page.waitForSelector('#stance')
    assert.equal(await page.getAttribute('#crouch', 'aria-pressed'), 'true')
    await duck()
    await page.waitForSelector('#stance', { state: 'hidden' })
    assert.deepEqual(await attempts(), [])
    await page.evaluate(async () => {
      const ctx = window.mix.context
      // A slow software-rendered frame can outlast the analyser's whole
      // ring buffer. Measure the real post-compressor samples on the audio
      // thread. The parallel output stays silent.
      const source = new Blob(
        [
          `
        class Meter extends AudioWorkletProcessor {
          process(inputs) {
            for (const channel of inputs[0]) {
              for (const sample of channel) if (Math.abs(sample) > 0.01) {
                this.port.postMessage(Math.abs(sample))
                return false
              }
            }
            return true
          }
        }
        registerProcessor('meter',Meter)
      `,
        ],
        { type: 'text/javascript' },
      )
      const url = URL.createObjectURL(source)
      await ctx.audioWorklet.addModule(url)
      URL.revokeObjectURL(url)
      await ctx.suspend()
      window.peak = 0
      const meter = new AudioWorkletNode(ctx, 'meter')
      meter.port.onmessage = (e) => {
        window.peak = e.data
      }
      window.mix.connect(meter).connect(ctx.destination)
    })
    await press(touch ? '#shoot' : '#world')
    await page
      .waitForFunction(() => window.mix.context.state === 'running' && window.peak > 0.01)
      .catch(async (error) => {
        console.log(
          'Audio after fire',
          await page.evaluate(() => ({
            state: window.mix.context.state,
            peak: window.peak,
            ammo: document.querySelector('#ammo b')?.textContent,
          })),
        )
        throw error
      })
    assert.equal(await page.isVisible('#audioRetry'), false)
    await page.waitForFunction(
      (before) => Number(document.querySelector('#ammo b').textContent) < before,
      rounds,
    )
    assert.deepEqual(await attempts(), touch ? [] : ['world'])
    if (touch) await press('#mag')
    else await page.keyboard.press('r')
    await page.waitForFunction(() => document.querySelector('#reload').textContent.includes('Reloading'))
    await page.waitForFunction(
      (full) => Number(document.querySelector('#ammo b').textContent) === full,
      rounds,
    )
    assert.deepEqual(await page.evaluate(() => window.footfalls), [])
    let releaseMove
    if (touch) {
      const cdp = await page.context().newCDPSession(page)
      const { x, y, width, height } = await page.locator('#stick').boundingBox()
      const move = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
      await move('touchStart', [{ x: x + width / 2, y: y + height * 0.2 }])
      releaseMove = () => move('touchEnd', [])
    } else {
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      releaseMove = () => page.keyboard.up('w')
    }
    await page.waitForFunction(() => window.footfalls.length >= 2, null, { timeout: 15000 })
    if (!touch) {
      await page.waitForFunction(() => document.querySelector('#crouch').ariaLabel === 'Slide', null, {
        timeout: 8000,
      })
      await duck()
      await page.waitForFunction(() => document.querySelector('#stance').textContent === 'Sliding')
      await page.keyboard.up('Shift')
    }
    await releaseMove()
    if (!touch) {
      await page.waitForFunction(() => document.querySelector('#stance').textContent === 'Crouched')
      await duck()
      await page.waitForSelector('#stance', { state: 'hidden' })
    }
    const steps = await page.evaluate(() => window.footfalls)
    assert.notEqual(steps[0], steps[1])
    const first = 16.09 + (touch ? 8 : 4) * 0.32
    assert.ok(steps.every((offset) => offset >= first && offset < first + 1.28))
    if (touch) await page.waitForFunction(() => window.rainStarts === 1)
    if (touch) await press('#pause')
    else await page.keyboard.press('Escape')
    assert.equal(await page.inputValue('#replayMode'), 'off')
    await press('#replayModeChoices [data-value="on"]')
    assert.equal(await page.inputValue('#replayMode'), 'on')
    if (touch) {
      await page.waitForFunction(() => window.rainStops === 1)
      assert.equal(await page.getAttribute('#aimAssistChoices [aria-pressed="true"]', 'data-value'), 'off')
      await press('#aimAssistChoices [data-value="light"]')
      assert.equal(await page.inputValue('#aimAssist'), 'light')
    }
    if (touch) {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForSelector('body.sideways #resume')
      assert.deepEqual(
        await page.locator('#world').evaluate((c) => [c.clientWidth, c.clientHeight]),
        [844, 390],
      )
      await press('#resume')
      await page.waitForFunction(() => window.rainStarts === 2)
      await press('#aim')
      await page.waitForSelector('#cross', { state: 'hidden' })
      await press('#pause')
      await page.waitForFunction(() => window.rainStops === 2)
    }
    await page.setViewportSize(touch ? { width: 780, height: 360 } : { width: 1120, height: 640 })
    await press('#resume')
    await page.waitForFunction(() => document.getElementById('world').clientWidth === innerWidth)
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    )
    assert.deepEqual(await attempts(), touch ? [] : ['world'])
    if (touch) await page.waitForFunction(() => window.rainStarts === 3)
    assert.equal(banks, touch ? 2 : 1)
    assert.equal(models, 1)
    assert.equal(districtTextures, touch ? 2 : 0)
    // Reuse the active renderer so disposal and the cached phone shadow
    // map both get exercised when the player changes regions.
    await press('#pause')
    await press('#leave')
    await press('#edit')
    await press('#tabMap')
    await press('#mapGrid [data-index="18"]')
    await press('#botGrid [data-index="4"]')
    assert.equal(await page.locator('#botGrid [aria-pressed="true"]').count(), 1)
    assert.equal(await page.inputValue('#count'), '4')
    await press('#modeGrid [data-index="4"]')
    await press('#done')
    await press('#solo')
    await page.waitForSelector('#orders:not(:empty)')
    await page.waitForSelector('#loading', { state: 'hidden' })
    await page.waitForFunction(
      () =>
        document.getElementById('intel').textContent.includes('grove') ||
        document.getElementById('intel').textContent.includes('lodges'),
    )
    assert.equal(await page.textContent('#briefTitle'), 'Canopy')
    assert.equal(await page.locator('#briefKey span').count(), 2)
    // Redoubt and Canopy share one sky. Chrome may reuse its decoded image.
    assert.deepEqual(
      [...new Set(probes)],
      touch ? ['sunset_jhbcentral', 'kloofendal_38d'] : ['kloofendal_38d'],
    )
    assert.equal(forestTextures, 2)
    assert.deepEqual(fixtures, [touch ? 12 : 26, 18])
    assert.deepEqual(skies, [touch ? 12 : 26, 18])
    assert.deepEqual(
      await page.evaluate(() => [window.rainStarts, window.rainStops]),
      touch ? [3, 3] : [0, 0],
    )
    if (touch) await checkPinch(page)
    assert.deepEqual(errors, [])
    console.log(
      touch ? 'Touch' : 'Desktop',
      'loadout, aim, firing, reload, footsteps, audio bank, capture requests, resume and Woodland Relay passed',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
