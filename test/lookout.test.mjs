import test from 'node:test'
import assert from 'node:assert/strict'
import { add, accept, free, move, newGame, R, sight, tick, wall } from '../src/sim.mjs'
import { eye } from '../src/stance.mjs'
import { district } from '../src/maps.mjs'
import { ground } from '../src/elevation.mjs'
import { lookout } from '../src/lookout-plan.mjs'
import { encodeFrame, decodeFrame, packet } from '../src/stream.mjs'

test('Firewatch guests cross the upper station and pass underneath on independent routes', () => {
  for (const s of [-1, 1])
    for (const high of [false, true]) {
      const g = newGame(17)
      const host = add(g, 'a', 'Guest')
      Object.assign(host, high ? { x: 13 * s, z: 0 } : { x: 0, z: 5 * s })
      const p = { ...host }
      const walk = (x, z) => {
        const n = Math.ceil(Math.hypot(p.x - x, p.z - z) / 0.275)
        const dx = (x - p.x) / n,
          dz = (z - p.z) / n
        for (let i = 0; i < n; i++) {
          const before = ground(p.x, p.z, p.under)
          move(p, dx, dz)
          assert.ok(free(p.x, p.z, R, p.under))
          assert.ok(Math.abs(ground(p.x, p.z, p.under) - before) < 0.13)
          accept(host, { ...p, under: !p.under }, 0.05)
          assert.equal(host.correction || 0, 0)
          assert.equal(host.under, p.under)
          assert.equal(host.x, p.x)
          assert.equal(host.z, p.z)
        }
        assert.ok(Math.hypot(p.x - x, p.z - z) < 0.001)
      }
      if (high) {
        walk(8 * s, 0)
        assert.equal(district(17, p.z, p.x, p.under), s < 0 ? 'West climb' : 'East climb')
        walk(2 * s, 0)
        walk(2 * s, 1.8)
        walk(0, 1.8)
        assert.equal(district(17, p.z, p.x, p.under), 'Fire lookout')
        assert.equal(ground(p.x, p.z, p.under), lookout.rise)
        walk(-2 * s, 1.8)
        walk(-2 * s, 0)
        walk(-13 * s, 0)
      } else {
        walk(0, 0)
        assert.equal(district(17, p.z, p.x, p.under), 'Tower trail')
        assert.equal(ground(p.x, p.z, p.under), 0)
        walk(0, -5 * s)
      }
      assert.equal(ground(p.x, p.z, p.under), 0)
      assert.equal(p.under, false)
    }
})

test('the station shields the trail, the chart table stops a sprint and each window breaks on its own', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  for (const s of [-1, 1])
    for (const a of [-1, 1]) {
      const g = newGame(17)
      const p = add(g, 'a', 'High'),
        q = add(g, 'b', 'Low')
      Object.assign(p, { x: 1.3 * a, z: s * 2, yaw: s > 0 ? Math.PI : 0, pitch: 0, shield: 0 })
      Object.assign(q, { x: 0, z: 0, under: true, shield: 0 })
      assert.equal(sight(q, p), false)
      assert.equal(sight(p, q), false)
      assert.ok(wall(p.x, lookout.rise + 0.8, p.z, 0, 0, s) < 1)
      assert.ok(wall(p.x, eye(p), p.z, 0, 0, s) > 5)
      p.input.fire = true
      tick(g, 0.03)
      assert.equal(g.events[0].glass.length, 1)
      const copy = decodeFrame(JSON.parse(JSON.stringify(packet(encodeFrame(g), g.events, 'a', 0))))
      assert.equal(copy.broken, 1 << ((s > 0 ? 2 : 0) + (a > 0 ? 1 : 0)))
      assert.equal(eye(copy.players[0]) - eye(copy.players[1]), lookout.rise)
      move(p, 0, s * 10)
      assert.ok(Math.abs(p.z * s - (2.92 - R)) < 0.00001)
      const runner = { x: 5 * s, z: 0 }
      move(runner, -s * 10, 0)
      assert.ok(Math.abs(runner.x * s - (0.69 + R)) < 0.00001)
    }
})

test('bots climb both Firewatch ramps and turn around the instrument', () => {
  for (const side of [-1, 1]) {
    const g = newGame(17)
    const bot = add(g, 'b', 'Ranger', 0, true),
      enemy = add(g, 'a', 'Runner')
    Object.assign(bot, { x: side * 14, z: 0, shield: 0, think: 0 })
    Object.assign(enemy, { x: -side * 2, z: 2, shield: 30 })
    for (let i = 0; i < 125; i++) {
      tick(g, 0.05)
      assert.ok(free(bot.x, bot.z, R, bot.under))
    }
    assert.ok(Math.hypot(bot.x - enemy.x, bot.z - enemy.z) < 0.25)
    assert.equal(ground(bot.x, bot.z, bot.under), lookout.rise)
  }
})
