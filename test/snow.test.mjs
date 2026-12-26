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

test('animated shoes leave a sole at contact and extend two grooves through a slide', () => {
  const root = new Group(),
    rig = new Group()
  const legs = [-1, 1].map((side) => {
    const boot = new Group()
    boot.position.set(0.17 * side, 0.109, -0.1)
    boot.rotation.y = 0.44
    rig.add(boot)
    return { boot }
  })
  const actor = { rig, contact: { legs, planted: 1 } }
  const player = { id: 'runner', life: 1, hp: 100 }
  const game = { round: 1, time: 100, players: [player] }
  const step = footprints(root, true)
  const marks = root.getObjectByName('Tracks')
  const cloud = root.getObjectByName('Loose powder')
  function draw(z, plant = 0, slide = false, jump = false) {
    game.time -= 0.04
    step(game, true, 0.04)
    rig.position.z = z
    rig.updateMatrixWorld(true)
    step.track(actor, player, plant, slide, jump)
  }
  draw(1)
  draw(0.5, 8)
  assert.equal(marks.count, 1)
  const first = new Matrix4()
  marks.getMatrixAt(0, first)
  assert.ok(Math.abs(first.elements[12] - (0.17 - Math.sin(0.44) * 0.05)) < 0.001)
  assert.ok(Math.abs(first.elements[14] - (0.4 - Math.cos(0.44) * 0.05)) < 0.001)
  assert.ok(cloud.visible)
  draw(0.2, 0, true)
  draw(0, 0, true)
  assert.equal(marks.count, 3)
  const groove = new Matrix4()
  marks.getMatrixAt(1, groove)
  const length = Math.abs(groove.elements[10])
  for (let j = 1; j < 11; j++) draw(-0.15 * j, 0, true)
  assert.equal(marks.count, 3)
  marks.getMatrixAt(1, groove)
  assert.ok(Math.abs(groove.elements[10]) > length * 3)
  assert.ok(cloud.geometry.drawRange.count <= 180)
  for (const a of Object.values(cloud.geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
  draw(-10, 8, true, true)
  assert.equal(marks.count, 3)
  step(game, true, 0.65)
  assert.equal(cloud.visible, false)
  game.replay = true
  draw(-10, 8)
  assert.equal(marks.count, 0)
  step.dispose()
})
