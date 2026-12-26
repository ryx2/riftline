import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { clip, stopAtCover, trails } from '../src/trails.mjs'
import { newGame } from '../src/sim.mjs'

const p = { id: 'blue', life: 2 },
  target = { x: 4, y: 0, z: -5 }
const camera = new T.PerspectiveCamera(72, 2, 0.05, 200)
const muzzle = () => new T.Vector3(-3, 0, -5)
function setup() {
  const scene = new T.Scene()
  const fx = trails(scene)
  const mesh = scene.getObjectByName('Crossfire')
  return { fx, mesh, step: () => fx.step(camera, 0.012, 390) }
}
test('a volley launches one moving streak that stays on course after the gun turns', () => {
  const { fx, mesh, step } = setup()
  const gun = muzzle()
  fx.queue(p, target)
  fx.queue(p, { ...target, extra: true })
  fx.launch(p, gun)
  step()
  assert.equal(mesh.geometry.drawRange.count, 6)
  const pos = mesh.geometry.attributes.position
  assert.equal(pos.getX(0), gun.x)
  const first = pos.getX(1)
  assert.ok(first > gun.x && first < target.x)
  gun.set(1, 3, -4)
  fx.launch(p, gun)
  step()
  assert.ok(pos.getX(0) > -3 && pos.getX(1) > first)
  assert.equal(pos.getZ(0), -5)
  step()
  assert.equal(pos.getX(1), target.x)
  step()
  assert.equal(mesh.visible, false)
})
test('unmatched lives drop, bursts share a bounded draw and resets empty the queue', () => {
  const { fx, mesh, step } = setup()
  fx.queue(p, target)
  fx.launch({ ...p, life: 3 }, muzzle())
  step()
  fx.launch(p, muzzle())
  step()
  assert.equal(mesh.visible, false)
  for (let i = 0; i < 200; i++) fx.queue(p, target)
  fx.launch(p, muzzle())
  step()
  assert.equal(mesh.geometry.drawRange.count, 18 * 6)
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  fx.queue(p, target)
  fx.clear()
  fx.launch(p, muzzle())
  step()
  assert.equal(mesh.visible, false)
})
test('a trail passing the camera clips at either end and disappears behind the viewer', () => {
  const behind = new T.Vector3(3, 0, 2)
  assert.equal(clip(behind, behind), false)
  for (const reverse of [true, false]) {
    const end = behind.clone()
    assert.equal(reverse ? clip(muzzle(), end) : clip(end, muzzle()), true)
    assert.ok(Math.abs(end.z + 0.52) < 1e-6)
    assert.ok(end.x > -3 && end.x < 3)
  }
})
test('a low muzzle stops short of cover, a standing one clears it', () => {
  newGame(26)
  const player = { x: -18.3, z: 8.6 }
  const low = stopAtCover({ ...player, duck: 1 }, new T.Vector3(player.x, 1.02, 7.5))
  assert.ok(Math.abs(low.z - 8.27) < 1e-6)
  assert.equal(stopAtCover(player, new T.Vector3(player.x, 1.55, 7.5)).z, 7.5)
})
