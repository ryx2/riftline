import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, Group, Texture, Vector3, Raycaster } from 'three'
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
