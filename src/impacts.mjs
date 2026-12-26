import { ground } from './elevation.mjs'
import { slices } from './slices.mjs'
import * as T from 'three'
import { finishTile } from './finishes.mjs'
import { eye } from './stance.mjs'

const V = T.Vector3
const cell = (a) => Math.floor(a / 2)
const key = (x, z) => x + 64 * z

// Hitscan uses simple collision hulls. Snap visual effects to the visible
// surface near the confirmed endpoint, including corrugations and stonework.
// Index opaque static pieces once, with separate bounds per instance.
export function surfaceIndex(arena) {
  const cells = new Map()
  const local = new T.Matrix4(),
    size = new V()
  arena.updateMatrixWorld(true)
  arena.traverseVisible((node) => {
    if (
      !node.isMesh ||
      node.isSkinnedMesh ||
      node.material.transparent ||
      node.material.alphaTest > 0 ||
      Array.isArray(node.material)
    )
      return
    const geo = node.geometry
    if (!geo.boundingBox) geo.computeBoundingBox()
    for (let i = 0; i < (node.isInstancedMesh ? node.count : 1); i++) {
      const matrix = node.matrixWorld.clone()
      if (node.isInstancedMesh) {
        node.getMatrixAt(i, local)
        matrix.multiply(local)
      }
      const box = geo.boundingBox.clone().applyMatrix4(matrix)
      if (
        box.isEmpty() ||
        box.max.y < -0.21 ||
        box.min.y > 9 ||
        box.min.x > 23 ||
        box.max.x < -23 ||
        box.min.z > 18 ||
        box.max.z < -18
      )
        continue
      box.getSize(size)
      // Ignore blades, cables and fittings narrower than the chip pattern.
      if (!geo.userData.produce && Number(size.x > 0.14) + Number(size.y > 0.14) + Number(size.z > 0.14) < 2)
        continue
      const item = { box, matrix, geo, material: node.material }
      if (geo.userData.produce && node.isInstancedMesh) item.fruit = { node, i, removed: false }
      for (let x = Math.max(-12, cell(box.min.x - 0.72)); x <= Math.min(11, cell(box.max.x + 0.72)); x++) {
        for (let z = Math.max(-10, cell(box.min.z - 0.72)); z <= Math.min(9, cell(box.max.z + 0.72)); z++) {
          const k = key(x, z)
          if (!cells.has(k)) cells.set(k, [])
          cells.get(k).push(item)
        }
      }
    }
  })
  const probe = new T.Mesh(),
    ray = new T.Raycaster(),
    normalMatrix = new T.Matrix3()
  const target = new V(),
    hits = []
  return (p, e) => {
    if (Math.abs(e.x) > 22.1 || Math.abs(e.z) > 17.1 || e.y < -0.01 || e.y > 9) return
    const pieces = cells.get(key(cell(e.x), cell(e.z)))
    if (!pieces) return
    target.set(e.x, e.y, e.z)
    ray.ray.origin.set(p.x, eye(p), p.z)
    const length = ray.ray.origin.distanceTo(target)
    ray.ray.direction.subVectors(target, ray.ray.origin).normalize()
    ray.near = Math.max(0.03, length - 0.7)
    ray.far = length + 0.7
    let best = Infinity,
      result
    for (const { box, matrix, geo, material, fruit } of pieces) {
      if (fruit?.removed) continue
      if (box.distanceToPoint(target) > 0.7 || !ray.ray.intersectsBox(box)) continue
      probe.matrixWorld.copy(matrix)
      probe.geometry = geo
      probe.material = material
      hits.length = 0
      probe.raycast(ray, hits)
      for (const hit of hits) {
        if (!hit.face || hit.distance >= best) continue
        const normal = hit.face.normal.applyNormalMatrix(normalMatrix.getNormalMatrix(matrix))
        if (normal.dot(ray.ray.direction) > -0.06) continue
        best = ray.far = hit.distance
        result = {
          point: hit.point,
          normal,
          metal: material.metalness >= 0.2,
          fruit,
          cement: geo.userData.cement,
          water: geo.userData.pool,
        }
      }
    }
    return result
  }
}

