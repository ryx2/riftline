import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
const require = createRequire(import.meta.url)
const { parseHTML } = require('linkedom'),
  three = require('three')
const esbuild = require('esbuild')
const compiled = esbuild.buildSync({
  entryPoints: ['src/main.mjs'],
  bundle: true,
  write: false,
  platform: 'node',
  external: ['three'],
  format: 'cjs',
}).outputFiles[0].text
for (let touch of [false, true])
  test('DOM and 3D scene smoke test with simulated ' + (touch ? 'touch' : 'mouse') + ' and null GPU', () => {
    let { window, document } = parseHTML(readFileSync('src/index.html', 'utf8'))
    let drawCalls = 0,
      next,
      frameTime = performance.now(),
      events = {}
    const $ = (id) => document.getElementById(id)
    for (const id of ['map', 'gun', 'perk', 'mode', 'count'])
      Object.defineProperty($(id), 'value', { value: '0', writable: true })
    const ctx = new Proxy(
      {
        createRadialGradient() {
          return { addColorStop() {} }
        },
        createLinearGradient() {
          return { addColorStop() {} }
        },
      },
      { get: (o, k) => o[k] || (() => {}) },
    )
    window.HTMLCanvasElement.prototype.getContext = () => ctx
    class NullRenderer {
      shadowMap = {}
      setPixelRatio() {}
      setSize() {}
      clear() {}
      clearDepth() {}
      render(scene, cam) {
        assert.ok(scene.children.length > 2)
        assert.ok(Number.isFinite(cam.fov))
        scene.updateMatrixWorld()
        scene.traverse((obj) => assert.ok(obj.matrixWorld.elements.every(Number.isFinite)))
        drawCalls++
      }
    }
    const win = {
      addEventListener(n, f) {
        events[n] = f
      },
    }
    vm.runInNewContext(compiled, {
      window: win,
      document,
      require: (id) => (id === 'three' ? { ...three, WebGLRenderer: NullRenderer } : require(id)),
      requestAnimationFrame: (f) => (next = f),
      matchMedia: () => ({ matches: touch }),
      navigator: { maxTouchPoints: 0 },
      location: { hash: '', protocol: 'file:' },
      innerWidth: touch ? 830 : 1350,
      innerHeight: touch ? 380 : 780,
      devicePixelRatio: 1,
      setTimeout: (...args) => setTimeout(...args).unref(),
      clearTimeout,
      console,
      performance,
    })
    const frame = () => next((frameTime += 18))
    let captures = 0
    $('world').requestPointerLock = () => captures++
    $('solo').click()
    frame()
    assert.equal(captures, 0)
    assert.equal($('hud').hidden, false)
    assert.equal($('touch').hidden, !touch)
    assert.ok(drawCalls === 2)
    if (touch) {
      $('aim').click()
      events.pointerdown({ target: $('shoot'), pointerId: 1, preventDefault() {} })
    } else {
      events.keydown({ code: 'KeyQ' })
      events.keyup({ code: 'KeyQ' })
      frame()
      assert.equal($('cross').hidden, true)
      events.keydown({ code: 'KeyQ' })
      frame()
      assert.equal($('cross').hidden, false)
      events.keydown({ code: 'KeyW' })
      $('world').onmousedown({ button: 2 })
      assert.equal(captures, 0)
      $('world').onmousedown({ button: 0 })
    }
    for (let n = 0; n < 12; n++) frame()
    assert.ok(!$('ammo').innerHTML.includes('<b>30</b>'))
    $('pause').click()
    assert.equal($('menu').hidden, false)
    $('resume').click()
    frame()
    assert.equal(captures, touch ? 0 : 1)
    $('pause').click()
    $('leave').click()
    assert.equal($('home').hidden, false)
    if (!touch) {
      for (let j = 0; j < 28; j++) {
        $('edit').click()
        $('tabMap').click()
        $('mapGrid')
          .querySelector('[data-index="' + (j % 27) + '"]')
          .click()
        $('tabGun').click()
        if (j) $('gunNext').click()
        $('tabPerks').click()
        $('perkGrid').children[j % 12].click()
        assert.equal(Number($('gun').value), j)
        $('done').click()
        $('solo').click()
        frame()
        assert.equal($('hud').hidden, false)
        $('pause').click()
        $('leave').click()
      }
    }
  })
