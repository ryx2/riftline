import * as T from 'three'

// Dynamic shadow maps are disabled on mobile. Project the moving skeleton
// onto the court instead, and soften the shadow as it leaves each boot.
// All player contacts and projected limbs share one dynamic buffer.
export function contacts(scene, mobile) {
  const limit = 7 * 16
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
  function patch(x, z, u, v, r, alpha) {
    if (alpha <= 0.001) return
    const length = Math.hypot(u - x, v - z)
    const c = length ? (u - x) / length : 1,
      s = length ? (v - z) / length : 0
    const half = (0.5 * length) / r
    for (let j = 0; j < 4; j++) {
      const a = j & 1 ? 1 : -1,
        b = j < 2 ? -1 : 1
      const d = a * (half + 1)
      p.setXYZ(n, (x + u) * 0.5 + r * (c * d - s * b), 0.008, (z + v) * 0.5 + r * (s * d + c * b))
      uv.setXYZW(n++, d, b, half, alpha)
    }
  }
  const a = new T.Vector3(),
    b = new T.Vector3()
  let sx, sz, strength
  function project(bone, top, r, amount) {
    a.setFromMatrixPosition(bone.matrixWorld)
    b.setFromMatrixPosition(top.matrixWorld)
    patch(a.x - sx * a.y, a.z - sz * a.y, b.x - sx * b.y, b.z - sz * b.y, r, amount * strength)
  }
  function add(actor, sun, lit) {
    actor.rig.updateWorldMatrix(true, true)
    const { pelvis, head, neck, legs } = actor.contact
    a.setFromMatrixPosition(pelvis.matrixWorld)
    patch(a.x, a.z - 0.12, a.x, a.z + 0.12, 0.56, 0.32)
    if (mobile) {
      sx = sun.position.x / sun.position.y
      sz = sun.position.z / sun.position.y
      strength = lit ? Math.min(1, sun.intensity * 0.28) : 0.21
      project(pelvis, head, 0.386, 0.36)
      project(neck, neck, 0.21, 0.31)
    }
    for (const leg of legs) {
      a.setFromMatrixPosition(leg.boot.matrixWorld)
      b.set(0, 0, -0.19).applyMatrix4(leg.boot.matrixWorld)
      const lift = Math.max(0, a.y - 0.11)
      patch(a.x, a.z, b.x, b.z, 0.128 + 0.42 * lift, 0.79 * Math.max(0, 1 - 4.4 * lift))
      if (mobile) {
        project(leg.boot, leg.knee, 0.134, 0.36)
        project(leg.knee, leg.hip, 0.165, 0.3)
        project(leg.arm, leg.elbow, 0.113, 0.29)
        project(leg.elbow, leg.hand, 0.102, 0.26)
      }
    }
  }
  function finish() {
    mesh.visible = n > 0
    geom.setDrawRange(0, n * 1.5)
    if (n) p.needsUpdate = uv.needsUpdate = true
    n = 0
  }
  return { mesh, add, finish }
}