// One batch for chipped edges, dust and ballistic fragments. The first two
// instance columns are the mark's tangent and bitangent. The third carries
// initial velocity. Particles are integrated analytically in world space.
function shader() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 }, grain: { value: finishTile() } },
    vertexShader: `
    attribute vec4 state;
    uniform float clock;
    varying vec2 st;
    varying vec3 color;
    varying float phase;
    varying float kind;
    void main(){
      float age=max(0.,clock-state.x);
      phase=age/max(.01,state.y);
      if(state.y==0.||phase>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
      kind=state.z;
      st=uv*2.-1.;
      color=instanceColor;
      vec3 center=instanceMatrix[3].xyz;
      vec3 velocity=instanceMatrix[2].xyz;
      vec4 point;
      if(kind<.5){
        point=modelViewMatrix*instanceMatrix*vec4(position,1.);
      }else if(kind<1.5){
        // Let the dust expand out of the surface as the cloud grows.
        center+=velocity*(.105+.58*sqrt(phase))*state.w;
        center.y+=.21*age;
        point=modelViewMatrix*vec4(center,1.);
        point.xy+=position.xy*state.w*(.28+1.31*sqrt(phase));
      }else{
        age+=.011;
        center+=velocity*age;
        center.y-=4.905*age*age;
        velocity.y-=9.81*age;
        point=modelViewMatrix*vec4(center,1.);
        vec2 axis=(mat3(modelViewMatrix)*velocity).xy;
        float speed=max(.0001,length(axis));
        axis/=speed;
        float span=kind>2.5?max(.02,speed*.021):state.w*1.35;
        point.xy+=axis*span*position.x+vec2(-axis.y,axis.x)*state.w*position.y;
      }
      gl_Position=projectionMatrix*point;
    }`,
    fragmentShader: `
    uniform sampler2D grain;
    varying vec2 st;
    varying vec3 color;
    varying float phase;
    varying float kind;
    void main(){
      vec3 tint=color;
      float alpha;
      if(kind<.5){
        vec3 tex=texture2D(grain,st*.44).rgb;
        float r=length(st)+.35*(tex.r-.5)+.57*(tex.b-.5);
        r+=.034*sin(21.*st.y+4.*st.x)*cos(16.*st.x);
        float bore=smoothstep(.145,.31,r);
        float rim=(1.-smoothstep(.24,.47,r))*smoothstep(.14,.28,r);
        float bevel=clamp(.5+.53*st.y+tex.r-.5,0.,1.);
        vec3 inner=kind<0.?color*.29:vec3(.013,.01,.008);
        tint=mix(inner,color*(.08+tex.r*.38+rim*bevel*.86),bore);
        alpha=(1.-smoothstep(.29,.85,r))*(1.-smoothstep(.8,1.,phase));
      }else if(kind<1.5){
        vec2 t=st*.54-vec2(.07,.29)*phase;
        float swirl=texture2D(grain,t*.5).b;
        float cloud=texture2D(grain,t+swirl*.38).b;
        alpha=(1.-smoothstep(.16,1.,length(st)+.54*(.5-cloud)))*smoothstep(.23,.71,cloud)*1.24*(1.-phase);
      }else if(kind<2.5){
        alpha=(1.-smoothstep(.72,1.,length(st)))*(1.-smoothstep(.55,1.,phase));
      }else{
        tint=mix(vec3(1.1,.069,.001),vec3(5.,1.36,.12),exp(-phase*5.));
        alpha=(1.-smoothstep(0.,.79+.19*st.x,abs(st.y)))*(1.-st.x*st.x)*(1.-phase);
      }
      gl_FragColor=vec4(tint,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
}

export function impacts(scene, mobile) {
  const limit = mobile ? 40 : 86,
    count = limit + (mobile ? 64 : 144)
  const geo = new T.PlaneGeometry()
  const state = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  geo.setAttribute('state', state)
  const batch = new T.InstancedMesh(geo, shader(), count)
  batch.name = 'Surface impacts'
  batch.visible = batch.frustumCulled = false
  batch.renderOrder = 1
  batch.setColorAt(0, new T.Color())
  scene.add(batch)
  const clock = batch.material.uniforms.clock
  const matrix = new T.Matrix4(),
    side = new V(),
    up = new V(),
    velocity = new V(),
    origin = new V(),
    tint = new T.Color()
  const removed = []
  const struck = new Map()
  let chunks, splash
  let index,
    region,
    mark = 0,
    particle = 0,
    end = 0,
    own = 0,
    remote = 0
  function clear() {
    struck.clear()
    splash?.()
    chunks?.clear()
    for (const { fruit, matrix } of removed) {
      fruit.node.setMatrixAt(fruit.i, matrix)
      fruit.node.instanceMatrix.addUpdateRange(fruit.i * 16, 16)
      fruit.node.instanceMatrix.needsUpdate = true
      fruit.removed = false
    }
    removed.length = 0
    mark = particle = end = own = remote = clock.value = 0
    state.array.fill(0)
    batch.visible = false
  }
  function bind(arena, zone) {
    clear()
    splash = arena?.userData.splash
    region = zone
    index = arena ? surfaceIndex(arena) : null
  }
  function put(kind, duration, width) {
    const i = kind <= 0 ? mark++ % limit : limit + (particle++ % (count - limit))
    state.setXYZW(i, clock.value, duration, kind, width)
    batch.setMatrixAt(i, matrix.makeBasis(side, up, velocity).setPosition(origin))
    batch.setColorAt(i, tint)
    end = Math.max(end, clock.value + duration)
  }
  // Reuse the impact batch and its particle budget for ground friction.
  function dust(p, yaw, under = p.under) {
    const loose = region === 0 || region === 1 || region === 3
    origin.set(p.x, ground(p.x, p.z, under) + 0.046, p.z)
    velocity.set(-Math.sin(yaw) * 0.72, 0.14, Math.cos(yaw) * 0.72)
    tint.setHex([0xe7f1ff, 0xc7ab8b, 0x665a55, 0x958063, 0x978c82][region])
    put(1, loose ? 0.58 : 0.31, loose ? 0.63 : 0.34)
    upload()
  }
  // One reaction per target, even if only a later pellet connects. Anchor
  // to the interpolated model, which can lag behind the reported endpoint.
  function fabric(p, e, model) {
    if (e.volley != null && struck.get(e.hit) === e.volley) return false
    if (struck.size > 16) struck.clear()
    struck.set(e.hit, e.volley)
    const dx = p.x - e.x,
      dz = p.z - e.z
    const r = Math.max(0.001, Math.hypot(dx, dz))
    const nx = dx / r,
      nz = dz / r
    const edge = T.MathUtils.clamp((e.x - model.x) * nz - (e.z - model.z) * nx, -0.14, 0.14)
    const depth = e.head ? 0.135 : 0.215
    origin.set(model.x + nx * depth + nz * edge, e.y, model.z + nz * depth - nx * edge)
    velocity.set(nx * 0.58, 0.2, nz * 0.58)
    tint.setHex(e.armor ? 0xcbd4d2 : 0xbcad98)
    put(1, e.armor ? 0.27 : 0.21, e.armor ? 0.47 : 0.34)
    let seed = (e.n * 16807) % 2147483647
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let j = 0; j < (mobile ? 6 : 10); j++) {
      const hot = e.armor && j % 2 === 0
      const a = (j + rnd()) * 2.4
      const speed = (hot ? 3.3 : 1.2) * (0.67 + rnd())
      const forward = 0.52 + rnd() * (hot ? 2.7 : 1.1)
      velocity.set(
        nx * forward + nz * speed * Math.cos(a),
        0.48 + Math.sin(a) * speed,
        nz * forward - nx * speed * Math.cos(a),
      )
      tint.setHex(e.armor ? 0xdce2df : 0xb3a78f).multiplyScalar(0.28 + 0.89 * rnd())
      put(hot ? 3 : 2, hot ? 0.09 + 0.075 * rnd() : 0.17 + 0.13 * rnd(), 0.012 + 0.014 * rnd())
    }
    upload()
    return true
  }
  function hit(p, e, mine) {
    if (!index || e.hit || (mine ? own >= (mobile ? 4 : 7) : remote >= (mobile ? 2 : 4))) return
    if (mine) own++
    else remote++
    const surface = index(p, e)
    if (!surface) return
    const { point, normal, metal, fruit, cement } = surface
    const snow = region === 0 && point.y < 0.18,
      night = region === 2
    let seed = (e.n * 16807) % 2147483647
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    if (surface.water) {
      // Reuse the ballistic pool. A water hit leaves no metal spark or decal.
      splash?.(point)
      origin.copy(point)
      side.set(0, 0, 0)
      up.set(0, 0, 0)
      for (let j = 0; j < (mobile ? 15 : 28); j++) {
        const a = rnd() * 6.283,
          speed = 0.29 + rnd() * 1.4
        velocity.set(Math.cos(a) * speed, 1.12 + 2.58 * rnd(), Math.sin(a) * speed)
        tint.setHex(0xc5f3ff).multiplyScalar(0.62 + 1.29 * rnd())
        put(2, velocity.y / 4.905, 0.012 + 0.038 * rnd())
      }
      upload()
      return
    }
    if (fruit) {
      const { node, i } = fruit
      const rest = new T.Matrix4()
      node.getMatrixAt(i, rest)
      node.getColorAt(i, tint)
      removed.push({ fruit, matrix: rest })
      fruit.removed = true
      // Retain the original transform for round reset. Move the spent
      // instance below ground without using a singular normal matrix.
      node.setMatrixAt(i, matrix.copy(rest).setPosition(0, -4, 0))
      node.instanceMatrix.addUpdateRange(i * 16, 16)
      node.instanceMatrix.needsUpdate = true
      chunks ??= slices(scene, mobile)
      chunks.burst(point, tint, 0.48 * rest.getMaxScaleOnAxis(), rnd)
      origin.copy(point)
      const pulp = tint.clone().lerp(new T.Color(0xffd488), 0.43)
      side.set(0, 0, 0)
      up.set(0, 0, 0)
      for (let j = 0; j < (mobile ? 13 : 24); j++) {
        velocity.set((rnd() - 0.5) * 5, 0.65 + 3.63 * rnd(), (rnd() - 0.5) * 5)
        tint.copy(pulp).multiplyScalar(0.57 + 0.93 * rnd())
        put(2, 0.28 + rnd() * 0.36, 0.013 + rnd() * 0.026)
      }
      upload()
      return
    }
    const diameter = (cement ? 0.085 : metal ? 0.119 : snow ? 0.21 : 0.174) * (0.77 + 0.49 * rnd())
    origin.copy(point).addScaledVector(normal, 0.003)
    side.set(0, Math.abs(normal.y) > 0.9 ? 0 : 1, Math.abs(normal.y) > 0.9 ? 1 : 0)
    side
      .cross(normal)
      .normalize()
      .applyAxisAngle(normal, rnd() * 6.28)
      .multiplyScalar(diameter)
    up.crossVectors(normal, side).normalize().multiplyScalar(diameter)
    velocity.set(0, 0, 0)
    tint.setHex(metal ? 0xaeb4b1 : snow ? 0x9db0c6 : 0xcfb996)
    if (!metal && !snow) tint.multiplyScalar(0.68)
    if (night) tint.multiplyScalar(0.36)
    put(snow ? -1 : 0, 22, 0)
    origin.addScaledVector(normal, 0.033)
    const dust = cement ? 0xded8c3 : snow ? 0xe2f0ff : night ? 0x948b82 : region === 3 ? 0xa48b6b : 0xd5c6ad
    tint.setHex(dust)
    velocity.copy(normal).multiplyScalar(0.88)
    if (cement) {
      for (let j = 0; j < 3; j++) {
        velocity.copy(normal).multiplyScalar(0.52 + 0.18 * j)
        velocity.y += 0.28 * j
        put(1, 0.51 + j * 0.22, 0.29 + j * 0.24)
      }
    } else put(1, metal ? 0.17 : 0.55, metal ? 0.25 : snow ? 0.84 : 0.58)
    const sparks = metal && (mine || !mobile)
    for (let i = 0; i < (mobile ? 5 : 9); i++) {
      const angle = rnd() * 6.28,
        speed = (0.45 + 2.15 * rnd()) * (sparks ? 3.2 : 1)
      velocity
        .copy(normal)
        .multiplyScalar(0.32 + rnd() * 1.9)
        .addScaledVector(side, (Math.cos(angle) * speed) / diameter)
        .addScaledVector(up, (Math.sin(angle) * speed) / diameter)
      velocity.y += 0.72
      tint.setHex(dust).multiplyScalar((snow ? 0.72 : 0.11) + 0.51 * rnd())
      put(
        sparks ? 3 : 2,
        sparks ? 0.12 + rnd() * 0.14 : 0.17 + rnd() * 0.28,
        sparks ? 0.014 + rnd() * 0.013 : 0.014 + rnd() * 0.026,
      )
    }
    upload()
  }
  function upload() {
    batch.visible = true
    batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = state.needsUpdate = true
  }
  function advance(dt) {
    chunks?.advance(dt)
    clock.value += dt
    if (clock.value >= end) batch.visible = false
    own = remote = 0
  }
  return { bind, hit, fabric, dust, clear, advance }
}
