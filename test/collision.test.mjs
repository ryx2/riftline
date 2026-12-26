import test from 'node:test'
import assert from 'node:assert/strict'
import { maps, REDOUBT } from '../src/maps.mjs'
import {
  spawnYaw,
  angle,
  newGame,
  move,
  wall,
  add,
  accept,
  free,
  blocks,
  spawns,
  EYE,
  R,
} from '../src/sim.mjs'

test('Redoubt outer masonry stops a player, bullets and guests at all four corners', () => {
  const g = newGame(REDOUBT)
  const p = add(g, 'p', 'Test')
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      p.x = i * 21
      p.z = j * 14
      assert.ok(free(p.x, p.z))
      assert.ok(wall(p.x, EYE, p.z, 0, 0, j) < 1)
      accept(p, { ...p, z: j * 15.5 }, 0.3)
      assert.equal(p.z, j * 14)
      move(p, 0, j * 2.5)
      assert.ok(Math.abs(p.z) < 14.3)
      assert.ok(free(p.x, p.z))
    }
  assert.equal(free(6.86, 3.9), false)
})

test('long movements cannot skip a narrow post or a round tower edge', () => {
  newGame(6)
  const post = blocks.find((o) => o.type === 'post' && o.x === -16.5 && o.z < -14)
  const p = { x: post.x - 1, z: post.z }
  assert.ok(free(p.x, p.z) && free(p.x + 2, p.z))
  move(p, 2, 0)
  assert.ok(p.x < post.l - R && free(p.x, p.z))
  newGame(26)
  const q = { x: 6.86 + 3.31 + R - 0.01, z: -0.4 }
  assert.ok(free(q.x, q.z) && free(q.x, q.z + 0.8))
  move(q, 0, 0.8)
  assert.ok(q.z < 0 && free(q.x, q.z))
})

test('all spawn lanes stay inside the perimeter even across a stalled frame', () => {
  for (const i of maps.keys()) {
    newGame(i)
    for (const [x, z] of spawns)
      for (const [dx, dz] of [
        [50, 0],
        [-50, 0],
        [0, 50],
        [0, -50],
      ]) {
        const p = { x, z }
        move(p, dx, dz)
        assert.ok(free(p.x, p.z) && Math.abs(p.x) < 22 && Math.abs(p.z) < 17, maps[i].name)
      }
  }
})

test('extra input messages cannot create travel time or spend an idle interval on a teleport', () => {
  const g = newGame(26)
  const p = add(g, 'g', 'Guest')
  Object.assign(p, { x: 0, z: 10 })
  const send = (step, seconds) => accept(p, { ...p, z: p.z - step, travel: 100 }, seconds)
  send(0, 10)
  send(2.4, 0)
  assert.equal(p.z, 10)
  send(0, 10)
  for (let i = 0; i < 30; i++) send(0.25, 0)
  assert.ok(10 - p.z <= 3.7)
  assert.ok(p.correction > 1)
  const before = p.z
  send(0.25, 1 / 30)
  assert.equal(p.z, before - 0.25)
})

test('spawn facing opens nearby lanes while keeping the objective within 40 degrees', () => {
  // Sweep for half a second of sprint plus a little extra space. Compare
  // against the old heading at both 60 Hz and the guest frame time cap.
  function clear(x, z, yaw, dt) {
    const p = { x, z }
    for (let travel = 0; travel < 4.8;) {
      const step = Math.min(8.5 * dt, 4.8 - travel)
      move(p, Math.sin(yaw) * step, -Math.cos(yaw) * step)
      if (Math.hypot(p.x - x, p.z - z) < travel + step - 1e-5) return travel
      travel += step
    }
    return 4.8
  }
  for (const dt of [1 / 60, 0.09]) {
    let full = 0,
      total = 0
    for (const [map, arena] of maps.entries()) {
      const g = newGame(map, 4)
      for (const [x, z] of spawns)
        for (const goal of [null, ...g.relay.zones]) {
          const old = Math.atan2((goal?.x ?? 0) - x, z - (goal?.z ?? 0))
          const yaw = spawnYaw({ x, z }, goal)
          const distance = clear(x, z, yaw, dt)
          const label = [arena.name, x, z, dt, goal?.x, goal?.z].join(' ')
          assert.ok(Math.abs(angle(yaw - old)) <= (Math.PI * 2) / 9 + 0.00001, label)
          assert.ok(distance >= clear(x, z, old, dt), label)
          if (map === 18 && !goal) assert.equal(distance, 4.8, label)
          if (distance === 4.8) full++
          total++
        }
    }
    assert.ok(full / total > 0.92)
  }
})
