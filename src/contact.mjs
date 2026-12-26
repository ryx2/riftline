import { MAX } from './sim.mjs'
import { floorAt, ground, topAt } from './elevation.mjs'
import { silhouettes } from './silhouette.mjs'
import * as T from 'three'

// The ground contact under each boot follows its height. Mobile adds one
// silhouette per lit actor while the static arena shadow map stays cached.
export function contacts(scene, mobile) {
  const shadows = mobile ? silhouettes(scene) : null
  const limit = MAX * 5
  const geom = new T.BufferGeometry()
  const p = new T.BufferAttribute(new Float32Array(limit * 12), 3).setUsage(T.DynamicDrawUsage)
  const uv = new T.BufferAttribute(new Float32Array(limit * 16), 4).setUsage(T.DynamicDrawUsage)
  const index = []
  for (let i = 0; i < limit * 4; i += 4) index.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  geom.setAttribute('position', p)
  geom.setAttribute('shape', uv)
  geom.setIndex(index)
  const mesh = new T.Mesh(
    geom,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec4 shape;
      varying vec4 capsule;
      void main(){
        capsule=shape;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec4 capsule;
      void main(){
        vec2 d=vec2(max(abs(capsule.x)-capsule.z,0.),capsule.y);
        float shadow=1.-smoothstep(.055,1.,dot(d,d));
        gl_FragColor=vec4(.021,.018,.023,shadow*capsule.w);
      }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  scene.add(mesh)
  let n = 0
  function patch(x, z, u, v, r, alpha, under) {
    if (alpha <= 0.001) return
    const length = Math.hypot(u - x, v - z)
    const c = length ? (u - x) / length : 1,
      s = length ? (v - z) / length : 0
    const half = (0.5 * length) / r
    for (let j = 0; j < 4; j++) {
      const a = j & 1 ? 1 : -1,
        b = j < 2 ? -1 : 1
      const d = a * (half + 1)
      const px = (x + u) * 0.5 + r * (c * d - s * b),
        pz = (z + v) * 0.5 + r * (s * d + c * b)
      const floor = floorAt(x, z, under)
      p.setXYZ(n, px, (floor ? topAt(floor, px, pz) : 0) + 0.008, pz)
      uv.setXYZW(n++, d, b, half, alpha)
    }
  }
  const a = new T.Vector3(),
    b = new T.Vector3()
  function add(actor, sun, lit, camera, under) {
    actor.rig.updateWorldMatrix(true, true)
    shadows?.add(actor, sun, lit, camera, under)
    const { pelvis, legs } = actor.contact
    const fade = 1 - actor.fadeOut
    a.setFromMatrixPosition(pelvis.matrixWorld)
    patch(a.x, a.z - 0.12, a.x, a.z + 0.12, 0.56, 0.26 * fade, under)
    if (actor.falling) {
      b.setFromMatrixPosition(actor.contact.head.matrixWorld)
      const torso = 1 - T.MathUtils.smoothstep(b.y - ground(b.x, b.z, under), 0.24, 0.76)
      patch(a.x, a.z, b.x, b.z, 0.344, 0.56 * torso * fade, under)
      a.set(0, 0, 0.17).applyMatrix4(actor.weapon.matrixWorld)
      b.set(0, 0, actor.weapon.userData.muzzle).applyMatrix4(actor.weapon.matrixWorld)
      const height = a.y - ground(a.x, a.z, under)
      patch(a.x, a.z, b.x, b.z, 0.135, 0.63 * fade * Math.max(0, 1 - 4 * height), under)
    }
    for (const leg of legs) {
      a.setFromMatrixPosition(leg.boot.matrixWorld)
      b.set(0, 0, -0.19).applyMatrix4(leg.boot.matrixWorld)
      const lift = Math.max(0, a.y - ground(a.x, a.z, under) - 0.11)
      patch(a.x, a.z, b.x, b.z, 0.128 + 0.42 * lift, 0.79 * fade * Math.max(0, 1 - 4.4 * lift), under)
    }
  }
  function finish(renderer) {
    shadows?.finish(renderer)
    mesh.visible = n > 0
    geom.setDrawRange(0, n * 1.5)
    if (n) p.needsUpdate = uv.needsUpdate = true
    n = 0
  }
  return { mesh, add, finish, shadows }
}
