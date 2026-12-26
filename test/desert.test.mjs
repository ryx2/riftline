import test from 'node:test'
import assert from 'node:assert/strict'
import { ground } from '../src/elevation.mjs'
import { EYE, newGame, move, wall, free } from '../src/sim.mjs'

test('the stokehole has a clear opening between round furnaces', () => {
  newGame(7)
  assert.equal(wall(0, EYE, 0, 0, 1, 0), 3.7 - EYE)
  for (const s of [-1, 1]) {
    assert.ok(Math.abs(wall(0, EYE, 0, s, 0, 0) - 2.7) < 0.001)
    assert.ok(!free(5 * s, 0))
  }
})
test('Scorpion arcades and Sun Dial porticos allow end to end movement', () => {
  for (const s of [-1, 1]) {
    newGame(8)
    const p = { x: 5.4 * s - 5, z: -4.7 * s }
    move(p, 10, 0)
    assert.equal(p.x, 5.4 * s + 5)
    newGame(9)
    const q = { x: -6, z: 7.3 * s }
    move(q, 12, 0)
    assert.equal(q.x, 6)
    assert.ok(!free(0, q.z + 1.26))
  }
})
test('Dust Bowl grandstand overlooks low ground and fountain cover', () => {
  newGame(10)
  const p = { x: -14, z: -7 }
  move(p, 14, 0)
  assert.equal(ground(p.x, p.z), 2.7)
  move(p, 14, 0)
  assert.equal(p.x, 14)
  assert.ok(wall(0, EYE, 0, 0, 0, 1) > 9)
  assert.ok(wall(0, 1, 0, 0, 0, 1) < 3)
})
