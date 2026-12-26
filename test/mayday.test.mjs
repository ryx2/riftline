import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAYDAY, layout, district } from '../src/maps.mjs'
import { newGame, move, wall, EYE } from '../src/sim.mjs'
import { RELAY } from '../src/relay.mjs'
import { mayday } from '../src/mayday.mjs'
import { Group, Raycaster, Vector3 } from 'three'
import { pack } from '../src/view.mjs'
import { landscape, unload } from '../src/materials.mjs'

test('Mayday opens on the four-way hold crossing, with two separate end runs', () => {
  const g = newGame(MAYDAY, RELAY)
  assert.deepEqual(g.relay.zones[0], { x: 0, z: 0 })
  assert.equal(district(MAYDAY, 0, 0), 'Cargo hold')
  for (const s of [-1, 1]) {
    const p = { x: 0, z: 0 }
    move(p, s * 20, 0)
    assert.ok(Math.abs(p.x - (s === 1 ? 11.93 : -9.03)) < 0.001)
    move(p, -s * 1.21, 0)
    move(p, 0, s * 6)
    assert.equal(p.z, s * 6)
    move(p, 0, -12 * s)
    assert.equal(p.z, -s * 6)
    const q = { x: 0, z: 0 }
    move(q, 0, 13 * s)
    assert.equal(q.z, 13 * s)
    assert.equal(wall(0, EYE, 0, 0, 0, s), 17)
  }
})

test('The visible hull and simulated hits agree at both doors, bulkheads and cargo pallets', () => {
  newGame(MAYDAY)
  const root = new Group()
  root.userData.lamps = []
  const place = () => {}
  place.finish = () => {}
  mayday(root, layout(MAYDAY), landscape(root, 1, true), pack, true, place)
  root.updateMatrixWorld()
  const hull = root.getObjectByName('Airlift 07')
  assert.ok(hull)
  const ray = (x, y, z, dx, dz, limit = 30) =>
    new Raycaster(new Vector3(x, y, z), new Vector3(dx, 0, dz), 0, limit)
  for (const s of [-1, 1]) {
    assert.equal(ray(0, EYE, 0, 0, s, 6).intersectObject(hull).length, 0)
    for (const y of [1, EYE]) {
      for (const [x, z, dx, dz] of [
        [0, 0, s, 0],
        [-5.73, 0, 0, s],
        [6, 0, 0, s],
      ]) {
        const hit = ray(x, y, z, dx, dz).intersectObject(hull)[0]
        assert.ok(hit)
        assert.ok(
          Math.abs(hit.distance - wall(x, y, z, dx, 0, dz)) < 0.24,
          [x, y, z, dx, dz, hit.distance, wall(x, y, z, dx, 0, dz)].join(','),
        )
      }
    }
    assert.ok(wall(3.92 * s, 0.87, 0, 0, 0, s) < 1.1)
    assert.ok(wall(3.92 * s, EYE, 0, 0, 0, s) > 2)
  }
  let disposed = 0
  hull.material.map.addEventListener('dispose', () => disposed++)
  unload(root)
  assert.equal(disposed, 1)
})
