import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { guns } from '../src/catalog.mjs'
import { viewmodelFov } from '../src/handling.mjs'
import { sight, eyeDistance } from '../src/optics.mjs'
import { scopeSurround } from '../src/surround.mjs'
import { applyRecoil } from '../src/recoil.mjs'

function setup(mobile, gun = guns[6], width = 844, height = 390) {
  const aspect = width / height
  const camera = new T.PerspectiveCamera(gun.zoom, aspect, 0.035, 160)
  const cam2 = new T.PerspectiveCamera(viewmodelFov(gun, 1, aspect), aspect, 0.02, 5)
  const hands = new T.Scene(),
    scene = new T.Scene(),
    arena = new T.Group()
  const g = new T.Group()
  const model = { g, scope: true, ...sight(g, gun.type, false) }
  g.position.set(0, -0.165, -eyeDistance)
  hands.add(g)
  const surround = scopeSurround(hands, mobile)
  const overlay = hands.getObjectByName('Scope periphery')
  const original = new T.Vector4(1, 2, 3, 4)
  const scissor = original.clone()
  const calls = []
  arena.userData.air = { field: { value: 'dust' } }
  arena.userData.streetImage = { value: 'puddles' }
  const renderer = {
    clear() {},
    target: null,
    shadowMap: { autoUpdate: !mobile },
    getRenderTarget() {
      return this.target
    },
    setRenderTarget(target) {
      this.target = target
    },
    enabled: false,
    getScissorTest() {
      return this.enabled
    },
    setScissorTest(v) {
      this.enabled = v
    },
    setScissor(...args) {
      if (args[0].isVector4) scissor.copy(args[0])
      else scissor.set(...args)
    },
    getScissor(v) {
      v.copy(scissor)
    },
    render(world, view) {
      assert.equal(world, scene)
      if (view !== camera) {
        assert.ok(view.fov > camera.fov)
        assert.ok(view.position.equals(camera.position))
        assert.equal(this.shadowMap.autoUpdate, false)
        assert.equal(this.target.height, mobile ? 88 : 154)
        assert.equal(arena.userData.air.field.value, null)
        assert.equal(arena.userData.streetImage.value, null)
      }
      calls.push({ view, scissor: this.enabled && scissor.clone() })
    },
  }
  function draw(amount) {
    surround.align(model, cam2, amount)
    surround.primary(renderer, scene, camera, { width, height })
    surround.update(renderer, scene, camera, arena, 1 / 60)
    assert.equal(renderer.enabled, false)
    assert.ok(scissor.equals(original))
    assert.equal(renderer.target, null)
    assert.equal(renderer.shadowMap.autoUpdate, !mobile)
    assert.equal(arena.userData.air.field.value, 'dust')
    assert.equal(arena.userData.streetImage.value, 'puddles')
  }
  return { draw, camera, overlay, model, calls, renderer }
}

test('the peripheral pass only runs for raised scopes and restores renderer state', () => {
  for (const mobile of [true, false]) {
    const { draw, camera, overlay, calls } = setup(mobile)
    draw(0)
    assert.equal(calls.length, 1)
    assert.equal(overlay.visible, false)
    draw(0.46)
    assert.ok(overlay.visible)
    assert.equal(calls.length, 3)
    assert.equal(calls[1].scissor, false)
    camera.rotation.y = 0.02
    draw(1)
    assert.equal(calls.length, mobile ? 4 : 5)
    const ray = new T.Vector3(0, 0, -1).applyMatrix3(overlay.material.uniforms.reproject.value)
    assert.ok(Math.abs(ray.x - (mobile ? -Math.sin(0.02) : 0)) < 1e-6)
    camera.rotation.y = 0.12
    draw(1)
    assert.equal(calls.length, mobile ? 6 : 7)
    draw(0)
    assert.equal(overlay.visible, false)
    assert.equal(calls.at(-1).scissor, false)
  }
})

test('the phone scissor keeps every magnified reticle and its glass clear through recoil', () => {
  for (const gun of guns.filter((g) => ['Sniper', 'DMR'].includes(g.type))) {
    for (const [width, height] of [
      [844, 390],
      [390, 844],
      [1280, 720],
    ]) {
      const { draw, model, calls, overlay } = setup(true, gun, width, height)
      applyRecoil(model, { pitch: 0.06, yaw: 0.013, roll: 0.012, back: 0.035, brace: 0.5 }, 1)
      draw(1)
      const { x, y, z, w } = calls[0].scissor
      const aperture = overlay.material.uniforms.aperture.value
      assert.ok(Math.hypot(aperture.x, aperture.y) < 1e-6)
      const margin = aperture.z * height * 0.52
      assert.ok(x <= width / 2 - margin && x + z >= width / 2 + margin)
      assert.ok(y <= height / 2 - margin && y + w >= height / 2 + margin)
      assert.ok(z * w < width * height * 0.65)
    }
  }
})
