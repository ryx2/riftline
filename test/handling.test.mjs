import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { casings, poseWeapon, shoulder, progress } from '../src/handling.mjs'
import { guns, reloadTime } from '../src/sim.mjs'
import { weapon } from '../src/weapon.mjs'
import { pack } from '../src/view.mjs'

test('all weapons raise and lower continuously, with a centered sight at full aim', () => {
  for (const gun of guns) {
    const started = shoulder(0, gun, true, 1 / 30)
    assert.ok(started.arc > 0 && started.blend > started.focus)
    const reversed = shoulder(started.time, gun, false, 1 / 60)
    assert.ok(reversed.time > 0 && reversed.time < started.time)
    const complete = shoulder(reversed.time, gun, true, 0.4)
    assert.deepEqual(complete, { time: 1, blend: 1, focus: 1, arc: 0, settle: 0 })
    assert.equal(shoulder(complete.time, gun, false, 0.4).time, 0)
  }
})

test('reload poses follow the current weapon, speed modifiers, and round state', () => {
  for (const [index, gun] of guns.entries()) {
    const model = weapon(new T.Group(), index, pack, () => new T.Texture(), false, new T.Group())
    const sample = (fraction) => {
      const player = { hp: 100, gun: index, perk: 0 }
      const game = { mode: 3 }
      player.reloading = (1 - fraction) * reloadTime(game, player)
      model.g.position.setScalar(0)
      model.g.rotation.set(0, 0, 0)
      poseWeapon(model, progress(game, player), 0, gun.clip - 1)
      model.g.updateMatrixWorld()
      model.g.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
    sample(0.45)
    if (gun.type === 'Shotgun') assert.ok(model.magazine.visible)
    else assert.ok(model.magazine.position.y < -0.6)
    sample(0.7)
    if (gun.type !== 'Shotgun') assert.equal(model.magazine.position.length(), 0)
    sample(0.815)
    assert.ok(model.action.position.z > 0.05)
    sample(1)
    assert.equal(model.support.position.length(), 0)
    assert.equal(model.g.position.length(), 0)
    assert.equal(model.action.position.z, 0)
    assert.equal(model.magazine.visible, gun.type !== 'Shotgun')
  }
})

test('spent cases are pooled and cleared at death', () => {
  const root = new T.Group(),
    pool = casings(root)
  for (let i = 0; i < 30; i++) {
    pool.eject(root, 'SMG')
    pool.step(0.05, true)
  }
  assert.equal(root.children.length, 6)
  assert.ok(root.children.some((c) => c.visible))
  pool.step(0.01, false)
  assert.ok(root.children.every((c) => !c.visible))
})
