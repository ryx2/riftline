import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { poseOperator } from '../src/operator.mjs'
import { guns, reloadTime } from '../src/sim.mjs'

// Node lacks browser image decoding. Keep the embedded mesh and skeleton intact,
// stripping texture references in memory only. Playwright checks the WebGL path.
async function sourceRig() {
  const file = readFileSync('src/assets/operator.glb')
  const size = file.readUInt32LE(12)
  const doc = JSON.parse(file.toString('utf8', 20, 20 + size))
  doc.materials = [{}]
  delete doc.images
  delete doc.textures
  file.write(JSON.stringify(doc).padEnd(size, ' '), 20)
  const model = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
    '',
  )
  return model.scene
}

test('the operator rig follows movement, pitch, weapon changes, reload, hit and respawn', async () => {
  const rig = await sourceRig()
  const root = new Group()
  const actor = poseOperator(root, rig, 0, false)
  const guest = poseOperator(new Group(), rig, 1, true)
  assert.equal(actor.skin.geometry, guest.skin.geometry)
  assert.notEqual(actor.skin.skeleton, guest.skin.skeleton)
  assert.equal(actor.skin.skeleton.bones.length, 15)
  assert.equal(actor.skin.castShadow, true)
  assert.equal(guest.skin.castShadow, false)
  const game = { mode: 0 }
  const p = { gun: 0, shots: 0, perk: 1, pitch: 0, hp: 100, reloading: 0 }
  const step = (x, z, reset = false) => {
    actor.update(game, p, 1 / 60, x, z, reset)
    root.updateMatrixWorld()
    for (const bone of actor.skin.skeleton.bones) {
      assert.ok(bone.matrixWorld.elements.every(Number.isFinite), bone.name)
      assert.ok(Math.abs(bone.quaternion.length() - 1) < 0.001)
    }
  }
  step(0, 0, true)
  const head = actor.rig.getObjectByName('head')
  const resting = new Vector3()
  head.getWorldPosition(resting)
  assert.ok(resting.y > 1.42 && resting.y < 1.6)
  const left = actor.rig.getObjectByName('bootL')
  const right = actor.rig.getObjectByName('bootR')
  const foot = new Vector3()
  let maxLift = 0
  const models = new Set()
  guns.forEach((gun, i) => {
    p.gun = i
    p.pitch = Math.sin(i * 2) * 1.34
    p.shots++
    const duration = reloadTime(game, p)
    for (let j = 0; j < 19; j++) {
      p.reloading = duration * (1 - j / 18)
      step(0.028, -0.091)
      const y = left.getWorldPosition(foot).y
      const other = right.getWorldPosition(foot).y
      maxLift = Math.max(maxLift, Math.abs(y - other))
      assert.ok(Math.min(y, other) > 0.06)
    }
    models.add(actor.weapon.geometry)
  })
  assert.ok(maxLift > 0.16)
  assert.equal(models.size, new Set(guns.map((g) => g.type)).size)
  p.hp = 0
  for (let i = 0; i < 39; i++) step(0, 0)
  assert.equal(actor.fallen, true)
  assert.ok(head.getWorldPosition(foot).y < 1)
  p.hp = 100
  step(0, 0, true)
  assert.equal(actor.fallen, false)
  assert.ok(head.getWorldPosition(foot).distanceTo(resting) < 0.02)
})
