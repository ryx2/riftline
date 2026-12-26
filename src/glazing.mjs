import * as T from 'three'
import { finishTile } from './finishes.mjs'

// Both sides reflect the arena panorama. Distances on the intact panels are
// in metres so the seals and ceramic dot frit stay the same size on a bus.
function material(sky) {
  const uniforms = {
    backdrop: { value: sky },
    grain: { value: finishTile() },
    broken: { value: 0 },
    turn: { value: new T.Vector2() },
    exposure: { value: 1 },
  }
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
  attribute vec3 panel;
  varying vec3 info,world;
  varying vec2 st;
  void main(){
   world=position;
   info=panel;
   st=uv;
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }`,
    fragmentShader: `
  #include <common>
  uniform sampler2D backdrop,grain;
  uniform float broken,exposure;
  uniform vec2 turn;
  varying vec3 info,world;
  varying vec2 st;
  float noise1(float n){return fract(sin(n*17.91)*437.45);}
  void main(){
   vec3 n=normalize(cross(dFdx(world),dFdy(world)));
   vec3 ray=normalize(world-cameraPosition);
   vec3 r=reflect(ray,n);
   r.xz=mat2(turn.x,turn.y,-turn.y,turn.x)*r.xz;
   vec3 sky=texture2D(backdrop,equirectUv(r)).rgb*exposure;
   float f=pow(1.-min(1.,abs(dot(ray,n))),3.);
   vec3 color=vec3(.021,.064,.079)+sky*vec3(.62,.89,1.);
   float opacity;
   if(info.z<0.){
    vec3 d=vec3(st,1.-st.x-st.y);
    vec3 edge=d/max(fwidth(d),vec3(.0001));
    float glint=1.-smoothstep(.08,.84,min(edge.x,min(edge.y,edge.z)));
    color+=vec3(.48,.76,.89)*(glint+.37*f);
    opacity=.37+.44*glint+.18*f;
   }else{
    vec2 border=min(st,info.xy-st);
    float edge=min(border.x,border.y);
    float pixel=max(.0001,max(fwidth(st.x),fwidth(st.y)));
    vec3 dirt=texture2D(grain,st*.64).rgb;
    float rim=1.-smoothstep(.016,.115,edge+.043*(dirt.b-.5));
    opacity=.155+.37*f+.18*rim+.12*(dirt.b-.5)+.16*dirt.g;
    color+=vec3(.12,.14,.15)*rim*dirt.r;
    if(mod(floor(broken/exp2(info.z)+.1),2.)>.5){
     // Uneven teeth cling to the seal after the rest of the sheet falls.
     float pos=(border.x<border.y?st.y:st.x)*16.+info.z*41.;
     pos+=border.x<border.y?(st.x<.5?100.:200.):(st.y<.5?300.:400.);
     pos+=noise1(floor(pos*.5))*.32;
     float tooth=mix(noise1(floor(pos)),noise1(floor(pos)+1.),fract(pos));
     float cut=.007+pow(tooth,3.)*(.095+.12*(1.-smoothstep(0.,.33,max(border.x,border.y))));
     cut+=.005*abs(dirt.r-.52);
     if(edge>cut)discard;
     color*=.54;
     color+=vec3(.34,.62,.72)*(1.-smoothstep(.001,.003+pixel,cut-edge));
     opacity=.75;
    }else{
     float holes=length(mod(st+.009,.018)-.009);
     float frit=(1.-smoothstep(.003,.006+pixel*.3,holes))*(1.-smoothstep(.027,.06,edge))*(1.-smoothstep(.009,.028,pixel));
     color=mix(color,vec3(.008,.011,.013),frit);
     opacity+=.72*frit;
     // Three diagonal safety stripes tucked against the upper jamb.
     vec2 corner=vec2(st.x,info.y-st.y);
     float u=corner.x+corner.y*.54-.127;
     if(corner.y>.069&&corner.y<.112&&u>0.&&u<.084&&mod(u,.028)<.017){
      color=vec3(.95,.69,.28);opacity=.85;
     }
    }
    if(edge<.012){color=vec3(.009,.012,.014);opacity=.96;}
   }
   gl_FragColor=vec4(color,opacity);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
  })
}

function point(p, u, v) {
  return new T.Vector3(p.x + (p.side ? 0 : u), p.bottom + v, p.z + (p.side ? u : 0))
}

