import test from 'node:test'
import assert from 'node:assert/strict'
import { ground } from '../src/elevation.mjs'
import { EYE, free, move, newGame, wall } from '../src/sim.mjs'

test('Icebreaker and Whiteout connect their two wings above a playable lane', () => {
  for (const [index, z, roof] of [
    [1, 0, 3.68],
    [5, -2.5, 3.38],
  ]) {
    newGame(index)
    assert.equal(wall(0, EYE, z, 0, 1, 0), roof - EYE)
    for (const side of [-1, 1]) assert.ok(wall(0, EYE, z, side, 0, 0) < 5)
    const p = { x: 0, z: z - 3 }
    move(p, 0, 6)
    assert.equal(p.z, z + 3)
  }
})

test('North Pass has a straight tunnel and a crouch-height firing bay', () => {
  newGame(2)
  const p = { x: 0, z: -10 }
  move(p, 0, 20)
  assert.equal(p.z, 10)
  assert.ok(wall(0, EYE, 5, 1, 0, 0) > 6)
  assert.ok(wall(0, 1, 5, 1, 0, 0) < 4)
  assert.ok(wall(0, EYE, 5, -1, 0, 0) < 4)
})

test('both Switchback gates leave headroom at the crest', () => {
  newGame(3)
  const p = { x: -14.5, z: 6 }
  move(p, 14.5, 0)
  assert.equal(ground(p.x, p.z), 2.85)
  for (const x of [-5.35, 5.35]) assert.ok(wall(x, ground(x, 6) + EYE, 6, 0, 1, 0) > 1)
  move(p, 14.5, 0)
  assert.equal(p.x, 14.5)
  assert.equal(ground(p.x, p.z), 0)
})

test('a standing shot clears the blade and stops at the groomer', () => {
  newGame(4)
  assert.ok(wall(0, EYE, 6, 0, 0, -1) > 4.2)
  assert.ok(wall(0, 1, 6, 0, 0, -1) < 3)
  assert.ok(!free(0, -1))
})
