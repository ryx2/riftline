import test from 'node:test'
import assert from 'node:assert/strict'
import { maps, REDOUBT } from '../src/maps.mjs'
import { newGame, move, wall, add, accept, free, blocks, spawns, EYE, R } from '../src/sim.mjs'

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