// A shared, irregular ring joins each spoke to its neighbours. Every
// triangle starts exactly in the pane, including at the four corners.
function fracture(p, index, u, v, sign, mobile, emit) {
  let seed = (index + 1) * 4591 + Math.round((u + v) * 1000)
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const origin = point(p, u, v),
    width = p.width,
    height = p.height
  const normal = new T.Vector3(p.side ? sign : 0, 0, p.side ? 0 : sign)
  const spokes = []
  function edge(x, y, dx, dy, count) {
    for (let i = 0; i < count; i++) {
      const t = (i + (i ? random() * 0.64 - 0.32 : 0)) / count
      const end = point(p, x + t * dx, y + t * dy)
      spokes.push([origin.clone().lerp(end, 0.19 + 0.43 * random()), end])
    }
  }
  const count = mobile ? 7 : 13
  edge(-width / 2, 0, width, 0, count)
  edge(width / 2, 0, 0, height, 4)
  edge(width / 2, height, -width, 0, count)
  edge(-width / 2, height, 0, -height, 4)
  function shard(a, b, c) {
    const center = a
      .clone()
      .add(b)
      .add(c)
      .multiplyScalar(1 / 3)
    const delta = center.clone().sub(origin)
    const force = 1 / (0.55 + delta.length())
    const velocity = delta
      .multiplyScalar(force * (0.75 + random()))
      .addScaledVector(normal, (0.28 + random() * 1.85) * force)
    velocity.y += random() * 1.85 - 0.5
    const axis = new T.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize()
    emit({
      center,
      velocity,
      axis,
      spin: 4 + random() * 21,
      age: 0,
      points: [a, b, c].map((q) => q.clone().sub(center)),
    })
  }
  for (let i = 0; i < spokes.length; i++) {
    const [a, b] = spokes[i],
      [c, d] = spokes[(i + 1) % spokes.length]
    shard(origin, a, c)
    shard(a, b, d)
    shard(a, d, c)
  }
  return origin
}

// One transparent draw per arena. Keep enough slots for two simultaneous
// breaches. Idle windows need no geometry uploads.
export function glazing(arena, panes, mobile) {
  if (!panes.length) return
  const geo = new T.BufferGeometry(),
    mat = material(arena.background)
  const base = panes.length * 6,
    max = mobile ? 132 : 204
  const attribute = (name, size) => {
    const attr = new T.BufferAttribute(new Float32Array((base + max * 3) * size), size)
    geo.setAttribute(name, attr)
    return attr
  }
  const position = attribute('position', 3).setUsage(T.DynamicDrawUsage)
  const uv = attribute('uv', 2),
    panel = attribute('panel', 3)
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  arena.add(mesh)
  panes.forEach((p, i) => {
    const { width: w, height: h } = p
    ;[
      [0, 0],
      [w, 0],
      [w, h],
      [0, 0],
      [w, h],
      [0, h],
    ].forEach(([u, v], j) => {
      const n = i * 6 + j
      point(p, u - w / 2, v).toArray(position.array, n * 3)
      uv.setXY(n, u, v)
      panel.setXYZ(n, w, h, i)
    })
  })
  for (let i = base; i < position.count; i++) {
    panel.setXYZ(i, 0, 0, -1)
    uv.setXY(i, +(i % 3 === 0), +(i % 3 === 1))
  }
  const live = [],
    rot = new T.Quaternion(),
    vertex = new T.Vector3()
  function clear() {
    live.length = 0
    geo.setDrawRange(0, base)
  }
  clear()
  function hit(hits, listener) {
    let closest,
      range = Infinity
    for (const h of hits) {
      if (!Array.isArray(h) || h.length !== 4 || !h.every(Number.isInteger)) continue
      const [i, x, y, sign] = h,
        p = panes[i]
      if (
        !p ||
        Math.abs(x) > p.width * 500 + 0.5 ||
        y < 0 ||
        y > p.height * 1000 + 0.5 ||
        Math.abs(sign) !== 1
      )
        continue
      const spot = fracture(p, i, x / 1000, y / 1000, sign, mobile, (s) => live.push(s))
      const d = Math.hypot(spot.x - listener.x, spot.z - listener.z)
      if (d < range) {
        closest = spot
        range = d
      }
    }
    if (live.length > max) live.splice(0, live.length - max)
    return closest
  }
  function advance(mask, dt, scene) {
    const { turn, exposure, broken } = mat.uniforms,
      angle = scene.backgroundRotation.y
    turn.value.set(Math.cos(angle), Math.sin(angle))
    exposure.value = scene.backgroundIntensity
    broken.value = mask
    if (!live.length) return
    let n = base
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i],
        t = s.age
      s.age += dt
      const y = s.center.y + s.velocity.y * t - 4.905 * t * t
      if (t > 0.92 || y < 0.05) {
        live.splice(i, 1)
        continue
      }
      rot.setFromAxisAngle(s.axis, t * s.spin)
      const size = (0.99 - 0.55 * Math.min(1, t * 3)) * Math.min(1, (0.92 - t) * 6)
      for (const q of s.points) {
        vertex.copy(q).multiplyScalar(size).applyQuaternion(rot).add(s.center).addScaledVector(s.velocity, t)
        vertex.y -= 4.905 * t * t
        vertex.toArray(position.array, n++ * 3)
      }
    }
    position.needsUpdate = true
    geo.setDrawRange(0, n)
  }
  return { hit, advance, clear }
}
