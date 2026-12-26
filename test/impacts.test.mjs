import { slices } from '../src/slices.mjs'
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

test('a small fruit can split once, other fruit stay put and clear restores the basket', () => {
  const root = new T.Group(),
    scene = new T.Scene()
  const geo = new T.SphereGeometry(0.5, 8, 4)
  geo.userData.produce = true
  const fruit = new T.InstancedMesh(geo, new T.MeshStandardMaterial(), 2)
  for (let i = 0; i < 2; i++) {
    fruit.setMatrixAt(i, new T.Matrix4().makeScale(0.118, 0.12, 0.118).setPosition(i, 1.56, 0))
    fruit.setColorAt(i, new T.Color(i ? 0x60b040 : 0xcd3612))
  }
  root.add(fruit)
  const initial = fruit.instanceMatrix.array.slice()
  const effect = impacts(scene, true)
  effect.bind(root, 2)
  effect.hit(p, { ...hit, hit: 'someone' }, false)
  assert.deepEqual(fruit.instanceMatrix.array, initial)
  effect.hit(p, hit, true)
  const pieces = scene.getObjectByName('Fruit pieces')
  assert.equal(pieces.count, 4)
  assert.ok(Math.abs(pieces.instanceMatrix.array[13] - hit.y) < 0.001)
  effect.advance(0.08)
  assert.equal(pieces.count, 4)
  assert.ok(pieces.instanceMatrix.array[13] > 1.56)
  assert.equal(fruit.instanceMatrix.array[13], -4)
  assert.deepEqual(fruit.instanceMatrix.array.slice(16), initial.slice(16))
  effect.hit(p, hit, true)
  effect.advance(0.09)
  assert.equal(pieces.count, 4)
  effect.hit({ x: 1, z: 2 }, { ...hit, x: 1 }, false)
  effect.advance(0.1)
  assert.equal(pieces.count, 8)
  assert.ok(pieces.instanceMatrix.array.every(Number.isFinite))
  effect.advance(1.4)
  assert.equal(pieces.visible, false)
  effect.clear()
  assert.deepEqual(fruit.instanceMatrix.array, initial)
  effect.hit(p, hit, true)
  effect.advance(0.05)
  assert.equal(pieces.count, 4)
  effect.bind(null)
  assert.deepEqual(fruit.instanceMatrix.array, initial)
  assert.equal(pieces.visible, false)
})

test('fruit fragments reuse a fixed pool and bounce back above the ground', () => {
  for (const mobile of [true, false]) {
    const scene = new T.Scene(),
      fx = slices(scene, mobile)
    for (let i = 0; i < 20; i++) fx.burst(new T.Vector3(0, 0.1, 0), new T.Color(0xab1245), 0.08, () => 0.25)
    fx.advance(0.56)
    const mesh = scene.getObjectByName('Fruit pieces')
    assert.equal(mesh.count, mobile ? 16 : 32)
    const y = mesh.instanceMatrix.array[13]
    assert.ok(y >= 0.04)
    fx.advance(0.03)
    assert.ok(mesh.instanceMatrix.array[13] > y)
    fx.advance(0.86)
    assert.equal(mesh.visible, false)
  }
})

test('cement punches out a small mark and three expanding dust clouds without sparks', () => {
  const root = slab(false),
    scene = new T.Scene()
  root.children[0].geometry.userData.cement = true
  const effect = impacts(scene, true)
  effect.bind(root, 4)
  effect.hit(p, hit, true)
  const batch = scene.getObjectByName('Surface impacts')
  const state = batch.geometry.attributes.state
  const active = []
  for (let i = 0; i < state.count; i++) if (state.getY(i) > 0) active.push(state.getZ(i))
  assert.deepEqual(active, [0, 1, 1, 1, 2, 2, 2, 2, 2])
  assert.ok(state.getW(40) < state.getW(41) && state.getW(41) < state.getW(42))
})

test('fabric throws fibers once per target per volley, only a broken plate sparks', () => {
  const scene = new T.Scene()
  const fx = impacts(scene, true)
  const batch = scene.children[0]
  const { state } = batch.geometry.attributes
  const victim = { x: 1, z: 0 }
  const e = { ...hit, volley: 2, extra: true, hit: 'b' }
  const kinds = () => Array.from({ length: state.count }, (_, i) => state.getZ(i)).filter(Boolean)
  assert.equal(fx.fabric(p, e, victim), true)
  assert.equal(fx.fabric(p, { ...e, n: 4 }, victim), false)
  assert.deepEqual(kinds(), [1, 2, 2, 2, 2, 2, 2])
  assert.equal(fx.fabric(p, { ...e, hit: 'c', armor: true }, victim), true)
  assert.equal(kinds().filter((k) => k === 3).length, 3)
  assert.ok(batch.instanceMatrix.array.every(Number.isFinite))
  const first = new T.Matrix4()
  batch.getMatrixAt(40, first)
  assert.ok(Math.abs(first.elements[12] - victim.x) < 0.15)
  fx.advance(0.34)
  assert.equal(batch.visible, false)
  fx.clear()
  assert.equal(fx.fabric(p, e, victim), true)
})

test('a hit inside Dust Bowl sends up drops, ripples the pool and leaves no persistent mark', async () => {
  const { court } = await import('../src/courts.mjs')
  const { pack } = await import('../src/view.mjs')
  const { layout } = await import('../src/maps.mjs')
  const arena = new T.Group()
  arena.userData.surfaces = []
  const shell = pack(arena)
  court(arena, 10, layout(10), pack, shell, shell)
  shell.end()
  const sheet = arena.children.find((child) => child.geometry.userData.pool)
  const s = { ...T.ShaderLib.standard, uniforms: {} }
  sheet.material.onBeforeCompile(s)
  const scene = new T.Scene()
  const v = impacts(scene, true)
  v.bind(arena, 1)
  const origin = { x: 0.57, z: 2.34 }
  const shot = { x: 0.57, y: 1.18, z: 3.93, n: 25 }
  assert.ok(surfaceIndex(arena)(origin, shot)?.water)
  arena.userData.sceneryTime.value = -80
  v.hit(origin, shot, true)
  const pulse = s.uniforms.waterHit.value
  assert.ok(Math.abs(pulse.x - 0.57) < 0.001)
  assert.equal(pulse.z, -80)
  const batch = scene.getObjectByName('Surface impacts')
  const state = batch.geometry.attributes.state
  const active = Array.from({ length: state.count }, (_, i) => i).filter((i) => state.getY(i) > 0)
  assert.equal(active.length, 15)
  assert.ok(active.every((i) => state.getZ(i) === 2))
  v.advance(1)
  assert.equal(batch.visible, false)
  v.clear()
  assert.ok(pulse.z < -1000)
})
