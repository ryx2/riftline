import { sight, eyeDistance, opticLight } from '../src/optics.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { casings, poseWeapon, shoulder, progress, viewmodelFov } from '../src/handling.mjs'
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
    sample(0)
    const start = model.support.matrixWorld.clone()
    sample(0.45)
    if (gun.type === 'Shotgun') assert.ok(model.magazine.visible)
    else assert.ok(model.magazine.position.y < -0.6)
    sample(0.7)
    if (gun.type !== 'Shotgun') assert.equal(model.magazine.position.length(), 0)
    sample(0.815)
    assert.ok(model.action.position.z > 0.05)
    sample(1)
    assert.deepEqual(model.support.matrixWorld.elements, start.elements)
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

test('gloves flex independently, share valid morph geometry and reset after a cancelled reload', () => {
  const checked = new Set()
  for (const index of guns.keys()) {
    const model = weapon(new T.Group(), index, pack, () => new T.Texture(), false, new T.Group())
    const sample = (t, kick = 0) => {
      model.g.position.setScalar(0)
      model.g.rotation.set(0, 0, 0)
      poseWeapon(model, t, kick, 1)
      model.g.updateMatrixWorld()
    }
    const support = model.g.getObjectByName('Support glove')
    const trigger = model.g.getObjectByName('Trigger glove')
    for (const { geometry } of [support, trigger]) {
      if (checked.has(geometry)) continue
      for (const key of ['position', 'normal']) {
        const morph = geometry.morphAttributes[key][0]
        assert.equal(morph.count, geometry.getAttribute(key).count)
        assert.ok(morph.array.every(Number.isFinite))
        assert.ok(morph.array.some((n, i) => n !== geometry.getAttribute(key).array[i]))
      }
      checked.add(geometry)
    }
    sample(0)
    const idle = support.matrixWorld.clone()
    sample(0.13)
    assert.equal(support.morphTargetInfluences[0], 1)
    assert.equal(trigger.morphTargetInfluences[0], 0)
    sample(0.37)
    assert.equal(support.morphTargetInfluences[0], 0)
    sample(0, 1)
    assert.equal(trigger.morphTargetInfluences[0], 1)
    assert.deepEqual(support.matrixWorld.elements, idle.elements)
    sample(0)
    assert.equal(trigger.morphTargetInfluences[0], 0)
  }
  assert.equal(checked.size, 2)
})

test('aiming enlarges the sight continuously and keeps the scope opening in frame', () => {
  for (const gun of guns) {
    for (const aspect of [390 / 844, 844 / 390, 16 / 9]) {
      const start = viewmodelFov(gun, 0, aspect)
      const mid = viewmodelFov(gun, 0.5, aspect)
      const end = viewmodelFov(gun, 1, aspect)
      assert.equal(start, 60)
      assert.ok(end > 0 && end <= mid && mid <= start)
      if (['DMR', 'Sniper'].includes(gun.type)) {
        const { optic, dotPosition, scopeRatio } = sight(new T.Group(), gun.type, false)
        const pane = optic.getObjectByName('Lens').geometry
        pane.computeBoundingSphere()
        const ratio = pane.boundingSphere.radius / (eyeDistance - dotPosition.z)
        assert.ok(Math.abs(scopeRatio - ratio) < 1e-6)
        const diameter = ratio / (Math.tan((end * Math.PI) / 360) * Math.min(1, aspect))
        assert.ok(diameter > 0.6 && diameter < 0.9)
      }
    }
  }
})

