import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { harbor } from '../src/harbor.mjs'
import { pack } from '../src/view.mjs'
import { layout, maps } from '../src/maps.mjs'

function yard(index, mobile) {
  const root = new Group()
  const batches = { wall: pack(root), steel: pack(root), wood: pack(root) }
  const far = pack(root, false)
  harbor(root, index, layout(index), batches, far, mobile)
  for (const batch of [...Object.values(batches), far]) batch.end()
  let triangles = 0
  for (const mesh of root.children) {
    const g = mesh.geometry
    triangles += (g.index.count / 3) * (mesh.count ?? 1)
    if (mesh.isInstancedMesh) {
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
      mesh.dispose()
    } else {
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite))
      assert.ok(g.attributes.uv.array.every((n) => n >= 0 && n <= 1))
      g.dispose()
      mesh.material.map.dispose()
      mesh.material.dispose()
    }
  }
  return { calls: root.children.length, triangles }
}

test('all harbor layouts batch static scenery and simplify cargo on phones', () => {
  for (const [index, map] of maps.entries()) {
    if (map.region !== 4) continue
    const desktop = yard(index, false)
    const mobile = yard(index, true)
    assert.ok(mobile.triangles < desktop.triangles)
    assert.ok(mobile.triangles < 65000, map.name + ' geometry ' + mobile.triangles)
    assert.ok(mobile.calls <= 10, map.name + ' batches ' + mobile.calls)
  }
})
