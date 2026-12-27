import { mayday } from '../src/mayday.mjs'
import { masonry } from '../src/masonry.mjs'
import { metro } from '../src/metro.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Group, Texture, Raycaster, Vector3, BufferGeometry, Float32BufferAttribute } from 'three'
import { alpine } from '../src/alpine.mjs'
import { woodlands } from '../src/woodlands.mjs'
import { badlands } from '../src/badlands.mjs'
import { landscape, unload } from '../src/materials.mjs'
import { redoubt } from '../src/redoubt.mjs'
import { scatterStones } from '../src/props.mjs'
import { gatehouse } from '../src/gatehouse.mjs'
import { layout, maps, MAYDAY, REDOUBT } from '../src/maps.mjs'
import { pack } from '../src/view.mjs'

// Read the model headers so the cost includes repeated rocks, plants and props
// without needing WebGL or fetching any textures during the test.
const counts = new Map()
function modelTriangles(name) {
  if (!counts.has(name)) {
    const [file, part] = name.split('#')
    const glb = readFileSync(new URL('../src/assets/' + file + '.glb', import.meta.url))
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)))
    const meshes = part ? [json.meshes[json.nodes.find((n) => n.name === part).mesh]] : json.meshes
    const primitives = meshes.flatMap((mesh) => mesh.primitives)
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
  build(
    root,
    i,
    layout(i),
    landscape(root, maps[i].region, mobile, i === REDOUBT),
    pack,
    mobile,
    place,
    () => new Texture(),
  )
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
test('Mayday keeps the plane, both turbines and the apron within the phone budget', () => {
  const build = (root, i, ...args) => mayday(root, ...args)
  const phone = cost(MAYDAY, true, build)
  const desktop = cost(MAYDAY, false, build)
  assert.ok(phone < desktop)
  assert.ok(phone < 150000, phone + ' triangles')
})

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
function cityScene(i, mobile) {
  const root = new Group()
  const texture = () =>
    new Texture({
      getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }),
        fillRect() {},
      }),
    })
  metro(root, i, layout(i), landscape(root, 2, mobile), pack, texture, mobile)
  return root
}
function cityCost(i, mobile) {
  const root = cityScene(i, mobile)
  let triangles = 0,
    batches = 0,
    produce = 0
  root.traverse((mesh) => {
    if (!mesh.geometry) return
    const g = mesh.geometry
    triangles += ((g.index?.count ?? g.attributes.position.count) / 3) * (g.instanceCount ?? mesh.count ?? 1)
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

function fort(root, i, blocks, surfaces, pack, mobile, place, texture) {
  redoubt(root, blocks, surfaces, pack, texture, mobile, place)
}

test('Redoubt keeps the same solid cover on phones at under 150k triangles', () => {
  const cover = []
  function track(...args) {
    const place = args[6]
    const solid = []
    cover.push(solid)
    const wrapped = (...params) => {
      if (params.at(-1) === true) solid.push(params)
      place(...params)
    }
    wrapped.finish = place.finish
    args[6] = wrapped
    fort(...args)
  }
  const phone = cost(REDOUBT, true, track),
    desktop = cost(REDOUBT, false, track)
  assert.ok(phone < desktop && phone < 150000, 'Redoubt phone triangles ' + phone)
  assert.ok(cover[0].length >= 20)
  assert.deepEqual(cover[0], cover[1])
})

test('the timber gallery leaves the full central passage open at player height', () => {
  const root = new Group()
  const surfaces = landscape(root, 1, true, true)
  const steel = pack(root, true, surfaces.steel)
  root.userData.lamps = []
  gatehouse(root, pack, surfaces, steel, () => {}, true)
  steel.end()
  root.updateMatrixWorld(true)
  assert.equal(root.userData.lamps.length, 4)
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1), 0, 8)
  for (let i = -8; i <= 8; i++)
    for (const y of [0.5, 1, 1.56, 1.9]) {
      ray.ray.origin.set(i * 0.2, y, 4)
      assert.equal(ray.intersectObject(root).length, 0, 'blocked at ' + i * 0.2 + ' m, height ' + y)
    }
  ray.ray.origin.set(0, 5.4, 4)
  assert.ok(ray.intersectObject(root).length)
  unload(root)
})

test('spreading the scanned row into a patch preserves every triangle', () => {
  const bytes = readFileSync('src/assets/namaqualand_stones_01.glb')
  const size = bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.subarray(20, 20 + size))
  const primitive = gltf.meshes[0].primitives[0]
  const positions = gltf.accessors[primitive.attributes.POSITION]
  const indices = gltf.accessors[primitive.indices]
  const view = gltf.bufferViews[positions.bufferView]
  const offset = 28 + size + view.byteOffset + positions.byteOffset
  const vertices = []
  for (let i = 0; i < positions.count; i++)
    for (let k = 0; k < 3; k++) vertices.push(bytes.readFloatLE(offset + i * view.byteStride + 4 * k))
  const geometry = new BufferGeometry()
  const p = new Float32BufferAttribute(vertices, 3)
  geometry.setAttribute('position', p)
  scatterStones(geometry)
  const bounds = geometry.boundingBox.getSize(new Vector3())
  assert.ok(bounds.x / bounds.z < 2.4 && bounds.x > bounds.z)
  const displacements = Array.from({ length: p.count }, (_, i) =>
    new Vector3().fromBufferAttribute(p, i).sub(new Vector3().fromArray(vertices, 3 * i)),
  )
  const start = 28 + size + gltf.bufferViews[indices.bufferView].byteOffset + indices.byteOffset
  assert.equal(indices.componentType, 5123)
  const shift = (i) => displacements[bytes.readUInt16LE(start + 2 * i)]
  for (let i = 0; i < indices.count; i += 3) {
    assert.ok(shift(i).distanceTo(shift(i + 1)) < 1e-6)
    assert.ok(shift(i).distanceTo(shift(i + 2)) < 1e-6)
  }
})

