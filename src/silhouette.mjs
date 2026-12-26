import { MAX } from './sim.mjs'
import { floorAt, topAt } from './elevation.mjs'
import * as T from 'three'

// One small mask per operator, no depth buffer or full arena shadow redraw.
// The rig has 15 joints. The last matrix follows the equipped weapon.
const tile = 128,
  slots = MAX,
  joints = 16,
  span = 5.2
const cells = new T.Vector2(4, 2)
const cached = new WeakMap()

// Collapse vertices that land in the same 5 cm cell at rest. Keep the two
// strongest joints at each representative, including elbow and knee blends.
export function shadowBody(source) {
  if (cached.has(source)) return cached.get(source)
  const { position, skinIndex, skinWeight } = source.attributes
  const ids = new Uint16Array(position.count)
  const buckets = new Map(),
    points = [],
    links = [],
    faces = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const key = Math.round(x * 20) + 128 * Math.round(y * 20) + 16384 * Math.round(z * 20)
    let b = buckets.get(key)
    if (!b) {
      b = { id: buckets.size, x: 0, y: 0, z: 0, count: 0, bones: new Float32Array(15) }
      buckets.set(key, b)
    }
    ids[i] = b.id
    b.count++
    b.x += x
    b.y += y
    b.z += z
    for (let k = 0; k < 4; k++) b.bones[skinIndex.getComponent(i, k)] += skinWeight.getComponent(i, k)
  }
  for (const { x, y, z, count, bones } of buckets.values()) {
    points.push(x / count, y / count, z / count)
    const a = bones.indexOf(Math.max(...bones))
    const first = bones[a]
    bones[a] = 0
    const b = bones.indexOf(Math.max(...bones))
    links.push(a, b, first / (first + bones[b]))
  }
  const f = source.index.array
  for (let i = 0; i < f.length; i += 3) {
    const a = ids[f[i]],
      b = ids[f[i + 1]],
      c = ids[f[i + 2]]
    if (a !== b && a !== c && b !== c) faces.push(a, b, c)
  }
  // The barrel length is supplied with each pose. No mesh rebuild on swaps.
  function part(x, y, z, w, h, d) {
    const base = points.length / 3
    const box = new T.BoxGeometry(w, h, d).translate(x, y, z)
    points.push(...box.attributes.position.array)
    for (let i = 0; i < box.attributes.position.count; i++) links.push(15, 15, 1)
    for (const id of box.index.array) faces.push(base + id)
    box.dispose()
  }
  part(0, 0, -0.19, 0.077, 0.108, 0.57)
  part(0, 0, -0.71, 0.044, 0.044, 0.58)
  part(0, -0.073, -0.19, 0.049, 0.143, 0.099)
  part(0, 0.075, -0.22, 0.052, 0.049, 0.19)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('links', new T.Float32BufferAttribute(links, 3))
  geometry.setIndex(faces)
  cached.set(source, geometry)
  return geometry
}

// The same skinned proxy supplies daytime shadows and rainy reflections.
// Each pass has its own culling and instance list.
export const skinPose = `
   vec3 joint(int index,vec3 pos){
      ivec2 uv=ivec2(index*4,gl_InstanceID);
      mat4 m=mat4(texelFetch(bones,uv,0),texelFetch(bones,uv+ivec2(1,0),0),
                  texelFetch(bones,uv+ivec2(2,0),0),texelFetch(bones,uv+ivec2(3,0),0));
      return (m*vec4(pos,1.)).xyz;
   }
   vec3 skinPose(){
      vec3 p=position;
      if(links.x==15.)p.z*=frame.z;
      vec3 world=joint(int(links.x),p);
      if(links.z<.999)world=mix(joint(int(links.y),p),world,links.z);
      return world;
   }
`
export function poseBatch() {
  const geometry = new T.InstancedBufferGeometry()
  geometry.instanceCount = 0
  const matrices = new Float32Array(slots * joints * 16)
  const bones = new T.DataTexture(matrices, joints * 4, slots, T.RGBAFormat, T.FloatType)
  const frames = new T.InstancedBufferAttribute(new Float32Array(slots * 4), 4).setUsage(T.DynamicDrawUsage)
  function write(actor, n) {
    if (!geometry.hasAttribute('links')) {
      const src = shadowBody(actor.contact.shadowSource ?? actor.skin.geometry)
      geometry.setAttribute('position', src.attributes.position)
      geometry.setAttribute('links', src.attributes.links)
      geometry.setAttribute('frame', frames)
      geometry.setIndex(src.index)
    }
    const { skeleton } = actor.skin
    skeleton.update()
    const offset = n * joints * 16
    matrices.set(skeleton.boneMatrices.subarray(0, 15 * 16), offset)
    actor.weapon.matrixWorld.toArray(matrices, offset + 15 * 16)
    const length = Math.max(0.23, -actor.weapon.userData.muzzle - 0.062)
    return length
  }
  return { geometry, bones, frames, write, slots }
}

