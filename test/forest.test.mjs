import test from 'node:test'
import assert from 'node:assert/strict'
import { ground } from '../src/elevation.mjs'
import { EYE, newGame, move, wall, free } from '../src/sim.mjs'

test('a standing player can shoot over the conveyor and log parapet', () => {
  newGame(16)
  assert.ok(wall(1, 1, 2, 0, 0, -1) < 2)
  assert.ok(wall(1, EYE, 2, 0, 0, -1) > 5)
  newGame(17)
  assert.ok(wall(0, 1, 0, 1, 0, 0) < 2)
  assert.ok(wall(0, EYE, 0, 1, 0, 0) > 5)
})
test('fire tower, canopy bridge and cistern have open passages and solid ceilings', () => {
  for (const [i, x, z, h] of [
    [17, 0, 0, 4.05],
    [18, 0, 0, 3.15],
    [20, -3, 1, 3.55],
  ]) {
    newGame(i)
    const p = { x, z: z - 3 }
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