test('desert ridges stay inside the far plane and palms share a single wind clock', () => {
  const root = new Group()
  const surfaces = landscape(root, 1, true, true)
  fort(
    root,
    REDOUBT,
    layout(REDOUBT),
    surfaces,
    pack,
    true,
    Object.assign(() => {}, { finish() {} }),
    () => new Texture(),
  )
  const distant = root.getObjectByName('desert ridges')
  assert.equal(distant.castShadow, false)
  const p = distant.geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const farthest = Math.hypot(Math.abs(p.getX(i)) + 22, Math.abs(p.getY(i)) + 2, Math.abs(p.getZ(i)) + 17)
    assert.ok(farthest < 160, 'far plane clips a ridge')
  }
  const leaf = root.getObjectByName('palm fronds')
  const shader = {
    uniforms: {},
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <color_fragment>',
  }
  leaf.material.onBeforeCompile(shader)
  assert.ok(root.userData.flags.includes(shader.uniforms.breeze))
  assert.equal(leaf.material.map, surfaces.frond)
  const disposed = new Set()
  for (const name of ['range', 'bark', 'frond'])
    surfaces[name].addEventListener('dispose', () => disposed.add(name))
  unload(root)
  assert.equal(disposed.size, 3)
})

test('Redoubt binds different projection shaders for towers, walls and bare trim, then releases its two maps', () => {
  const root = new Group()
  const surfaces = landscape(root, 1, true, true)
  const plaster = root.userData.plaster
  const source = surfaces.wall
  source.name = 'modular_fort_01_wall_1'
  const wall = masonry(source, plaster, false)
  const tower = masonry(source, plaster, true)
  source.name = 'modular_fort_01_trim_1'
  const trim = masonry(source, plaster, true)
  const keys = new Set([wall, tower, trim].map((m) => m.customProgramCacheKey()))
  assert.equal(keys.size, 3)
  for (const material of [wall, tower, trim]) {
    const shader = {
      uniforms: {},
      vertexShader: '#include <begin_vertex>',
      fragmentShader: '#include <color_fragment>\n#include <normal_fragment_maps>',
    }
    material.onBeforeCompile(shader)
    assert.equal(shader.vertexShader.includes('vRadial'), material === tower)
    assert.equal(shader.uniforms.renderPaint?.value, material === trim ? undefined : plaster.paint)
    assert.equal(shader.uniforms.renderRelief?.value, material === trim ? undefined : plaster.relief)
  }
  let disposed = 0
  for (const t of [plaster.paint, plaster.relief]) t.addEventListener('dispose', () => disposed++)
  unload(root)
  assert.equal(disposed, 2)
  const other = new Group()
  landscape(other, 1, true, false)
  assert.equal(other.userData.plaster, undefined)
  unload(other)
})

