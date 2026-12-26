// Optional art pipeline. Run from the repository root after installing with
// npm install --no-save --package-lock=false @gltf-transform/{core,extensions,functions}@4.5.1 meshoptimizer@1.3.0
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { guns } from '../src/catalog.mjs'
import { handleZ } from '../src/grip.mjs'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const out = new Document(),
  scene = out.createScene(),
  buffer = out.createBuffer()
const attr = (data, kind = 'VEC3') => out.createAccessor().setBuffer(buffer).setType(kind).setArray(data)
for (const [i, gun] of guns.entries()) {
  const doc = await io.read('src/assets/arm' + i + '.glb')
  const points = [],
    normals = [],
    colors = [],
    indices = []
  // Undo the armory's display scale and match the trigger-hand pivot in meters.
  const scale = gun.type === 'Pistol' ? 0.58 : 0.605
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue
    const [prim] = node.getMesh().listPrimitives()
    const offset = points.length / 3
    const [sx, sy, sz] = node.getScale(),
      [x, y, z] = node.getTranslation()
    const p = prim.getAttribute('POSITION'),
      c = prim.getAttribute('COLOR_0'),
      n = prim.getAttribute('NORMAL')
    for (let j = 0; j < p.getCount(); j++) {
      const v = p.getElement(j, [])
      points.push(
        (x + sx * v[0]) * scale,
        (y + sy * v[1]) * scale,
        (z + sz * v[2] - handleZ[i] * 0.001) * scale,
      )
      normals.push(...n.getElement(j, []))
      colors.push(...c.getElement(j, []).slice(0, 3))
    }
    for (const k of prim.getIndices().getArray()) indices.push(offset + k)
  }
  const pos = new Float32Array(points)
  const [lod] = MeshoptSimplifier.simplify(
    new Uint32Array(indices),
    pos,
    3,
    3 * (gun.type === 'Pistol' ? 960 : 1840),
    0.027,
    ['Permissive', 'Prune'],
  )
  const [map, count] = MeshoptSimplifier.compactMesh(lod)
  function compact(values) {
    const result = new Float32Array(count * 3)
    map.forEach((k, j) => {
      if (k < count) for (let n = 0; n < 3; n++) result[k * 3 + n] = values[j * 3 + n]
    })
    return attr(result)
  }
  const primitive = out
    .createPrimitive()
    .setAttribute('POSITION', compact(pos))
    .setAttribute('NORMAL', compact(normals))
    .setAttribute('COLOR_0', compact(colors))
    .setIndices(attr(lod, 'SCALAR'))
  scene.addChild(out.createNode(gun.name).setMesh(out.createMesh().addPrimitive(primitive)))
  console.log(gun.name, lod.length / 3)
}
await out.transform(
  weld(),
  meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 12, quantizeColor: 8 }),
)
await io.write('src/assets/remote.glb', out)
