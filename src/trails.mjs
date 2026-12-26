import * as T from 'three'
import { eye } from './stance.mjs'
import { wall } from './sim.mjs'

const V = T.Vector3
const limit = 18

// Keep the projected streak and light on the shooter's side of
// any nearby cover. The hit endpoint always comes from the simulation.
export function stopAtCover(p, tip) {
  const y = eye(p)
  const dx = tip.x - p.x,
    dz = tip.z - p.z,
    r = Math.hypot(dx, dz)
  if (r < 0.001) return tip
  const h = tip.y - y
  const distance = wall(p.x, y, p.z, dx / r, h / r, dz / r)
  if (distance < r + 0.12) {
    const k = Math.max(0, distance - 0.12) / r
    tip.set(p.x + dx * k, y + h * k, p.z + dz * k)
  }
  return tip
}

// Keep a streak passing overhead from projecting across the screen as
// one endpoint crosses the eye plane. Work in camera space throughout.
export function clip(a, b) {
  const z = -0.52
  if (a.z > z && b.z > z) return false
  if (a.z > z) a.lerp(b, (z - a.z) / (b.z - a.z))
  else if (b.z > z) b.lerp(a, (z - b.z) / (a.z - b.z))
  return true
}

export function trails(scene) {
  const pool = Array.from({ length: limit }, () => ({ a: new V(), b: new V(), active: false }))
  let cursor = 0
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(limit * 12), 3).setUsage(T.DynamicDrawUsage)
  const profile = new T.BufferAttribute(new Float32Array(limit * 12), 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', positions)
  geo.setAttribute('profile', profile)
  const indices = []
  for (let k = 0; k < 4 * limit; k += 4) indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  geo.setIndex(indices)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 profile;
      varying vec3 beam;
      void main(){
        beam=profile;
        gl_Position=projectionMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 beam;
      void main(){
        float hot=exp(-36.*beam.y*beam.y);
        float haze=exp(-4.*beam.y*beam.y);
        float taper=smoothstep(0.,.89,beam.x)*(1.-smoothstep(.92,1.,beam.x));
        vec3 light=mix(vec3(1.,.16,.016),vec3(4.,1.82,.32),hot);
        gl_FragColor=vec4(light,(hot+.27*haze)*beam.z*taper);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Crossfire'
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = 2
  scene.add(mesh)
  function clear() {
    mesh.visible = false
    for (const s of pool) s.active = false
  }
  function queue(p, e) {
    if (e.extra) return
    const s = pool[cursor++ % limit]
    s.id = p.id
    s.life = p.life
    s.active = s.pending = true
    s.age = 0
    s.b.copy(e)
  }
  // Resolve after running the current frame's rig and network interpolation.
  // Freeze the origin once. The streak must not turn with the shooter's gun.
  function launch(p, point) {
    for (const s of pool) {
      if (!s.active || !s.pending || s.id !== p.id || s.life !== p.life) continue
      s.pending = false
      s.a.copy(point)
      const distance = s.a.distanceTo(s.b)
      if (distance < 0.34 || !Number.isFinite(distance)) s.active = false
      s.length = Math.min(3.7, distance * 0.53)
      s.duration = Math.min(0.083, 0.016 + distance * 0.0018)
      s.distance = distance
    }
  }
  const a = new V(),
    b = new V()
  function step(camera, dt, height) {
    const pixel = 2 / (height * camera.projectionMatrix.elements[5])
    let count = 0
    for (const s of pool) {
      if (!s.active) continue
      if (s.pending || s.age >= s.duration) {
        s.active = false
        continue
      }
      const t = s.age / s.duration
      s.age += dt
      const front = Math.min(s.distance, s.length * 0.76 + t * s.distance)
      const back = Math.max(0, s.length * 0.76 + t * s.distance - s.length)
      a.lerpVectors(s.a, s.b, back / s.distance).applyMatrix4(camera.matrixWorldInverse)
      b.lerpVectors(s.a, s.b, front / s.distance).applyMatrix4(camera.matrixWorldInverse)
      if (!clip(a, b)) continue
      const dx = b.x / -b.z - a.x / -a.z,
        dy = b.y / -b.z - a.y / -a.z
      const span = Math.hypot(dx, dy)
      if (span < pixel) continue
      const opacity = (1 - t * t) * Math.min(1, span / (pixel * 7))
      for (let j = 0; j < 4; j++) {
        const end = j === 1 || j === 2
        const v = end ? b : a
        const side = j < 2 ? -1 : 1
        const width = Math.max(0.026, -v.z * pixel * 3.25)
        const r = (side * width) / span
        const k = count * 4 + j
        positions.setXYZ(k, v.x - dy * r, v.y + dx * r, v.z)
        profile.setXYZ(k, +end, side, opacity * Math.min(1, 0.083 / width))
      }
      count++
    }
    mesh.visible = count > 0
    geo.setDrawRange(0, count * 6)
    if (count) positions.needsUpdate = profile.needsUpdate = true
  }
  return { queue, launch, step, clear }
}
