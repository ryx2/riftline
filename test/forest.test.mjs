import test from 'node:test'
import assert from 'node:assert/strict'
import { ground } from '../src/elevation.mjs'
import { district, layoutVersions } from '../src/maps.mjs'
import { eye } from '../src/stance.mjs'
import { add, tick, EYE, R, newGame, move, wall, free } from '../src/sim.mjs'

test('a standing player can shoot over the conveyor and clear the log parapet to hit the ramp support', () => {
  newGame(16)
  assert.ok(wall(1, 1, 2, 0, 0, -1) < 2)
  assert.ok(wall(1, EYE, 2, 0, 0, -1) > 5)
  newGame(17)
  assert.ok(wall(0, 1, 0, 1, 0, 0) < 2)
  assert.equal(wall(0, EYE, 0, 1, 0, 0), 2.12)
})
test('fire tower, canopy bridge and cistern have open passages and solid ceilings', () => {
  for (const [i, x, z, h] of [
    [17, 0, 0, 4.05],
    [18, 0, 0, 3.15],
    [20, -3, 1, 3.55],
  ]) {
    newGame(i)
    const p = { x, z: z - 3, under: i === 17 || i === 18 }
    move(p, 0, 6)
    assert.equal(p.z, z + 3)
    assert.equal(wall(x, EYE, z, 0, 1, 0), h - EYE)
  }
})
test('ridge crossing has a clear run with a roof and solid posts', () => {
  newGame(19)
  const p = { x: 6, z: -12 }
  move(p, 0, 12)
  assert.equal(ground(p.x, p.z), 2.64)
  assert.equal(wall(6, 4, 0, 0, 1, 0), 2)
  assert.ok(!free(8.23, 0))
  move(p, 0, 12)
  assert.equal(p.z, 12)
})

test('both Canopy lodges connect three approaches and block movement through their windows', () => {
  newGame(18)
  assert.equal(layoutVersions[18], 4)
  assert.equal(district(18, 0, 0, true), 'Underbridge')
  for (const s of [-1, 1]) {
    assert.equal(district(18, 0, 7 * s, true), s > 0 ? 'Dispatch' : 'Rescue')
    for (const offset of [-0.51, 0, 0.51]) {
      const p = { x: 7 * s + offset, z: 4 * s }
      move(p, 0, -8 * s)
      assert.equal(p.z, -4 * s)
      const q = { x: 11 * s, z: -1.5 * s + offset * 0.75 }
      move(q, -4 * s, 0)
      assert.equal(q.x, 7 * s)
      assert.ok(free(q.x, q.z))
    }
    const p = { x: 7 * s, z: 0, under: true }
    move(p, -12 * s, 0)
    assert.ok(Math.abs(p.x * s - (4.58 + R)) < 0.00001)
    assert.ok(free(p.x, p.z))
    assert.equal(wall(7 * s, EYE, 0, 0, 1, 0), 2.81 - EYE)
    assert.ok(wall(7 * s, EYE, 4 * s, 0, 0, -s) > 8)
    assert.ok(wall(7 * s, 2.4, 4 * s, 0, 0, -s) < 1.1)
    assert.ok(wall(7 * s, 0.8, 1.2 * s, s, 0, 0) < 1.65)
  }
})

test('opposite Canopy windows have a standing sightline with cover below it', () => {
  newGame(18)
  for (const s of [-1, 1]) {
    for (const z of [-1, 0, 1]) {
      const p = { x: s * 7, z, under: true, duck: 0 }
      assert.ok(wall(p.x, eye(p), z, -s, 0, 0) > 14)
      p.duck = 1
      assert.ok(Math.abs(wall(p.x, eye(p), z, -s, 0, 0) - 2.42) < 0.001)
      // Even the top of the crouched hitbox stays covered across the bridge.
      assert.ok(wall(-p.x, EYE, z, s, (eye(p) + 0.35 - EYE) / 14, 0) < 12)
    }
  }
})

test('bots take both rows of the side door instead of detouring to a trail entrance', () => {
  for (const s of [-1, 1])
    for (const z of [-1, -2]) {
      const g = newGame(18),
        bot = add(g, 'a', 'Bot', 0, true),
        target = add(g, 'b', 'Player', 0)
      Object.assign(bot, { x: 11 * s, z: z * s, think: 0, shield: 0 })
      // Spawn protection keeps the bot in pursuit instead of strafing to fire.
      Object.assign(target, { x: 7 * s, z: z * s, under: true, shield: 5 })
      for (let i = 0; i < 22; i++) tick(g, 0.05)
      assert.ok(Math.abs(bot.x - target.x) < 0.25)
      assert.equal(bot.z, target.z)
    }
})

test('bots aim through the open lodge windows and retain chest aim in the open', () => {
  for (const z of [0, 4]) {
    const g = newGame(18),
      bot = add(g, 'a', 'Bot', 0, true),
      target = add(g, 'b', 'Player', 0)
    Object.assign(bot, { x: 6, z, under: z === 0, yaw: -Math.PI / 2, shield: 0 })
    Object.assign(target, { x: -6, z, under: z === 0, shield: 0 })
    tick(g, 0.01)
    assert.equal(bot.focus, target.id)
    assert.ok(wall(6, EYE, z, -1, Math.tan(bot.pitch), 0) > 12)
    assert.ok(Math.abs(12 * Math.tan(bot.pitch) + (z ? 0.38 : 0.11)) < 0.0001)
    assert.equal(bot.input.fire, false)
  }
})
