import test from 'node:test'
import assert from 'node:assert/strict'
import { dragScale } from '../src/touch-aim.mjs'
import { blocks, newGame } from '../src/sim.mjs'

test('a small drag slows slightly on approach, never on release, departure or a flick', () => {
  newGame(26)
  const me = { id: 'me', x: 0, z: 12, yaw: 0, pitch: 0 }
  const foe = { id: 'enemy', hp: 100, x: 0.1, z: 4 }
  const targets = [me, foe]
  const scale = dragScale(me, targets, 0.001, 0)
  assert.ok(scale >= 0.85 && scale < 1)
  for (const [x, y] of [
    [0, 0],
    [-0.001, 0],
    [0, 0.001],
    [0.05, 0],
  ])
    assert.equal(dragScale(me, targets, x, y), 1)
  assert.equal(dragScale(me, targets.concat({ ...foe, id: 'second' }), 0.001, 0), scale)
  assert.equal(dragScale(me, [{ ...foe, x: 0.4 }], 0.001, 0), 1)
  assert.equal(dragScale({ ...me, reloading: 1 }, targets, 0.001, 0), 1)
  assert.equal(me.yaw, 0)
  assert.equal(me.pitch, 0)
})
test('no slowdown through cover or for teammates, protected, dead or disconnected targets', () => {
  newGame(26)
  const me = { id: 'me', team: 1, x: 0, z: 12, yaw: 0, pitch: 0 }
  const foe = { id: 'other', team: 0, hp: 100, x: 0.12, z: 4 }
  for (const change of [{ team: 1 }, { hp: 0 }, { away: true }, { shield: 1 }]) {
    assert.equal(dragScale(me, [{ ...foe, ...change }], 0.001, 0), 1)
  }
  const tower = blocks.find((o) => o.type === 'tower')
  assert.equal(dragScale({ ...me, x: tower.x, z: 4 }, [{ ...foe, x: tower.x + 0.12, z: -4 }], 0.001, 0), 1)
})
