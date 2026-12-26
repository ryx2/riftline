import { metro } from '../src/metro.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Texture } from 'three'
import { alpine } from '../src/alpine.mjs'
import { woodlands } from '../src/woodlands.mjs'
import { badlands } from '../src/badlands.mjs'
import { landscape, unload } from '../src/materials.mjs'
import { layout, maps } from '../src/maps.mjs'
import { pack } from '../src/view.mjs'

// Read the model headers so the cost includes repeated rocks, plants and props
// without needing WebGL or fetching any textures during the test.
const counts = new Map()
function modelTriangles(name) {
  if (!counts.has(name)) {
    const glb = readFileSync(new URL('../src/assets/' + name + '.glb', import.meta.url))
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)))
    const primitives = json.meshes.flatMap((mesh) => mesh.primitives)
    counts.set(
      name,
      primitives.reduce((sum, p) => sum + json.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0),
    )
  }
  return counts.get(name)
}
function cost(i, mobile, build = badlands) {
  const root = new Group()
  let triangles = 0
  const place = (name, ...args) => {
    assert.ok(args.every((x) => typeof x === 'boolean' || Number.isFinite(x)))
    triangles += modelTriangles(name)
  }
  place.finish = () => {}
  build(root, i, layout(i), landscape(root, maps[i].region, mobile), pack, mobile, place, () => new Texture())
  root.traverse((obj) => {
    if (!obj.geometry || obj.isPoints) return
    const geometry = obj.geometry
    for (const attribute of Object.values(geometry.attributes))
      assert.ok(attribute.array.every(Number.isFinite))
    if (obj.isInstancedMesh) assert.ok(obj.instanceMatrix.array.every(Number.isFinite))
    triangles += ((geometry.index?.count ?? geometry.attributes.position.count) / 3) * (obj.count ?? 1)
  })
  unload(root)
  return triangles
}
test('Badlands phone scenery uses fewer triangles than desktop on all five maps', () => {
  for (let i = 6; i <= 10; i++) {
    const phone = cost(i, true)
    const desktop = cost(i, false)
    assert.ok(phone < desktop)
    assert.ok(phone < 150000, 'arena ' + i + ' has ' + phone + ' triangles')
  }
})

test('Woodland arenas keep the canopy and ground cover within the phone geometry budget', () => {
  for (let i = 16; i <= 20; i++) {
    const phone = cost(i, true, woodlands)
    const desktop = cost(i, false, woodlands)
    assert.ok(phone < desktop)
    assert.ok(phone < 150000, 'arena ' + i + ' has ' + phone + ' triangles')
  }
})

test('Alpine maps keep drifts and forest scenery lighter on phones', () => {
  for (let i = 0; i <= 5; i++) {
    const phone = cost(i, true, alpine)
    const desktop = cost(i, false, alpine)
    assert.ok(phone < 150000, 'arena ' + i + ' has ' + phone + ' triangles')
    assert.ok(phone < desktop)
  }
})

// Metro paints several canvas textures. Skip the painting but preserve
// geometry, material setup, reflection scene creation and cleanup.
function cityCost(i, mobile) {
  const root = new Group()
  const texture = () =>
    new Texture({
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
      }),
    })
  metro(root, i, layout(i), landscape(root, 2, mobile), pack, texture, mobile)
  let triangles = 0,
    batches = 0,
    produce = 0
  root.traverse((mesh) => {
    if (!mesh.geometry) return
    const g = mesh.geometry
    triangles += ((g.index?.count ?? g.attributes.position.count) / 3) * (mesh.count ?? 1)
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
    if (mesh.isInstancedMesh) {
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
      if (g.type === 'SphereGeometry') produce += mesh.count
    }
    batches++
  })
  unload(root)
  return { triangles, batches, produce }
}
test('all five city layouts batch the fruit and simplify the piles on phones', () => {
  for (let i = 11; i <= 15; i++) {
    const phone = cityCost(i, true),
      desktop = cityCost(i, false)
    assert.ok(phone.produce >= 100 && phone.produce < desktop.produce)
    assert.ok(phone.triangles < desktop.triangles)
    assert.ok(phone.triangles < 150000, maps[i].name + ' geometry ' + phone.triangles)
    assert.ok(phone.batches <= 16)
  }
})