export function silhouettes(scene) {
  const target = new T.WebGLRenderTarget(tile * cells.x, tile * cells.y, { depthBuffer: false })
  const { geometry, bones, frames, write } = poseBatch()
  const planes = new T.InstancedBufferAttribute(new Float32Array(slots * 3), 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('grade', planes)
  const projection = new T.Vector2()
  const rigScene = new T.Scene()
  rigScene.background = new T.Color(0)
  const eye = new T.Camera()
  const mask = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: {
        bones: { value: bones },
        sun: { value: projection },
        cells: { value: cells },
        span: { value: span },
      },
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
   uniform highp sampler2D bones;
   uniform vec2 sun,cells;
   uniform float span;
   attribute vec4 frame;
   attribute vec3 grade;
   attribute vec3 links;
   varying vec2 local;
   ${skinPose}
   void main(){
      vec3 world=skinPose();
      // Project onto the plane under the actor along the sunlight vector.
      float rise=world.y-dot(grade,vec3(world.xz,1.));
      float fall=max(0.,rise)/max(.1,1.-dot(grade.xy,sun));
      local=(world.xz-sun*fall-frame.xy)/span+.5;
      vec2 cell=vec2(gl_InstanceID%4,gl_InstanceID/4);
      gl_Position=vec4((cell+local)/cells*2.-1.,0.,1.);
   }`,
      fragmentShader: `
    varying vec2 local;
    void main(){
     if(max(abs(local.x-.5),abs(local.y-.5))>.48)discard;
     gl_FragColor=vec4(1.);
    }`,
    }),
  )
  mask.frustumCulled = false
  rigScene.add(mask)
  const ground = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  ground.setAttribute('frame', frames)
  ground.setAttribute('grade', planes)
  const shade = new T.Mesh(
    ground,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { mask: { value: target.texture }, cells: { value: cells }, span: { value: span } },
      vertexShader: `
   uniform vec2 cells;
   uniform float span;
   attribute vec4 frame;
   attribute vec3 grade;
   varying vec2 coord;
   varying float density;
   void main(){
    vec2 cell=vec2(gl_InstanceID%4,gl_InstanceID/4);
    coord=(cell+uv)/cells;
    density=frame.w;
    vec2 center=position.xy*span+frame.xy;
    gl_Position=projectionMatrix*viewMatrix*vec4(center.x,dot(grade,vec3(center,1.))+.004,center.y,1.);
   }`,
      fragmentShader: `
    uniform sampler2D mask;
    varying vec2 coord;
    varying float density;
    void main(){
      vec2 d=vec2(.67)/vec2(textureSize(mask,0));
      float shade=texture2D(mask,coord+d).r+texture2D(mask,coord-d).r
                 +texture2D(mask,coord+vec2(d.x,-d.y)).r+texture2D(mask,coord+vec2(-d.x,d.y)).r;
      gl_FragColor=vec4(.04,.058,.09,shade*.25*density);
    }`,
    }),
  )
  shade.frustumCulled = false
  shade.visible = false
  scene.add(shade)
  let n = 0
  const center = new T.Vector3()
  function add(actor, sun, lit, camera, under) {
    if (n === slots || lit < 0.04 || sun.intensity < 1.2) return
    center.setFromMatrixPosition(actor.rig.matrixWorld)
    const distance = center.distanceTo(camera.position)
    if (distance > 24) return
    const opacity =
      lit *
      (1 - actor.fadeOut) *
      Math.min(0.43, sun.intensity * 0.115) *
      (1 - T.MathUtils.smoothstep(distance, 16, 24))
    projection.set(sun.position.x / sun.position.y, sun.position.z / sun.position.y)
    const floor = floorAt(center.x, center.z, under)
    if (floor) planes.setXYZ(n, floor.gx, floor.gz, topAt(floor, 0, 0))
    else planes.setXYZ(n, 0, 0, 0)
    const length = write(actor, n)
    frames.setXYZW(n++, center.x - 0.9 * projection.x, center.z - 0.9 * projection.y, length, opacity)
  }
  function finish(renderer) {
    shade.visible = n > 0
    mask.geometry.instanceCount = ground.instanceCount = n
    if (n) {
      bones.needsUpdate = frames.needsUpdate = planes.needsUpdate = true
      const saved = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.render(rigScene, eye)
      renderer.setRenderTarget(saved)
    }
    n = 0
  }
  return { add, finish, mask, shade }
}
