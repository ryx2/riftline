import { ground } from '../src/elevation.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { district, layoutVersions } from '../src/maps.mjs'
import { accept, newGame, spawns, free, wall, EYE, move, tick, add, sight } from '../src/sim.mjs'

test('all five objectives on each rebuilt district are reachable from spawn', () => {
  for (const i of [11, 12, 13, 14, 15]) {
    const game = newGame(i, 4)
    assert.ok(layoutVersions[i])
    const todo = [spawns[0]]
    const seen = new Set()
    while (todo.length) {
      const [x, z] = todo.pop()
      if (seen.has(x + ',' + z) || !free(x, z, 0.49)) continue
      seen.add(x + ',' + z)
      for (const [dx, dz] of [
        [0, 1],
        [0, -1],
        [-1, 0],
        [1, 0],
      ]) {
        const p = { x, z }
        move(p, dx, dz)
        if (p.x === x + dx && p.z === z + dz) todo.push([p.x, p.z])
      }
    }
    for (const { x, z } of game.relay.zones) assert.ok(seen.has(x + ',' + z), 'blocked objective in ' + i)
  }
})
test('Skyline ticket window admits standing fire and shields crouched players', () => {
  newGame(11)
  const range = (y) => wall(0.5, y, 7, 0, 0, -1)
  assert.ok(range(EYE) > 3)
  assert.ok(range(1) < 2)
  assert.ok(range(2.5) < 2)
  assert.ok(free(0, 0))
  assert.ok(wall(0, EYE, 0, 0, 1, 0) < 4)
})
test('Crosswalk buses stop shots but leave an opening between them', () => {
  newGame(13)
  assert.ok(wall(0, EYE, 0, -1, 0, 0) < 4)
  assert.ok(wall(0, EYE, 0, 1, 0, 0) < 4)
  assert.ok(wall(0, EYE, 0, 0, 0, 1) > 6)
  assert.ok(free(11, 0))
})
test('roofed interiors admit movement under solid overhead cover', () => {
  for (const i of [14, 15]) {
    newGame(i)
    const p = { x: i === 14 ? 0 : -2, z: 0 }
    assert.ok(free(p.x, p.z))
    assert.ok(wall(p.x, EYE, p.z, 0, 1, 0) < 3.2)
    move(p, 0, 1)
    assert.equal(p.z, 1)
  }
})

test('callouts distinguish the side streets from the indoor routes', () => {
  assert.equal(district(14, 0, 0), 'Dance floor')
  assert.equal(district(14, 0, 12), 'East alley')
  assert.equal(district(15, 0, -2), 'Switching hall')
  assert.equal(district(15, 0, -13), 'West alley')
  assert.equal(district(13, 0, 11), 'Bus shelter')
  assert.equal(district(11, 6, 0), 'Ticket lane')
})

test('Crosswalk doors meet the street and aisle, with a solid roof and crouch cover opposite', () => {
  newGame(13)
  assert.equal(layoutVersions[13], 2)
  for (const s of [-1, 1]) {
    const x = s * 5
    assert.equal(district(13, s * 4.5, x), s < 0 ? 'Central bus' : 'Harbour bus')
    for (const direction of [-1, 1]) {
      const z = s * 4.5 + direction * 1.5
      const p = { x: x + direction * 2, z }
      const outside = { x: x - direction * 2, z }
      assert.equal(ground(p.x, z), 0)
      move(p, -direction * 0.87, 0)
      assert.ok(Math.abs(ground(p.x, z) - 0.08) < 0.001)
      assert.ok(Math.abs(wall(p.x, 1, z, 0, -1, 0) - 0.92) < 0.001)
      move(p, -direction * 1.13, 0)
      assert.equal(ground(p.x, z), 0.16)
      assert.equal(sight(p, outside), true)
      assert.equal(sight({ ...p, duck: 1 }, outside), false)
      assert.ok(wall(x, EYE, z, 0, 1, 0) < 1)
      move(p, -direction * 4, 0)
      assert.ok(Math.abs(p.x - x) < 0.41 && free(p.x, p.z))
    }
    // Neither the ticket panels nor the windscreen are walkable.
    const p = { x, z: 4.5 * s }
    move(p, 4, 0)
    assert.ok(p.x - x < 0.41)
    move(p, 0, -10 * s)
    assert.ok(p.z * s > 1.7)
  }
})
test('a bot can follow a protected target through both staggered doors in either direction', () => {
  for (const s of [-1, 1])
    for (const direction of [-1, 1]) {
      const game = newGame(13)
      const bot = add(game, 'bot', 'Bot', 0, true),
        target = add(game, 'target', 'Target')
      Object.assign(bot, { x: 5 * s - 2 * direction, z: 4.5 * s - 1.5 * direction, think: 0 })
      Object.assign(target, { x: 5 * s + 2 * direction, z: 4.5 * s + 1.5 * direction, shield: 10 })
      let crossed = false
      for (let j = 0; j < 120; j++) {
        tick(game, 1 / 60)
        assert.ok(free(bot.x, bot.z))
        if (ground(bot.x, bot.z) === 0.16 && Math.abs(bot.z - 4.5 * s) < 0.2) crossed = true
      }
      assert.ok(crossed && Math.hypot(bot.x - target.x, bot.z - target.z) < 0.15)
    }
})

test('a guest can follow the aisle and cannot cross through a bench between packets', () => {
  const game = newGame(13)
  const guest = add(game, 'guest', 'Guest')
  Object.assign(guest, { x: 3, z: 3 })
  function send(x, z) {
    accept(guest, { x, z, life: guest.life, yaw: 0, pitch: 0 }, 0.36)
  }
  send(5, 3)
  assert.equal(guest.x, 5)
  send(7, 3)
  assert.equal(guest.x, 5)
  assert.equal(guest.correction, 1)
  send(5, 6)
  send(7, 6)
  assert.deepEqual([guest.x, guest.z, guest.correction], [7, 6, 1])
})

test('Lantern court keeps the central objective, four offset doors and four crouch positions', () => {
  const game = newGame(12, 4)
  assert.equal(layoutVersions[12], 1)
  assert.deepEqual(game.relay.zones[0], { x: 0, z: 0 })
  assert.equal(district(12, 0, 0), 'Lantern court')
  assert.ok(free(0, 0, 2.8))
  for (const [x, z] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ]) {
    const range = (u, h) => wall(u * z, h, -u * x, x, 0, z)
    assert.ok(range(1.65, 1.02) > 4.5)
    assert.ok(range(-2.1, EYE) < 3.1)
    assert.ok(range(-0.5, 1.02) < 3.1)
    assert.ok(range(-0.5, EYE) > 4.5)
    for (const [offset, open] of [
      [1.65, true],
      [-0.5, false],
      [-2.1, false],
    ]) {
      const p = { x: offset * z, z: -offset * x }
      move(p, 4.6 * x, 4.6 * z)
      assert.ok(free(p.x, p.z))
      assert.ok(Math.abs(p.x * x + p.z * z - (open ? 4.6 : 2.67)) < 0.001)
    }
  }
})
