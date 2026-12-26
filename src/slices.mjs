import * as T from 'three'
import { blocks } from './sim.mjs'

// Each piece has a curved skin and two flat cut faces. A per-vertex
// mask selects flesh or peel independently of the instance tint.
function wedge() {
  const points = [],
    mask = []
  function triangle(a, b, c, flesh) {
    points.push(...a, ...b, ...c)
    mask.push(flesh, flesh, flesh)
  }
  const ring = (i, j) => {
    const t = (Math.PI * i) / 6,
      a = (Math.PI * j) / 6
    return [Math.sin(t) * Math.cos(a) - 0.39, Math.cos(t), Math.sin(t) * Math.sin(a) - 0.39]
  }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) {
      if (i) triangle(ring(i, j), ring(i, j + 1), ring(i + 1, j), 0)
      if (i < 5) triangle(ring(i + 1, j), ring(i, j + 1), ring(i + 1, j + 1), 0)
    }
    for (const j of [0, 3]) triangle([-0.39, 0, -0.39], ring(i, j), ring(i + 1, j), 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('cut', new T.Float32BufferAttribute(mask, 1))
  geo.computeVertexNormals()
  return geo
}

// Cosmetic only. Keep a single bounded draw, reused across volleys. Use
// the simulator's cover tops for landing, with a short damped bounce.
export function slices(scene, mobile) {
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.44 })
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute float cut;varying float flesh;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n flesh=cut;')
    s.fragmentShader =
      'varying float flesh;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.68,.33)+diffuseColor.rgb*.16,flesh);
    `,
      )
  }
  const limit = mobile ? 16 : 32
  const mesh = new T.InstancedMesh(wedge(), material, limit)
  mesh.name = 'Fruit pieces'
  mesh.visible = mesh.frustumCulled = false
  scene.add(mesh)
  const active = Array.from({ length: limit }, () => ({
    pos: new T.Vector3(),
    vel: new T.Vector3(),
    spin: new T.Vector3(),
    angle: new T.Vector3(),
    age: 2,
    color: new T.Color(),
  }))
  const obj = new T.Object3D()
  let cursor = 0
  function burst(point, color, radius, rnd) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + rnd() * 0.66,
        speed = 1.1 + rnd() * 2.35
      const piece = active[cursor++ % limit]
      piece.age = 0
      piece.radius = radius * (0.81 + rnd() * 0.23)
      piece.pos.copy(point)
      piece.angle.set(0, a, 0)
      piece.vel.set(Math.cos(a) * speed, 1.86 + 2.05 * rnd(), Math.sin(a) * speed)
      piece.spin.set((rnd() - 0.5) * 32, (rnd() - 0.5) * 22, 8 + rnd() * 13)
      piece.color.copy(color)
    }
    // The scene renders before its next physics tick. Upload only active
    // wedges now so the first frame never shows unused slots at the origin.
    mesh.visible = true
    advance(0)
  }
  function clear() {
    for (const piece of active) piece.age = 2
    mesh.visible = false
  }
  function advance(dt) {
    if (!mesh.visible) return
    let n = 0
    for (const p of active) {
      p.age += dt
      if (p.age >= 1.32) continue
      const { pos, vel, spin } = p
      // Substep long frames so the first contact cannot tunnel below the pallet.
      for (let remaining = dt; remaining > 0;) {
        const step = Math.min(remaining, 0.025)
        remaining -= step
        const from = pos.y
        p.angle.addScaledVector(spin, step)
        pos.addScaledVector(vel, step)
        pos.y -= 4.905 * step * step
        vel.y -= 9.81 * step
        if (vel.y >= 0) continue
        let floor = p.radius * 0.55
        for (const o of blocks ?? []) {
          if (pos.x < o.l || pos.x > o.r || pos.z < o.t || pos.z > o.b || from < o.h) continue
          floor = Math.max(floor, o.h + p.radius * 0.55)
        }
        if (pos.y < floor) {
          pos.y = floor
          vel.multiplyScalar(0.57)
          vel.y *= -0.51
          spin.multiplyScalar(0.6)
        }
      }
      obj.position.copy(pos)
      obj.rotation.set(p.angle.x, p.angle.y, p.angle.z)
      obj.scale.setScalar(p.radius * Math.min(1, (1.32 - p.age) * 5))
      obj.updateMatrix()
      mesh.setMatrixAt(n, obj.matrix)
      mesh.setColorAt(n++, p.color)
    }
    mesh.count = n
    mesh.visible = n > 0
    if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
  return { advance, burst, clear }
}
