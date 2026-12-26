import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { assetURL } from './materials.mjs'
import { finish } from './finishes.mjs'

// Each file has a receiver, optional stock, detachable feed and moving action.
// The menu and first person rig share the geometry, with independent transforms.
const surface = finish()
surface.vertexColors = true
surface.metalness = 0.49
surface.roughness = 0.43
const cache = new Map()
function read(index) {
  if (!cache.has(index)) {
    const task = new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(assetURL('arm' + index + '.glb'))
      .then(({ scene }) => {
        const parts = []
        scene.traverse((piece) => {
          if (!piece.isMesh) return
          piece.material = surface
          parts.push(piece)
        })
        return parts
      })
    cache.set(index, task)
  }
  return cache.get(index)
}
export async function mount({ g, index, magazine, action, flash }, fallback, display, tube) {
  if (typeof Image === 'undefined') return
  try {
    const parts = await read(index)
    if (!parts.some((p) => p.name === 'shell')) throw new Error('Missing receiver')
    fallback.removeFromParent()
    if (!tube && parts.some((p) => p.name === 'feed')) magazine.clear()
    if (parts.some((p) => p.name === 'slide')) action.clear()
    const muzzle = new T.Box3()
    for (const part of parts) {
      if (part.name === 'stock' && !display) continue
      const mesh = part.clone()
      muzzle.expandByObject(mesh, true)
      const target = part.name === 'feed' ? magazine : part.name === 'slide' ? action : g
      target.add(mesh)
    }
    if (flash) flash.position.set(0, 0, muzzle.min.z - 0.018)
    g.userData.detailed = true
  } catch (e) {
    console.warn('Using backup weapon', index, e)
  }
}
