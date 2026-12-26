// Offline only. Run at the repository root with meshoptimizer@1.3.0 installed.
// Append a compressed custom attribute, preserving all source geometry bytes.
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptEncoder } from 'meshoptimizer'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { shade } from './vertex-occlusion.mjs'
import { guns } from '../src/catalog.mjs'

await MeshoptEncoder.ready
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
function bake(part) {
  const { piece, p, dark, weight } = part
  const colors = piece.geometry.getAttribute('color')
  const data = new Uint8Array(4 * p.length)
  for (let j = 0; j < p.length; j++) {
    const r = colors.getX(j),
      g = colors.getY(j),
      b = colors.getZ(j)
    // The armory palette uses blue gunmetal, neutral alloy, warm walnut
    // and several colors of injection-molded furniture.
    const wood = r > 0.069 && g < r * 0.39 && b < r * 0.23
    const metal =
      (b > r * 1.16 && g > r * 1.05 && b > g * 1.09 && b < r * 1.5) ||
      (r > 0.059 && Math.abs(g - r) < 0.013 && Math.abs(b - r) < 0.013) ||
      (r > 0.28 && g < r * 0.71)
    data[j * 4] = Math.round((31 * dark[j]) / Math.max(0.001, weight[j])) * 8
    data[j * 4 + 1] = wood ? 255 : metal ? 0 : 128
  }
  return MeshoptEncoder.encodeGltfBuffer(data, p.length, 4, 'ATTRIBUTES')
}

for (const i of process.argv.length > 2 ? process.argv.slice(2).map(Number) : guns.keys()) {
  const file = 'src/assets/arm' + i + '.glb'
  const source = readFileSync(file)
  const { scene } = await loader.parseAsync(
    source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength),
    '',
  )
  const start = 20 + source.readUInt32LE(12)
  const doc = JSON.parse(source.toString('utf8', 20, start))
  const ext = 'EXT_meshopt_compression'
  const existing = doc.meshes[0].primitives[0].attributes._SURFACE
  if (existing !== undefined) {
    const view = doc.accessors[existing].bufferView
    // Replacing the tail is safe only for this exact armory layout.
    const count = scene.children.length
    if (
      existing + count !== doc.accessors.length ||
      view + count !== doc.bufferViews.length ||
      doc.meshes.some((mesh, j) => mesh.primitives[0].attributes._SURFACE !== existing + j)
    ) {
      throw new Error('Unexpected attribute order in ' + file)
    }
    doc.buffers[0].byteLength = doc.bufferViews[view].extensions[ext].byteOffset
    doc.buffers[1].byteLength = doc.bufferViews[view].byteOffset
    doc.accessors.length = existing
    doc.bufferViews.length = view
  }
  const chunks = [source.subarray(start + 8, start + 8 + doc.buffers[0].byteLength)]
  for (const part of shade(scene)) {
    const node = doc.nodes.find((n) => n.name === part.piece.name)
    const attrs = doc.meshes[node.mesh].primitives[0].attributes
    const bytes = bake(part),
      count = part.p.length
    attrs._SURFACE = doc.accessors.length
    doc.accessors.push({
      componentType: 5121,
      type: 'VEC2',
      normalized: true,
      count,
      bufferView: doc.bufferViews.length,
    })
    doc.bufferViews.push({
      buffer: 1,
      byteOffset: doc.buffers[1].byteLength,
      byteLength: count * 4,
      byteStride: 4,
      target: 34962,
      extensions: {
        [ext]: {
          buffer: 0,
          byteOffset: doc.buffers[0].byteLength,
          byteLength: bytes.length,
          mode: 'ATTRIBUTES',
          byteStride: 4,
          count,
        },
      },
    })
    const padding = (4 - (bytes.length % 4)) % 4
    chunks.push(bytes, Buffer.alloc(padding))
    doc.buffers[0].byteLength += bytes.length + padding
    doc.buffers[1].byteLength += count * 4
  }
  const json = Buffer.from(JSON.stringify(doc))
  const jsonSize = Math.ceil(json.length / 4) * 4
  const header = Buffer.alloc(20 + jsonSize + 8, 32)
  source.copy(header, 0, 0, 20)
  json.copy(header, 20)
  const len = doc.buffers[0].byteLength
  header.writeUInt32LE(header.length + len, 8)
  header.writeUInt32LE(jsonSize, 12)
  header.writeUInt32LE(len, 20 + jsonSize)
  header.writeUInt32LE(0x004e4942, 24 + jsonSize)
  writeFileSync(file, Buffer.concat([header, ...chunks]))
  console.log(i, guns[i].name, header.length + len - source.length)
}
