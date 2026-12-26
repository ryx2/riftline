import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, Texture, Raycaster, Vector3 } from 'three'
import { alpine } from '../src/alpine.mjs'
import { pack } from '../src/view.mjs'
import { landscape, unload } from '../src/materials.mjs'
import { footprints } from '../src/snow.mjs'
import { district, layout, layoutVersions } from '../src/maps.mjs'
import { wings } from '../src/summit-plan.mjs'
import { newGame, free, move, wall, add, tick, bots, sight } from '../src/sim.mjs'
import { RELAY } from '../src/relay.mjs'

test('Summit has a three-way route through each wing with a solid courtyard firing rest', () => {
  newGame(0)
  assert.equal(layoutVersions[0], 1)
  for (const { x, z, front: f } of wings) {
    assert.equal(district(0, z, x), x < 0 ? 'Array lab' : 'Operations')
    const p = { x: x - 5, z }
    move(p, 10, 0)
    assert.equal(p.x, x + 5)
    Object.assign(p, { x, z: z - f * 4 })
    move(p, 0, f * 12)
    assert.ok(free(p.x, p.z))
    assert.ok(Math.abs((p.z - z) * f - 1.95) < 0.001)
    for (const h of [0.29, 1.02, 1.36]) assert.ok(wall(x, h, z, 0, 0, f) < 2.33)
    assert.ok(wall(x, 1.56, z, 0, 0, f) > 6)
    assert.ok(wall(x, 2.29, z, 0, 0, f) < 2.7)
    assert.ok(Math.abs(wall(x, 1.56, z, 0, 1, 0) - 0.96) < 1e-6)
    assert.ok(!free(x + 2.4, z + f * 1.5))
    assert.ok(!free(x - 2.4, z - f * 1.5))
  }
})
test('the host catches aimed shots on the sill until the defender stands', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  for (const { x, z, front: f } of wings) {
    const g = newGame(0)
    const shooter = add(g, 'a', 'Out'),
      defender = add(g, 'b', 'In')
    Object.assign(shooter, {
      x,
      z: z + f * 7,
      yaw: f > 0 ? 0 : Math.PI,
      pitch: Math.atan((1.31 - 1.56) / 5.2),
      shield: 0,
    })
    Object.assign(defender, { x, z: z + f * 1.8, shield: 0, duck: 1 })
    defender.input.crouch = true
    shooter.input.fire = true
    assert.ok(!sight(shooter, defender))
    tick(g, 1 / 60)
    assert.equal(defender.hp, 100)
    assert.ok(Math.abs((g.events[0].z - z) * f - 3) < 1e-5)
    defender.input.crouch = false
    defender.duck = 0
    shooter.pitch = shooter.cool = 0
    assert.ok(sight(shooter, defender))
    tick(g, 1 / 60)
    assert.ok(defender.hp < 100)
  }
})
test('Relay bots can route through both labs from the rear doorway to a side exit', () => {
  for (const { x, z, front: f } of wings) {
    const g = newGame(0, RELAY)
    bots(g, 1)
    const p = g.players[0]
    Object.assign(p, { x, z: z - f * 3, think: 0 })
    g.relay.zones[0] = { x: x + 5 * f, z }
    let entered = false
    for (let i = 0; i < 420 && !p.held; i++) {
      tick(g, 1 / 60)
      if (Math.abs(p.x - x) < 1.01 && Math.abs(p.z - z) < 1.04) entered = true
      assert.ok(free(p.x, p.z))
    }
    assert.ok(entered)
    assert.ok(p.held > 0)
  }
})
test('Summit snow tracks stop inside the laboratories and resume outside', () => {
  const root = new Group()
  const step = footprints(root, true, 0)
  const p = { x: -13, z: -14, hp: 100, yaw: 0, life: 1, id: 'a' }
  const g = { players: [p], time: 50, round: 1 }
  const count = () => root.getObjectByName('Tracks').count
  for (const z of [-14, -13, -12, -11, -10, -9]) {
    p.z = z
    step(g)
  }
  assert.equal(count(), 1)
  for (const x of [-12, -11, -10, -9, -8]) {
    p.x = x
    step(g)
  }
  assert.equal(count(), 3)
  step.dispose()
})
test('both renderer tiers keep three doors and the sightline clear on the actual Summit meshes', () => {
  for (const mobile of [true, false]) {
    const root = new Group()
    const place = () => {}
    place.finish = () => {}
    alpine(root, 0, layout(0), landscape(root, 0, mobile), pack, mobile, place, () => new Texture())
    root.updateMatrixWorld(true)
    const solids = root.children.filter((m) => m.isMesh && !m.material.transparent)
    function hits(x, y, z, dx, dz, range) {
      return new Raycaster(new Vector3(x, y, z), new Vector3(dx, 0, dz), 0, range).intersectObjects(solids)
    }
    for (const { x, z, front: f } of wings) {
      for (const y of [0.27, 1.02, 1.56, 1.89]) {
        for (const offset of [-0.53, 0, 0.53]) {
          assert.equal(hits(x - 4.2, y, z + offset, 1, 0, 8.4).length, 0)
          assert.equal(hits(x + offset, y, z - f * 4, 0, f, 4).length, 0)
        }
        for (const u of [-1.35, 0, 1.35]) assert.equal(hits(x + u, y, z, 0, f, 4).length > 0, y < 1.4)
      }
    }
    unload(root)
  }
})

test('sliding out of a lab starts both grooves on snow beyond the threshold', () => {
  const root = new Group(),
    rig = new Group()
  const legs = [-1, 1].map((s) => {
    const boot = new Group()
    rig.add(boot)
    boot.position.set(0.17 * s, 0.11, -0.032)
    return { boot }
  })
  const actor = { rig, contact: { legs } }
  const p = { id: 'slider', life: 1, hp: 100 }
  const step = footprints(root, true, 0)
  const marks = root.getObjectByName('Tracks')
  for (const z of [-11.3, -11.6, -11.9, -12.3, -12.6]) {
    rig.position.set(-13, 0, z)
    rig.updateMatrixWorld(true)
    step.track(actor, p, 0, true, false)
    assert.equal(marks.count, z < -12.3 ? 2 : 0)
  }
  const groove = new Matrix4()
  marks.getMatrixAt(0, groove)
  assert.ok(Math.abs(groove.elements[14] + 12.45) < 0.001)
  step.dispose()
})
