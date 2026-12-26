import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { activate, free } from '../src/sim.mjs'
import { REDOUBT } from '../src/maps.mjs'
import { lighting, sunlight } from '../src/light.mjs'

test('the first person light follows the sun and nearby cover', () => {
  activate(REDOUBT)
  const sun = new T.DirectionalLight()
  sun.position.set(-28, 26, 20)
  assert.ok(free(-2, 10) && free(0, 10))
  assert.equal(sunlight(-2, 10, sun), 0)
  assert.equal(sunlight(0, 10, sun), 1)
  sun.position.set(0, 26, 0)
  assert.equal(sunlight(0, 10, sun), 1)
})
test('touch and devices without HDR support keep tone mapping without offscreen targets', () => {
  for (const mobile of [false, true]) {
    const device = { extensions: { has: () => mobile } }
    assert.equal(lighting(device, mobile, new T.PerspectiveCamera()), undefined)
    assert.equal(device.toneMapping, T.ACESFilmicToneMapping)
  }
})