test('Summit shares curved cladding, batches antenna ribs and releases its lab atlas', () => {
  const root = new Group()
  root.userData.lamps = []
  const place = () => {}
  place.finish = () => {}
  let released = 0
  alpine(root, 0, layout(0), landscape(root, 0, true), pack, true, place, (width, height) => {
    const map = new Texture()
    if (width === 1024 && height === 320) map.addEventListener('dispose', () => released++)
    return map
  })
  let batches = 0,
    shells = 0,
    ribs = 0
  root.traverse((node) => {
    if (node.isMesh || node.isPoints) batches++
    if (node.geometry?.name === 'Summit cladding') {
      shells++
      assert.equal(node.count, 2)
      assert.equal(node.geometry.attributes.position.count, node.geometry.attributes.color.count)
    }
  })
  root.userData.dish.traverse((mesh) => {
    if (mesh.isInstancedMesh && mesh.count === 144) ribs++
  })
  assert.equal(shells, 4)
  assert.equal(ribs, 1)
  assert.ok(batches <= 48)
  assert.equal(root.userData.lamps.length, 38)
  for (const s of [-1, 1]) {
    const inside = root.userData.lamps.filter(
      ([x, y, z]) => Math.abs(x - s * 13) < 3.5 && Math.abs(z - s * 9) < 3 && y < 2.52,
    )
    assert.equal(inside.length, 8)
  }
  unload(root)
  assert.equal(released, 1)
})

test('Kiln shares animated grates and smoke across both towers while keeping the fire lane open', () => {
  const root = new Group()
  root.userData.lamps = []
  const place = () => {}
  place.finish = () => {}
  badlands(root, 7, layout(7), landscape(root, 1, true), pack, true, place)
  const clock = root.userData.sceneryTime
  const effects = root.children.filter((mesh) => mesh.material?.uniforms?.clock === clock)
  assert.equal(effects.length, 2)
  assert.equal(effects.find((mesh) => mesh.material.transparent).count, 2)
  assert.equal(effects.find((mesh) => !mesh.material.transparent).count, 8)
  assert.equal(root.userData.lamps.length, 8)
  const pair = root.children.find((mesh) => mesh.material?.customProgramCacheKey() === 'fired-clay')
  assert.equal(pair.count, 2)
  root.updateMatrixWorld()
  const lane = new Raycaster(new Vector3(0, 1.6, 6), new Vector3(0, 0, -1), 0, 12)
  assert.equal(lane.intersectObject(pair).length, 0)
  for (const side of [-1, 1]) {
    const hit = new Raycaster(new Vector3(0, 1.6, 0), new Vector3(side, 0, 0)).intersectObject(pair)
    assert.ok(Math.abs(hit[0].distance - 2.7) < 0.01)
  }
  unload(root)
})

