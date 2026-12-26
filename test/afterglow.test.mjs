import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Group, Texture, Vector3, Raycaster } from 'three'
import { RELAY, PERIOD, zoneColor } from '../src/relay.mjs'
import { stageLighting } from '../src/afterglow.mjs'
import { layout, layoutVersions } from '../src/maps.mjs'
import { newGame, move, free, wall, EYE, R } from '../src/sim.mjs'
import { metro } from '../src/metro.mjs'
import { landscape, unload } from '../src/materials.mjs'
import { pack } from '../src/view.mjs'

test('Afterglow desk rims and speaker cabinets stop movement and shots at their visible faces', () => {
  newGame(14)
  assert.equal(layoutVersions[14], 2)
  for (const mobile of [true, false]) {
    const root = new Group()
    const texture = () =>
      new Texture({
        getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
      })
    metro(root, 14, layout(14), landscape(root, 2, mobile), pack, texture, mobile)
    root.updateMatrixWorld(true)
    const seconds = Array(PERIOD).fill(0)
    const rings = [0, 0, 0]
    root.traverse(({ instanceColor: tags }) => {
      if (!tags) return
      for (let i = 0; i < tags.count; i++) {
        if (tags.getX(i) === -2) seconds[tags.getY(i) - 1]++
        if (tags.getX(i) === -3) rings[tags.getY(i)]++
      }
    })
    assert.deepEqual(seconds, Array(PERIOD).fill(4))
    assert.deepEqual(rings, [32, 32, 32])
    const haze = root.userData.haze
    assert.equal(haze.geometry.attributes.stageIndex.array.filter((t) => t > 0).length, 6)
    for (const s of [-1, 1]) {
      for (const [start, z, y, edge] of [
        [0, -1.25, 1.23, 2.775],
        [5, -3.22, EYE, 6.63],
      ]) {
        const p = { x: start * s, z: z * s }
        const t = wall(p.x, y, p.z, s, 0, 0)
        assert.ok(Math.abs(start + t - edge) < 0.001)
        const ray = new Raycaster(new Vector3(p.x, y, p.z), new Vector3(s, 0, 0), 0, 4)
        const hits = ray.intersectObject(root).filter((h) => !h.object.material.transparent)
        assert.ok(Math.abs(hits[0].distance - t) < 0.065, JSON.stringify([start, z, s, hits[0].distance, t]))
        move(p, 6 * s, 0)
        assert.ok(free(p.x, p.z) && Math.abs(p.x * s + R - edge) < 0.001)
      }
      assert.ok(wall(0, EYE, -1.25 * s, s, 0, 0) > 6)
    }
    let disposed = 0
    haze.geometry.addEventListener('dispose', () => disposed++)
    unload(root)
    assert.equal(disposed, 1)
  }
})

test('stage shafts, projected spots and operator lighting follow the same replay clock', () => {
  newGame(14)
  const stage = stageLighting()
  const beams = []
  stage.shafts((x, y, z, size, c, intensity, k) => {
    if (k) beams.push({ x, y, z, k })
  })
  assert.equal(beams.length, 6)
  const original = stage.rig.map((p) => p.toArray())
  for (let i = 0; i < 100; i++) {
    stage.update(-0.477 * i)
    for (const { x, y, z, k } of beams) {
      const p = stage.uniforms.stageRays.value[k - 1]
      assert.equal(p.x, x)
      assert.equal(p.y, z)
      assert.ok(free(p.z, p.w, 0.4))
      const color = new Color(0)
      stage.spill({ x: (x + p.z) / 2, z: (z + p.w) / 2 }, y / 2, color)
      assert.ok(Math.max(color.r, color.g, color.b) > 0.74)
    }
  }
  const dark = new Color(0)
  stage.spill({ x: 3.7, z: 0 }, 1.56, dark)
  assert.equal(dark.getHex(), 0)
  assert.notDeepEqual(
    stage.rig.map((p) => p.toArray()),
    original,
  )
  stage.update(0)
  assert.deepEqual(
    stage.rig.map((p) => p.toArray()),
    original,
  )
})

test('Afterglow rings and desk countdown track the local Relay team only at center', () => {
  const { relay } = newGame(14, RELAY)
  const stage = stageLighting()
  for (const team of [0, 1]) {
    for (const owner of [-1, 0, 1, -2]) {
      relay.owner = owner
      for (const remaining of [PERIOD, 16.2, 5, 0.01]) {
        relay.remaining = remaining
        stage.update(2, relay, team)
        const { x, y, z, w } = stage.control.value
        assert.equal(new Color().setRGB(x, y, z).getHex(), new Color(zoneColor(owner, team)).getHex())
        assert.equal(w, Math.ceil(remaining))
      }
    }
  }
  relay.index = 1
  stage.update(3, relay, 0)
  assert.equal(stage.control.value.w, -1)
  relay.index = 0
  stage.update(4, relay, 0)
  assert.equal(stage.control.value.w, 1)
  stage.update(5)
  assert.equal(stage.control.value.w, -1)
})
