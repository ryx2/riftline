import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { guns } from '../src/catalog.mjs'
import { recoil, applyRecoil } from '../src/recoil.mjs'
import { weapon } from '../src/weapon.mjs'
import { pack } from '../src/view.mjs'
import { poseWeapon, casings } from '../src/handling.mjs'
import { plume } from '../src/plume.mjs'

test('sight stays on axis when the gun recoils, including full auto and pistol slides', () => {
  for (const [index, gun] of guns.entries()) {
    const model = weapon(new T.Group(), index, pack, () => new T.Texture(), false, new T.Group())
    const spring = recoil()
    const w = model.g
    const dot = model.dotPosition
    assert.equal(dot.y, 0.165 * model.optic.scale.y + model.optic.position.y)
    const idle = model.support.getObjectByName('Support glove')
    const wrist = model.support.children[0]
    w.rotation.set(0, 0, 0)
    poseWeapon(model, 0, 0, gun.clip)
    const contact = idle.position.clone(),
      start = wrist.quaternion.clone()
    let peak = 0
    for (let i = 0; i < 5; i++) {
      spring.fire(gun, i)
      for (let t = 0; t < gun.rate; t += 1 / 120) {
        const state = spring.step(gun, 1 / 120)
        w.position.set(0, -dot.y, -0.205)
        w.rotation.set(0, 0, 0)
        applyRecoil(model, state, 1)
        poseWeapon(model, 0, state.trigger, gun.clip - 1, state)
        const target = dot.clone().applyQuaternion(w.quaternion).add(w.position)
        assert.ok(Math.abs(target.x) < 1e-8 && Math.abs(target.y) < 1e-8 && target.z < -0.2, gun.name)
        assert.ok(idle.position.equals(contact))
        peak = Math.max(peak, wrist.quaternion.angleTo(start))
        assert.ok(state.trigger >= 0 && state.trigger <= 1 && state.action >= 0 && state.action <= 1)
        assert.ok(Math.abs(state.back) < 0.11 && Math.abs(state.pitch) < 0.27)
      }
    }
    assert.ok(peak > 0.03, gun.name)
    spring.clear()
    assert.deepEqual(spring.step(gun, 0), recoil().step(gun, 0))
  }
})

test('recoil changes with class, settles fully and is independent of render rate', () => {
  const peaks = new Map()
  for (const gun of guns) {
    const sample = (dt, n) => {
      const spring = recoil()
      spring.fire(gun, 4)
      const initial = spring.step(gun, 0)
      assert.equal(initial.light, 1)
      for (let i = 0; i < n; i++) spring.step(gun, dt)
      const result = { ...initial }
      assert.deepEqual(spring.step(gun, 0.7), recoil().step(gun, 0))
      return result
    }
    const slow = sample(1 / 30, 1),
      fast = sample(1 / 120, 4)
    for (const key of Object.keys(slow)) assert.ok(Math.abs(slow[key] - fast[key]) < 1e-10, gun.name)
    if (!peaks.has(gun.type)) peaks.set(gun.type, slow.pitch)
  }
  assert.equal(new Set(peaks.values()).size, 7)
  assert.ok(peaks.get('Shotgun') > peaks.get('SMG'))
})

test('gas has a fixed capacity and fades under magnification and after respawn', () => {
  for (const mobile of [true, false]) {
    const group = new T.Group()
    const gas = plume(group, mobile)
    const mesh = group.getObjectByName('Muzzle gas')
    for (let i = 0; i < 20; i++) gas.emit(new T.Vector3(0, 0, -1), i, 0.47)
    gas.step(0, 0.01, -0.01, 0, false)
    assert.equal(mesh.count, mobile ? 6 : 10)
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    const weights = mesh.geometry.attributes.phase
    const hip = weights.getZ(0)
    gas.step(0.05, 0, 0, 1, false)
    assert.ok(weights.getZ(0) < hip * 0.1)
    gas.step(0.05, 0, 0, 0, true)
    assert.equal(mesh.visible, false)
    gas.emit(new T.Vector3(0, 0, -1), 1, 0.53)
    gas.step(0.5, 0, 0, 0, false)
    gas.step(0.01, 0, 0, 0, false)
    assert.equal(mesh.count, 0)
  }
})

test('casings wait for the action and swap shotgun hulls for brass on reuse', () => {
  const root = new T.Group(),
    pool = casings(root)
  pool.eject(root, 'Shotgun')
  pool.step(0.05, true)
  const first = root.children[0]
  assert.equal(first.visible, false)
  pool.step(0.02, true)
  assert.equal(first.visible, true)
  const hull = first.geometry
  const plastic = first.material
  assert.ok(hull.hasAttribute('color'))
  for (let i = 0; i < 6; i++) pool.eject(root, 'Rifle')
  assert.notEqual(first.geometry, hull)
  assert.ok(first.material.metalness > plastic.metalness)
  assert.ok(first.geometry.hasAttribute('color'))
  pool.step(0.01, false)
  pool.step(0.1, true)
  assert.ok(root.children.every((o) => !o.visible))
})