test('five shared sight housings keep the center clear on every weapon', () => {
  const shared = new Set()
  for (const { type, name } of guns) {
    const { optic, dotPosition, scopeRatio } = sight(new T.Group(), type, false)
    const preview = sight(new T.Group(), type, true).optic
    const frame = optic.getObjectByName('Housing')
    assert.equal(frame.geometry, preview.getObjectByName('Housing').geometry)
    assert.equal(optic.children.length, scopeRatio ? 3 : 2)
    assert.equal(preview.children.length, 2)
    optic.updateMatrixWorld()
    const lens = optic.getObjectByName('Lens')
    assert.ok(lens.getWorldPosition(new T.Vector3()).distanceTo(dotPosition) < 1e-6)
    const origin = new T.Vector3(0, dotPosition.y, eyeDistance)
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const dir = new T.Vector3(0.018 * x, 0.018 * y, dotPosition.z - eyeDistance).normalize()
      const ray = new T.Raycaster(origin, dir)
      assert.ok(ray.intersectObject(lens, false).length, name)
      assert.equal(ray.intersectObject(frame, false).length, 0, name)
    }
    if (shared.has(frame.geometry)) continue
    shared.add(frame.geometry)
    assert.ok(frame.geometry.index.count / 3 < 12000, name)
    for (const a of Object.values(frame.geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
  }
  assert.equal(shared.size, 5)
})

test('the wrist rolls with the magazine, then resets even when the reload is interrupted', () => {
  for (const [index, gun] of guns.entries()) {
    if (gun.type === 'Shotgun') continue
    const model = weapon(new T.Group(), index, pack, () => new T.Texture(), false, new T.Group())
    const { g, magazine, support } = model
    let loaded
    magazine.userData.showRound = (value) => (loaded = value)
    const sample = (t, ammo = 0) => {
      g.position.setScalar(0)
      g.rotation.set(0, 0, 0)
      poseWeapon(model, t, 0, ammo)
      g.updateMatrixWorld()
      return magazine.matrix.clone().invert().multiply(support.matrix)
    }
    const idle = sample(0, 1)
    const draw = sample(0.32)
    assert.equal(loaded, false)
    assert.ok(magazine.rotation.z > 0.1)
    const insert = sample(0.55)
    assert.equal(loaded, true)
    assert.ok(magazine.rotation.z < -0.1)
    assert.ok(
      draw.elements.every((value, i) => Math.abs(insert.elements[i] - value) < 1e-6),
      gun.name,
    )
    sample(0.32, 1)
    assert.equal(loaded, true)
    assert.ok(idle.equals(sample(0, 1)))
    assert.ok(magazine.matrix.equals(new T.Matrix4()))
  }
})

test('spent brass resets its dimensions when a pool slot changes weapon family', () => {
  const root = new T.Group()
  const pool = casings(root)
  for (const [type, width, length] of [
    ['Shotgun', 0.0221, 0.06708],
    ['Pistol', 0.01, 0.02],
    ['Rifle', 0.0096, 0.04288],
    ['Sniper', 0.012, 0.05056],
  ]) {
    for (let j = 0; j < 6; j++) pool.eject(root, type)
    const { geometry, scale } = root.children[0]
    geometry.computeBoundingBox()
    const size = geometry.boundingBox.getSize(new T.Vector3()).multiply(scale)
    assert.ok(Math.abs(size.x - width) < 0.0001)
    assert.ok(Math.abs(size.y - length) < 0.0001)
    assert.equal(geometry.attributes.position.count, geometry.attributes.color.count)
  }
})

test('optic reflections follow the world sky while the turntable stays in studio light', () => {
  const scene = opticLight(),
    studio = opticLight()
  const lens = (type, light, preview = false) =>
    sight(new T.Group(), type, preview, light).optic.getObjectByName('Lens').material.uniforms
  const rifle = lens('Rifle', scene),
    scope = lens('Sniper', scene),
    menu = lens('Sniper', studio, true)
  const camera = new T.PerspectiveCamera(),
    sky = new T.Texture(),
    panel = new T.Texture()
  studio.update(camera, panel)
  camera.rotation.set(0.34, -0.9, 0.12, 'YXZ')
  camera.position.set(13, 1.5, -10)
  camera.updateMatrixWorld()
  const ray = new T.Vector3(0.8, 0.6, 0.2).normalize()
  for (const turn of [-1.89, 0.6]) {
    scene.update(camera, sky, turn, 1.25, 1)
    const expected = ray
      .clone()
      .applyQuaternion(camera.quaternion)
      .applyAxisAngle(new T.Vector3(0, 1, 0), -turn)
    assert.ok(ray.clone().applyMatrix3(scope.toSky.value).distanceTo(expected) < 1e-6)
    assert.equal(scope.backdrop.value, sky)
    assert.equal(scope.backdrop, rifle.backdrop)
    assert.equal(scope.exposure.value, 1.25)
    scene.update(camera, sky, turn, 1.25, 0)
    assert.ok(scope.exposure.value < 0.2)
    assert.equal(menu.backdrop.value, panel)
    assert.equal(menu.exposure.value, 1)
  }
})
