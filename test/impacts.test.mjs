import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { surfaceIndex, impacts } from '../src/impacts.mjs'

const p = { x: 0, z: 2 }
const hit = { x: 0, y: 1.56, z: 0, n: 3 }
function slab(metal = true) {
  const root = new T.Group()
  const box = new T.Mesh(
    new T.BoxGeometry(3, 3, 0.25),
    new T.MeshStandardMaterial({ metalness: metal ? 0.4 : 0 }),
  )
  box.position.y = 1.5
  root.add(box)
  return root
}

test('marks adhere to the outer opaque face of a rotated and scaled instance', () => {
  const root = slab()
  root.children[0].material.transparent = true
  const sheet = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshStandardMaterial({ metalness: 0.21 }), 2)
  const rotation = 0.43
  const matrix = new T.Matrix4().makeRotationY(rotation).scale(new T.Vector3(1.9, 3, 1))
  sheet.setMatrixAt(0, matrix.clone().setPosition(11, 1, 3))
  sheet.setMatrixAt(1, matrix.clone().setPosition(0, 1, -0.05))
  root.add(sheet)
  const probe = surfaceIndex(root)
  const { normal, point, metal } = probe(p, hit)
  assert.ok(normal.distanceTo(new T.Vector3(Math.sin(rotation), 0, Math.cos(rotation))) < 0.00001)
  assert.ok(point.distanceTo(new T.Vector3(0, 1.56, -0.05)) < 0.00001)
  assert.equal(metal, true)
  assert.equal(probe(p, { ...hit, z: 1.2 }), undefined)
  assert.equal(probe(p, { ...hit, x: 5 }), undefined)
  assert.equal(probe(p, { ...hit, x: 110 }), undefined)
})

test('mobile pools stay bounded under fire, ignore player hits and clear between matches', () => {
  const scene = new T.Scene()
  const effect = impacts(scene, true)
  effect.bind(slab(), 4)
  const batch = scene.getObjectByName('Surface impacts')
  const state = batch.geometry.attributes.state
  effect.hit(p, { ...hit, hit: 'other' }, true)
  assert.equal(batch.visible, false)
  for (let i = 1; i <= 128; i++) effect.hit(p, { ...hit, n: i }, true)
  const active = (kind) =>
    Array.from({ length: state.count }, (_, i) => i).filter(
      (i) => state.getY(i) > 0 && state.getZ(i) === kind,
    ).length
  assert.equal(active(0), 4)
  assert.equal(active(3), 20)
  for (let frame = 0; frame < 45; frame++) {
    effect.advance(0.05)
    effect.hit(p, hit, false)
  }
  assert.equal(scene.children.length, 1)
  assert.equal(active(0), 40)
  assert.ok(batch.instanceMatrix.array.every(Number.isFinite))
  assert.equal(batch.visible, true)
  effect.advance(23)
  assert.equal(batch.visible, false)
  effect.clear()
  assert.equal(active(0), 0)
  effect.bind(slab(false), 1)
  effect.hit(p, hit, true)
  assert.equal(active(3), 0)
  assert.equal(active(2), 5)
})

test('alpine ground kicks up snow and leaves a shallow divot', () => {
  const scene = new T.Scene()
  const floor = new T.Mesh(new T.PlaneGeometry(4, 4), new T.MeshBasicMaterial())
  floor.rotation.x = -Math.PI / 2
  const effect = impacts(scene, false)
  effect.bind(floor, 0)
  effect.hit(p, { ...hit, y: 0 }, true)
  const batch = scene.children[0]
  assert.equal(batch.visible, true)
  assert.equal(batch.geometry.attributes.state.getZ(0), -1)
  assert.ok(Math.abs(batch.instanceMatrix.array[13] - 0.003) < 1e-6)
})