test('Timberline moves one load above the fight and releases its dust when switching maps', () => {
  const root = new Group()
  root.userData.lamps = []
  const place = () => {}
  place.finish = () => {}
  woodlands(root, 16, layout(16), landscape(root, 3, true), pack, true, place)
  assert.equal(root.userData.lamps.length, 4)
  const load = root.getObjectByName('Timberline carriage')
  assert.equal(load.children.length, 3)
  const range = new Box3()
  for (let t = 0; t < 16; t += 0.25) {
    root.userData.lift(-t)
    const bounds = new Box3().setFromObject(load)
    range.union(bounds)
    assert.ok(bounds.min.y > 2.6 && bounds.max.x < 5.8 && bounds.min.x > -5.8)
  }
  assert.ok(range.max.x > 5 && range.min.x < -5)
  const dust = root.children.find(
    (node) => node.isPoints && node.material.uniforms.clock === root.userData.sceneryTime,
  )
  let released = 0
  for (const asset of [dust.geometry, dust.material]) asset.addEventListener('dispose', () => released++)
  unload(root)
  assert.equal(released, 2)
})

test('Icebreaker batches both vapor columns and leaves its passage open at eye level', () => {
  const root = new Group()
  const place = () => {}
  place.finish = () => {}
  const map = new Texture()
  let released = 0
  map.addEventListener('dispose', () => released++)
  alpine(root, 1, layout(1), landscape(root, 0, true), pack, true, place, () => map)
  const clock = root.userData.sceneryTime
  assert.ok(clock)
  const steam = root.children.filter((mesh) => mesh.material?.uniforms?.clock === clock)
  assert.equal(steam.length, 1)
  assert.equal(steam[0].count, 2)
  const plates = root.children.filter((mesh) => mesh.material?.map === map)
  assert.equal(plates.length, 1)
  root.updateMatrixWorld()
  for (const side of [-1, 1]) {
    const lane = new Raycaster(new Vector3(0, 1.6, side * 6), new Vector3(0, 0, -side), 0, 12)
    assert.equal(lane.intersectObjects(plates).length, 0)
    for (const sign of [-1, 1]) {
      const ray = new Raycaster(new Vector3(sign * 5.4, 3.75, side * 6), new Vector3(0, 0, -side))
      const hit = ray.intersectObjects(plates)[0]
      assert.ok(hit && hit.distance < 4)
      assert.equal(Math.floor((1 - hit.uv.y) * 4), sign > 0 ? 1 : 0)
    }
  }
  unload(root)
  assert.equal(released, 1)
})

test('Alpine concrete keeps the height and footprint of every barrier, including the tunnel bays', () => {
  for (const index of [1, 2, 3, 4]) {
    const root = new Group()
    const place = () => {}
    place.finish = () => {}
    const blocks = layout(index)
    alpine(root, index, blocks, landscape(root, 0, true), pack, true, place, () => new Texture())
    const cast = root.children.find(
      (mesh) => mesh.geometry?.type === 'ExtrudeGeometry' && mesh.isInstancedMesh,
    )
    const expected = blocks.filter((o) => o.type === 'barrier')
    assert.equal(cast.count, expected.length)
    cast.geometry.computeBoundingBox()
    for (const [i, { x, z, w, h, d }] of expected.entries()) {
      const transform = cast.matrix.clone()
      cast.getMatrixAt(i, transform)
      const box = cast.geometry.boundingBox.clone().applyMatrix4(transform)
      assert.ok(box.min.distanceTo(new Vector3(x - w / 2, 0, z - d / 2)) < 1e-5)
      assert.ok(box.max.distanceTo(new Vector3(x + w / 2, h, z + d / 2)) < 1e-5)
    }
    unload(root)
  }
})

