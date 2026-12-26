import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Matrix4 } from 'three'
import { footprints } from '../src/snow.mjs'
import { cableHeight, gondola } from '../src/gondola.mjs'
import { pack } from '../src/view.mjs'

test('Boot prints alternate feet without drawing across respawns or teleports', () => {
  const root = new Group()
  const step = footprints(root, true)
  const marks = root.getObjectByName('Tracks')
  const player = { id: 'local', x: 0, z: 0, yaw: 0, hp: 100, life: 1 }
  const game = { players: [player], round: 1, time: 250 }
  function move(z) {
    player.z = z
    step(game)
    return marks.count
  }
  assert.equal(move(0), 0)
  assert.equal(move(0.1), 0)
  assert.equal(move(1), 1)
  assert.equal(move(2), 2)
  const m = new Matrix4()
  marks.getMatrixAt(0, m)
  assert.ok(m.elements[12] > 0)
  marks.getMatrixAt(1, m)
  assert.ok(m.elements[12] < 0)
  assert.equal(move(-12), 2)
  player.life++
  assert.equal(move(-11), 2)
  player.hp = 0
  assert.equal(move(-10), 2)
  player.hp = 100
  assert.equal(move(-9), 2)
  for (let i = 0; i < 250; i++) move(i % 2 ? -9 : -8)
  assert.equal(marks.count, 144)
  game.round++
  assert.equal(move(-8), 0)
  assert.equal(move(-7), 1)
  game.time = 300
  assert.equal(move(-6), 0)
  step.dispose()
})

test('The lift follows both cable runs in opposite directions at match time', () => {
  const root = new Group()
  const steel = pack(root, true)
  gondola(root, pack, steel, 0xff9922, 0)
  steel.end()
  const cars = root.children.filter((o) => o.name === 'Cable car')
  assert.equal(cars.length, 6)
  for (const time of [-600, -240, -1, 0]) {
    root.userData.lift(time)
    const before = cars.map((c) => c.position.x)
    root.userData.lift(time + 0.01)
    for (const [
      i,
      {
        position: { x, y, z },
      },
    ] of cars.entries()) {
      assert.ok(x >= -66 && x < 66)
      assert.equal(y, cableHeight(x))
      const dx = x - before[i]
      assert.ok(Math.abs(dx) > 131 || Math.sign(dx) === Math.sign(z))
    }
  }
})
