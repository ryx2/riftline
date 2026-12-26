import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { assetURL } from './materials.mjs'
import { guns } from './catalog.mjs'
import { receiver } from './receiver.mjs'

// Each file has a receiver, optional stock, detachable feed and moving action.
// The menu and first person rig share the geometry, with independent transforms.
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
          if (piece.name === 'feed' && guns[index].type === 'Pistol') alignCartridge(piece.geometry)
          piece.material = receiver(piece, index)
          parts.push(piece)
        })
        return parts
      })
    cache.set(index, task)
  }
  return cache.get(index)
}
// The four original pistol feeds were exported with the cartridge
// standing upright. Rotate only that last island, once at decode time.
const pistolRound = 972
export function alignCartridge(geometry) {
  const {
    index,
    attributes: { position, normal },
  } = geometry
  const vertices = new Set(index.array.subarray(index.count - pistolRound))
  const bounds = new T.Box3()
  const p = new T.Vector3()
  for (const n of vertices) bounds.expandByPoint(p.fromBufferAttribute(position, n))
  const pivot = bounds.getCenter(new T.Vector3())
  for (const n of vertices) {
    p.fromBufferAttribute(position, n).sub(pivot)
    position.setXYZ(n, p.x + pivot.x, p.z + pivot.y, pivot.z - p.y)
    normal.setXYZ(n, normal.getX(n), normal.getZ(n), -normal.getY(n))
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

// The cartridge is the final set of triangles in the feed mesh. Give
// the first-person model its own draw range while retaining the same GPU
// buffers as the loadout preview. Enclosed drums have no exposed round.
export function fitMagazine(magazine, mesh, index, pistol) {
  if ([12, 15, 25].includes(index)) return
  const source = mesh.geometry,
    view = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(source.attributes)) view.setAttribute(name, attribute)
  view.setIndex(source.index)
  const full = source.index.count
  const empty = full - (pistol ? pistolRound : 720)
  mesh.geometry = view
  magazine.userData.showRound = (loaded) => view.setDrawRange(0, loaded ? full : empty)
}
export async function mount({ g, index, magazine, action, flash, pistol }, fallback, display, tube) {
  if (typeof Image === 'undefined') return
  try {
    const parts = await read(index)
    if (!parts.some((p) => p.name === 'shell')) throw new Error('Missing receiver')
    fallback.removeFromParent()
    if (!tube && parts.some((p) => p.name === 'feed')) magazine.clear()
    if (parts.some((p) => p.name === 'slide')) action.clear()
    const muzzle = new T.Box3()
    for (const part of parts) {
      const mesh = part.clone()
      if (!display && part.name === 'feed') fitMagazine(magazine, mesh, index, pistol)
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
