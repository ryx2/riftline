import { masonry, granite, frosted } from './masonry.mjs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { assetURL } from './materials.mjs'

const cache = new Map()
// Share one transfer and one texture set across all pieces of a modular kit.
const kits = new Map()
// Normalize each model once. Instances in different arenas share geometry and maps.
async function loadModel(name) {
  const [file, part] = name.split('#')
  if (!kits.has(file))
    kits.set(
      file,
      new GLTFLoader().loadAsync(assetURL(file + '.glb')).catch((e) => {
        kits.delete(file)
        throw e
      }),
    )
  const { scene: kit } = await kits.get(file)
  const scene = part ? kit.getObjectByName(part) : kit
  const box = new T.Box3().setFromObject(scene)
  const size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3())
  const normalize = new T.Matrix4()
    .makeScale(1 / size.x, 1 / size.y, 1 / size.z)
    .multiply(new T.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z))
  const parts = []
  scene.traverse((node) => {
    if (!node.isMesh) return
    if (node.material.map) node.material.map.anisotropy = 4
    parts.push({
      geometry: node.geometry,
      material:
        file === 'modular_fort_01'
          ? masonry(node.material)
          : file === 'namaqualand_boulder_04'
            ? granite(node.material)
            : node.material,
      transform: normalize.clone().multiply(node.matrixWorld),
    })
  })
  return parts
}

export function props(root, winter = false) {
  const models = new Map()
  const fallback = new T.MeshLambertMaterial({ color: 0x686454 })
  const geometry = new T.BoxGeometry()
  function place(name, x, y, z, w, h, d, rotation = 0, solid = false) {
    const m = new T.Matrix4()
      .makeRotationY(rotation)
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z)
    let proxy
    if (solid) {
      proxy = new T.Mesh(geometry, fallback)
      proxy.position.set(x, y + h / 2, z)
      proxy.scale.set(w, h, d)
      proxy.rotation.y = rotation
      root.add(proxy)
    }
    if (!models.has(name)) models.set(name, [])
    models.get(name).push({ m, proxy })
  }
  place.finish = () => {
    if (typeof Image === 'undefined') return
    const jobs = []
    for (const [name, list] of models) {
      if (!cache.has(name)) cache.set(name, loadModel(name))
      jobs.push(
        cache
          .get(name)
          .then((parts) => {
            if (!root.parent) return
            for (const { geometry, material, transform } of parts) {
              const snow = winter && name.startsWith('namaqualand_')
              const inst = new T.InstancedMesh(geometry, snow ? frosted(material) : material, list.length)
              list.forEach(({ m, proxy }, i) => {
                if (proxy) root.remove(proxy)
                inst.setMatrixAt(i, m.clone().multiply(transform))
              })
              inst.receiveShadow = inst.castShadow = true
              root.add(inst)
            }
          })
          .catch((e) => {
            cache.delete(name)
            console.warn('Model unavailable', name, e)
          }),
      )
    }
    return Promise.all(jobs).then(() => {
      geometry.dispose()
      fallback.dispose()
    })
  }
  return place
}
