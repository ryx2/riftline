import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, add, accept, move, R, free, tick, wall, sight } from '../src/sim.mjs'
import { district } from '../src/maps.mjs'
import { eye } from '../src/stance.mjs'
import { ground } from '../src/elevation.mjs'
import { trestle } from '../src/trestle-plan.mjs'
import { decodeFrame, encodeFrame, packet } from '../src/stream.mjs'

test('both Canopy approaches keep a guest on the correct level, including the ramp turn and descent', () => {
  for (const side of [-1, 1]) {
    const g = newGame(18),
      host = add(g, 'r', 'Guest')
    Object.assign(host, { x: 19 * side, z: -1.5 * side })
    const p = { ...host }
    function walkTo(x, z) {
      const dx = x * side - p.x,
        dz = z * side - p.z
      const steps = Math.ceil(Math.hypot(dx, dz) / 0.29)
      for (let j = 0; j < steps; j++) {
        const before = ground(p.x, p.z, p.under)
        move(p, dx / steps, dz / steps)
        assert.ok(free(p.x, p.z, R, p.under))
        assert.ok(Math.abs(ground(p.x, p.z, p.under) - before) < 0.14)
        // A client-supplied level cannot override the approach geometry.
        accept(host, { ...p, under: !p.under }, 0.05)
        assert.equal(host.correction || 0, 0)
        assert.equal(host.x, p.x)
        assert.equal(host.z, p.z)
        assert.equal(host.under, p.under)
      }
      assert.ok(Math.hypot(p.x - x * side, p.z - z * side) < 0.001)
      return ground(p.x, p.z, p.under)
    }
    assert.equal(walkTo(7, -1.5), 0)
    assert.equal(walkTo(7, 0), 0)
    assert.ok(host.under)
    walkTo(7, -1.5)
    walkTo(19, -1.5)
    walkTo(19, 1)
    assert.equal(walkTo(7, 1), trestle.rise)
    assert.equal(walkTo(7, 0), trestle.rise)
    assert.ok(!host.under)
    walkTo(4, 1)
    walkTo(2, 1.55)
    assert.equal(walkTo(0, 1.55), trestle.rise)
    assert.equal(district(18, p.z, p.x, p.under), 'Trestle')
    walkTo(-2, 1.55)
    walkTo(-4, 1)
    walkTo(-7, 1)
    walkTo(-7, -1)
    assert.equal(walkTo(-19, -1), 0)
  }
})

test('upper railings and cargo stop a sprint while the lower passage stays clear', () => {
  newGame(18)
  for (const s of [-1, 1]) {
    const p = { x: s * 3, z: 0 }
    move(p, -s * 6, 0)
    assert.ok(Math.abs(p.x * s - 0.78 - R) < 0.00001)
    move(p, 0, s * 6)
    assert.ok(Math.abs(p.z * s - 2.76 + R) < 0.00001)
    assert.ok(!p.under)
    assert.equal(ground(p.x, p.z, p.under), 3.4)
    const q = { x: 0, z: -4 * s }
    move(q, 0, 4 * s)
    assert.ok(q.under)
    assert.equal(ground(q.x, q.z, q.under), 0)
    assert.equal(sight(q, p), false)
    assert.equal(sight(p, q), false)
    move(q, 0, 4 * s)
    assert.equal(q.z, 4 * s)
  }
})

test('loft shots can break the upper panes without disturbing the lower glass or players', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  const g = newGame(18),
    p = add(g, 'p', 'High'),
    q = add(g, 'q', 'Low')
  Object.assign(p, { x: 7, z: 1, yaw: Math.PI, pitch: 0, shield: 0 })
  Object.assign(q, { x: 7, z: 2, under: true, shield: 0 })
  p.input.fire = true
  tick(g, 0.03)
  assert.equal(q.hp, 100)
  assert.equal(g.events[0].glass.length, 1)
  assert.equal(g.broken, 8)
  const copy = decodeFrame(JSON.parse(JSON.stringify(packet(encodeFrame(g), g.events, 'p', 0))))
  assert.equal(copy.broken, 8)
  const [upper, lower] = copy.players
  assert.equal(eye(upper) - eye(lower), trestle.rise)
  assert.equal(sight(upper, lower), false)
  assert.ok(wall(p.x, eye(p), p.z, 0, 0, 1) > 2)
  assert.ok(wall(p.x, trestle.rise + 0.9, p.z, 0, 0, 1) < 2)
})

test('bots reach both lofts from the trail, routing around the strapped cases', () => {
  for (const side of [-1, 1]) {
    const g = newGame(18),
      bot = add(g, 'b', 'Ranger', 0, true),
      target = add(g, 't', 'Target')
    Object.assign(bot, { x: 19 * side, z: side, shield: 0, think: 0 })
    Object.assign(target, { x: -7 * side, z: -side, shield: 30 })
    for (let i = 0; i < 225; i++) {
      tick(g, 0.05)
      assert.ok(free(bot.x, bot.z, R, bot.under))
    }
    assert.ok(Math.hypot(bot.x - target.x, bot.z - target.z) < 0.25)
    assert.equal(ground(bot.x, bot.z, bot.under), trestle.rise)
  }
})
