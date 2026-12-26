import { newGame, free, EYE, move, wall } from '../src/sim.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Box3, Vector3, Matrix4 } from 'three'
import { dockLoads } from '../src/freight.mjs'
import { harbor } from '../src/harbor.mjs'
import { pack } from '../src/view.mjs'
import { layout, maps, district } from '../src/maps.mjs'

const bytes = readFileSync('src/assets/barrel_03.glb')
const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
const parts = model.meshes.flatMap((mesh) => mesh.primitives)
function yard(index, mobile) {
  const root = new Group()
  const batches = { wall: pack(root), steel: pack(root), wood: pack(root) }
  const far = pack(root, false)
  let drums = 0
  const place = (name, ...values) => {
    assert.equal(name, 'barrel_03')
    assert.ok(values.slice(0, 7).every(Number.isFinite))
    drums++
  }
  place.finish = () => {}
  harbor(root, index, layout(index), batches, far, mobile, place)
  for (const batch of [...Object.values(batches), far]) batch.end()
  let triangles = drums * parts.reduce((n, p) => n + model.accessors[p.indices].count / 3, 0)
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
  root.userData.disposeBags?.()
  return { calls: root.children.length + (drums ? parts.length : 0), triangles }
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

test('stacked bags follow the same pallet and cover height on both render paths', () => {
  for (const mobile of [true, false]) {
    const root = new Group()
    const loads = layout(21).filter((o) => o.type === 'crate')
    const place = () => {}
    place.finish = () => {}
    const load = dockLoads(root, { wood() {}, steel() {} }, () => {}, mobile, place)
    loads.forEach(load)
    load.finish()
    const pile = root.getObjectByName('Cement bags')
    assert.ok(pile.count > 60)
    const m = new Matrix4()
    const bounds = new Map()
    const v = new Vector3()
    for (let i = 0; i < pile.count; i++) {
      pile.getMatrixAt(i, m)
      v.setFromMatrixPosition(m)
      const o = loads.find((o) => Math.abs(o.x - v.x) < o.w / 2 && Math.abs(o.z - v.z) < o.d / 2)
      assert.ok(o)
      if (!bounds.has(o)) bounds.set(o, new Box3())
      const pos = pile.geometry.attributes.position
      for (let j = 0; j < pos.count; j++)
        bounds.get(o).expandByPoint(v.fromBufferAttribute(pos, j).applyMatrix4(m))
    }
    assert.equal(bounds.size, 4)
    for (const [o, box] of bounds) {
      assert.ok(Math.abs(box.max.y - o.h) < 0.04)
      assert.ok(Math.abs(box.min.y - 0.145) < 0.04)
      assert.ok(box.min.x >= o.l - 0.1 && box.max.x <= o.r + 0.1)
      assert.ok(box.min.z >= o.t - 0.1 && box.max.z <= o.b + 0.1)
    }
    pile.dispose()
    root.userData.disposeBags()
  }
})

test('Freight opens through the crossing and under each container bridge', () => {
  newGame(22)
  for (const side of [-1, 1]) {
    const p = { x: 0, z: side * 3.5 }
    move(p, 0, -side * 7)
    assert.equal(p.z, -side * 3.5)
    assert.ok(wall(0, EYE, 0, side, 0, 0) < 2.3)
    assert.ok(wall(0, EYE, 0, 0, 0, side) > 5)
    const x = 3 * side,
      z = -10 * side
    assert.ok(free(x, z))
    assert.equal(wall(x, EYE, z, 0, 1, 0), 2.6 - EYE)
    assert.equal(district(22, z, x), side > 0 ? 'North siding' : 'Loading bay')
  }
})
test('Pier Nine has an open concourse and two protected ticket windows', () => {
  newGame(24)
  const p = { x: 0, z: 8 }
  move(p, 0, -16)
  assert.equal(p.z, -8)
  assert.equal(wall(0, EYE, 0, 0, 1, 0), 4.88 - EYE)
  for (const side of [-1, 1]) {
    const range = (y) => wall(6.1 * side, y, 7 * side, 0, 0, -side)
    assert.ok(range(EYE) > 6)
    assert.ok(range(1) < 2)
    assert.ok(range(2.4) < 2)
    assert.equal(district(24, 4 * side, 6.1 * side), 'Ticket gates')
  }
})
