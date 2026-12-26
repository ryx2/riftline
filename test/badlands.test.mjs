import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group } from 'three'
import { badlands } from '../src/badlands.mjs'
import { landscape, unload } from '../src/materials.mjs'
import { layout } from '../src/maps.mjs'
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
function cost(i, mobile) {
  const root = new Group()
  let triangles = 0
  const place = (name, ...args) => {
    assert.ok(args.every((x) => typeof x === 'boolean' || Number.isFinite(x)))
    triangles += modelTriangles(name)
  }
  place.finish = () => {}
  badlands(root, i, layout(i), landscape(root, 1, mobile), pack, mobile, place)
  for (const obj of root.children) {
    const geometry = obj.geometry
    for (const attribute of Object.values(geometry.attributes))
      assert.ok(attribute.array.every(Number.isFinite))
    if (obj.isInstancedMesh) assert.ok(obj.instanceMatrix.array.every(Number.isFinite))
    triangles += (geometry.index.count / 3) * (obj.count ?? 1)
  }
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
