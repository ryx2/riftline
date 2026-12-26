import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster, Vector3 } from 'three'
import { newGame, add, accept, free, move, sight, tick, wall, snapshot } from '../src/sim.mjs'
import { district, layout, layoutVersions } from '../src/maps.mjs'
import { car } from '../src/mail-plan.mjs'
import { eye } from '../src/stance.mjs'
import { ground, flatSite } from '../src/elevation.mjs'
import { RELAY, RADIUS } from '../src/relay.mjs'
import { harbor } from '../src/harbor.mjs'
import { pack } from '../src/view.mjs'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' != ' + b)

test('Freight guests can climb either ramp and leave on the other without a host correction', () => {
  assert.equal(layoutVersions[22], 2)
  for (const s of [-1, 1]) {
    const game = newGame(22, RELAY)
    assert.ok(game.relay.zones.every((zone) => flatSite(zone, RADIUS)))
    const p = add(game, 'guest', 'Guest')
    const x = car.x + s * car.door
    Object.assign(p, { x, z: s * 5 })
    function step(x, z) {
      assert.ok(free(x, z))
      accept(p, { ...p, x, z }, 0.06)
      near(p.x, x)
      near(p.z, z)
      near(eye(p), eye(snapshot(game).players[0]))
      near(ground(x, z), car.floor * Math.max(0, Math.min(1, (4.75 - Math.abs(z)) / 3.25)))
    }
    for (let j = 19; j >= 0; j--) step(x, j * s * 0.25)
    assert.equal(district(22, p.z, p.x), 'Mail car')
    for (let j = 1; j <= 24; j++) step(x - 0.3 * j * s, 0)
    for (let j = 1; j <= 20; j++) step(car.x - s * car.door, -j * s * 0.25)
    assert.equal(p.correction || 0, 0)
    Object.assign(p, { x, z: 3 * s })
    accept(p, { ...p, x: x + 2 }, 0.35)
    assert.equal(p.correction, 1)
    near(p.x, x)
  }
})

test('bots reach the opposite side through the elevated mail aisle', () => {
  for (const s of [-1, 1]) {
    const game = newGame(22)
    const b = add(game, 'b', 'Bot', 0, true),
      p = add(game, 'p', 'Visitor')
    Object.assign(b, { x: s > 0 ? 12 : 5, z: s * 6, think: 0, shield: 0 })
    Object.assign(p, { x: s > 0 ? 5 : 12, z: -s * 5, shield: 12 })
    let inside = false
    for (let j = 0; j < 120; j++) {
      tick(game, 0.05)
      if (Math.abs(b.x - car.x) < 0.28 && ground(b.x, b.z) === car.floor) inside = true
      assert.ok(free(b.x, b.z))
    }
    assert.ok(inside)
    near(b.x, p.x)
    near(b.z, p.z)
  }
})

test('the visible railcar floor and six window sills match projectile and player cover', () => {
  newGame(22)
  for (const mobile of [false, true]) {
    const root = new Group()
    const batches = { wall: pack(root), steel: pack(root), wood: pack(root) }
    const far = pack(root, false),
      place = () => {}
    place.finish = () => {}
    harbor(root, 22, layout(22), batches, far, mobile, place)
    for (const b of [...Object.values(batches), far]) b.end()
    root.updateMatrixWorld(true)
    function ray(x, y, z, dx, dy, dz) {
      const expected = wall(x, y, z, dx, dy, dz)
      const r = new Raycaster(new Vector3(x, y, z), new Vector3(dx, dy, dz), 0, 3)
      const actual = r.intersectObject(root)[0]?.distance ?? Infinity
      assert.ok(
        Math.abs(actual - expected) < 0.08 || (expected > 3 && actual > 3),
        [x, y, z, actual, expected].join(' '),
      )
      return expected
    }
    for (const s of [-1, 1]) {
      for (const dz of [0, 1.2, 1.84, 2.44, 3.9, 4.47]) {
        const x = car.x + car.door * s,
          z = s * dz
        near(ray(x, ground(x, z) + 1, z, 0, -1, 0), 1)
      }
      for (const x of [car.x - s * 4.88, car.x - s * 2.49]) {
        const p = { x, z: s * 0.72 },
          other = { x, z: s * 5.45 }
        assert.ok(sight(p, other) && sight(other, p))
        assert.ok(ray(x, eye(p), p.z, 0, 0, s) > 3)
        p.duck = 1
        assert.ok(!sight(p, other) && !sight(other, p))
        assert.ok(ray(x, eye(p), p.z, 0, 0, s) < 0.6)
        move(p, 0, s * 4)
        assert.ok(Math.abs(p.z) < 1)
      }
      const p = { x: car.x + s * 5.5, z: 0 }
      assert.ok(ray(p.x, eye(p), 0, s, 0, 0) > 2)
      p.duck = 1
      assert.ok(ray(p.x, eye(p), 0, s, 0, 0) < 1)
      move(p, 4 * s, 0)
      assert.ok(Math.abs(p.x - car.x) < 6)
    }
    root.userData.disposeBags?.()
  }
})
