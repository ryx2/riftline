import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster, Vector3 } from 'three'
import { newGame, add, move, wall, accept, sight, bots, tick, free, walk, R } from '../src/sim.mjs'
import { eye, EYE, startSlide } from '../src/stance.mjs'
import { district, layout } from '../src/maps.mjs'
import { encodeFrame, decodeFrame, packet } from '../src/stream.mjs'
import { radarLevel, visibleOnRadar } from '../src/hud.mjs'
import { modes } from '../src/catalog.mjs'
import { highlight } from '../src/highlight.mjs'
import { RELAY } from '../src/relay.mjs'
import { bridge } from '../src/aqueduct-plan.mjs'
import { badlands } from '../src/badlands.mjs'
import { pack } from '../src/view.mjs'
import { landscape, unload } from '../src/materials.mjs'
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + ' != ' + b)
const frame = (g) => decodeFrame(packet(encodeFrame(g), g.events, 'b', 0))

test('all three arches pass below the high route without changing floors', () => {
  newGame(10)
  for (const x of [-3.2, 0, 3.2]) {
    for (const s of [-1, 1]) {
      const low = { x, z: -7 + s * 3 }
      const high = { x: -14, z: -7 }
      move(low, 0, -3 * s)
      move(high, 14 + x, 0)
      near(low.z, high.z)
      near(low.x, high.x)
      assert.equal(radarLevel(low, high), 1)
      assert.equal(radarLevel(high, low), -1)
      assert.equal(radarLevel(low, { ...low, duck: 1 }), 0)
      assert.ok(!visibleOnRadar({ ...low, id: 'a' }, { ...high, id: 'b', hp: 100 }))
      near(eye(low), EYE)
      near(eye(high), EYE + bridge.height)
      assert.equal(district(10, low.z, low.x, low.under), 'Vaults')
      assert.equal(district(10, high.z, high.x, high.under), 'Aqueduct')
      assert.ok(!sight(low, high) && !sight(high, low))
      near(wall(x, EYE, -7, 0, 1, 0), 3.2 - EYE)
      near(wall(x + 0.72, EYE, -7, 0, 1, 0), 2 + 0.96 - EYE)
      near(wall(x, eye(high), -7, 0, -1, 0), EYE)
      move(high, 0, 20 * s)
      near(high.z, -7 + s * (2.4 - 0.34 - R))
      move(low, 20 * s, 0)
      near(low.x, x + s * (1.2 - R))
      move(low, 0, -3 * s)
      near(low.z, -7 - 3 * s)
      assert.ok(!low.under)
    }
  }
})

test('authority derives the level through a slide and rejects attempts to switch through stone', () => {
  const g = newGame(10)
  const p = add(g, 'a', 'Guest')
  Object.assign(p, { x: 0, z: -3.8, yaw: 0, runUp: 2 })
  const predicted = { ...p }
  assert.ok(startSlide(predicted))
  const submit = (x, z) =>
    accept(p, { ...p, x, z, crouch: true, sliding: true, under: !predicted.under, y: 900 }, 0.06)
  for (let j = 0; j < 24; j++) {
    walk(predicted, { ...p.input, crouch: true, f: 1 }, 0.03)
    submit(predicted.x, predicted.z)
    near(eye(frame(g).players[0]), EYE)
    assert.equal(p.under, predicted.under)
    assert.ok(!p.correction)
  }
  assert.ok(p.under)
  submit(3.2, p.z)
  assert.equal(p.correction, 1)
  near(p.x, 0)
  Object.assign(p, { x: 0, z: -7, under: false })
  submit(0, -10)
  assert.equal(p.correction, 2)
  near(p.z, -7)
  for (let i = 1; i <= 22; i++) submit(i * 0.5, -7)
  assert.equal(p.correction, 2)
  near(p.x, 11)
})

test('the lower shooter hits through the arch, misses the player above and stays below in guest replay', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  const g = newGame(10),
    reel = highlight()
  const a = add(g, 'a', 'Lower'),
    b = add(g, 'b', 'Outside'),
    c = add(g, 'c', 'Upper')
  Object.assign(a, { x: 0, z: -10, yaw: Math.PI, pitch: 0, k: modes[0].limit - 1 })
  move(a, 0, 2)
  Object.assign(b, { x: 0, z: -2, hp: 1, hurt: 4, shield: 0 })
  Object.assign(c, { x: 0, z: -6, shield: 0 })
  for (let j = 0; j < 50; j++) {
    tick(g, 1 / 60)
    reel.sample(frame(g), 1 / 60)
  }
  a.input.fire = true
  tick(g, 1 / 60)
  assert.equal(g.events[0].hit, b.id)
  assert.equal(c.hp, 100)
  const clip = reel.sample(frame(g), 1 / 60)
  near(eye(clip.eye), EYE)
  near(eye(clip.scene.players[2]), EYE + bridge.height)
})

test('bots route separately through each tunnel or along the parapet', () => {
  for (const [x, z, gx, gz] of [
    [0, -11, 0, 0],
    [-3, -10, -3, 0],
    [3, -4, 3, -14],
    [-14, -7, 14, -7],
  ]) {
    const g = newGame(10, RELAY)
    bots(g, 1)
    const p = g.players[0]
    Object.assign(p, { x, z, think: 0 })
    g.relay.zones[0] = { x: gx, z: gz }
    let crossed = false
    for (let i = 0; i < 600 && !p.held; i++) {
      tick(g, 1 / 60)
      assert.ok(free(p.x, p.z, R, p.under))
      if (Math.abs(p.z + 7) < 0.1 && Math.abs(p.x - (gx === 14 ? 0 : x)) < 0.1) {
        crossed = true
        assert.equal(p.under, gx !== 14)
      }
    }
    assert.ok(crossed && p.held)
  }
})

test('rendered vaults clear both axes and stone stops shots on both renderer tiers', () => {
  for (const mobile of [true, false]) {
    newGame(10)
    const root = new Group()
    root.userData.lamps = []
    const place = () => {}
    place.finish = () => {}
    badlands(root, 10, layout(10), landscape(root, 1, mobile), pack, mobile, place)
    root.updateMatrixWorld(true)
    const meshes = root.children.filter((m) => m.isMesh && !m.material.transparent)
    const hits = (x, y, z, dx, dy, dz, d) =>
      new Raycaster(new Vector3(x, y, z), new Vector3(dx, dy, dz), 0, d).intersectObjects(meshes)
    assert.equal(root.userData.lamps.length, 6)
    for (const y of [0.22, 1.02, EYE, 1.9]) {
      for (const x of [-3.2, 0, 3.2])
        for (const offset of [-0.72, 0, 0.72]) {
          assert.equal(hits(x + offset, y, -10, 0, 0, 1, 6).length, 0)
          assert.ok(hits(x, y, -7, 1, 0, 0, 1.25).length)
        }
      assert.equal(hits(-6, bridge.height + y, -7, 1, 0, 0, 12).length, 0)
    }
    // The decorative collar projects less than four cm below the vault.
    const ceiling = hits(0, EYE, -7, 0, 1, 0, 3)[0].distance
    assert.ok(Math.abs(ceiling - wall(0, EYE, -7, 0, 1, 0)) < 0.04)
    unload(root)
  }
})
