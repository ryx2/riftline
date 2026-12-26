import test from 'node:test'
import assert from 'node:assert/strict'
import { district, layoutVersions } from '../src/maps.mjs'
import { newGame, spawns, free, wall, EYE, move } from '../src/sim.mjs'

test('all five objectives on each rebuilt district are reachable from spawn', () => {
  for (const i of [11, 13, 14, 15]) {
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