test('Canopy meshes leave every door and standing sightline clear, with solid sills', () => {
  for (const phone of [true, false]) {
    const root = new Group()
    const place = () => {}
    place.finish = () => {}
    root.userData.lamps = []
    woodlands(root, 18, layout(18), landscape(root, 3, phone), pack, phone, place, () => new Texture())
    root.updateMatrixWorld(true)
    const ray = (x, y, z, dx, dz, length) =>
      new Raycaster(new Vector3(x, y, z), new Vector3(dx, 0, dz), 0, length).intersectObject(root)
    for (const s of [-1, 1]) {
      for (const y of [0.21, 1.03, 1.56, 1.89]) {
        assert.equal(ray(0, y, s * 3, 0, -s, 6).length, 0)
        for (const offset of [-0.76, 0, 0.76]) {
          assert.equal(ray(7 * s + offset, y, 4, 0, -1, 8).length, 0)
          assert.equal(ray(11 * s, y, -1.5 * s + offset, -s, 0, 4).length, 0)
        }
      }
      // The loft approaches clear the rafters and the stacked cases
      // break a standing sight line while leaving both options around it.
      for (const y of [3.61, 4.43, 4.96, 5.29]) {
        assert.equal(ray(10 * s, y, 0.85 * s, -s, 0, 7).length, 0)
        assert.equal(ray(-4.8, y, 1.21 * s, 1, 0, 9.6).length, 0)
      }
      assert.ok(ray(-3, 4.96, 0, 1, 0, 6).length)
      for (const t of [-1, 1]) {
        assert.ok(ray(7 * s, 4.2, 0, 0, t, 3).length)
        assert.equal(ray(7 * s, 4.96, 0, 0, t, 3).length, 0)
      }
      for (const z of [-1, 0, 1]) {
        assert.equal(ray(7 * s, 1.56, z, -s, 0, 14).length, 0)
        assert.ok(ray(7 * s, 1.02, z, -s, 0, 2.5).length)
      }
    }
    unload(root)
  }
})

test('Night Market scenery matches open doorways, rails and paper screens on both renderers', () => {
  for (const phone of [true, false]) {
    const root = cityScene(12, phone)
    root.updateMatrixWorld(true)
    const solids = root.children.filter((m) => m.isMesh && !m.material.transparent)
    for (const [x, z] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const cast = (u, h) =>
        new Raycaster(new Vector3(u * z, h, -u * x), new Vector3(x, 0, z), 0, 4.6).intersectObjects(solids)
      for (const height of [0.25, 1.02, 1.56, 1.9]) {
        assert.equal(cast(1.65, height).length, 0)
        assert.ok(cast(-2.1, height).length)
        assert.equal(cast(-0.5, height).length > 0, height < 1.15)
      }
    }
    unload(root)
  }
})
test('boots and slides only spray water outside the dry floor on sheltered city maps', () => {
  for (const map of [12, 14, 15]) {
    const scene = cityScene(map, true)
    const spray = scene.userData.spray
    spray.emit(0, 0, 1, 1, 7)
    spray.advance(0.01)
    assert.equal(spray.mesh.visible, false)
    spray.emit(0, 9, 1, 1, 7)
    spray.advance(0.01)
    assert.equal(spray.mesh.visible, true)
    unload(scene)
  }
})

test('Firewatch timber clears both doorways and the trail with the sightlines above the sills', () => {
  for (const phone of [true, false]) {
    const root = new Group()
    const place = () => {}
    place.finish = () => {}
    root.userData.lamps = []
    woodlands(root, 17, layout(17), landscape(root, 3, phone), pack, phone, place, () => new Texture())
    root.updateMatrixWorld(true)
    const clear = (x, y, z, u, v, length) =>
      new Raycaster(new Vector3(x, y, z), new Vector3(u, 0, v), 0, length).intersectObject(root).length === 0
    for (const s of [-1, 1]) {
      for (const h of [0.24, 1.1, 1.65, 1.9]) {
        assert.ok(clear(0, h, s * 4, 0, -s, 8))
        assert.ok(clear(s * 3.6, 4.32 + h, 0, -s, 0, 2.42))
      }
      for (const a of [-1, 1]) {
        assert.ok(clear(1.3 * a, 5.84, 2 * s, 0, s, 2))
        assert.ok(!clear(1.3 * a, 5.06, 2 * s, 0, s, 2))
      }
    }
    unload(root)
  }
})
