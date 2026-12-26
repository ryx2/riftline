import * as T from 'three'
import { finishTile } from './finishes.mjs'

const brass = 0xe0ab5c,
  dark = 0x593b23,
  glaze = 0x236768,
  stone = 0xe2c599
const drum = new T.CylinderGeometry(0.5, 0.5, 1, 48)
const frieze = new T.CylinderGeometry(0.5, 0.5, 1, 64, 1, true)
const ring = new T.TorusGeometry(1, 0.032, 8, 80)
const sun = new T.SphereGeometry(0.5, 32, 20)
const lip = new T.TorusGeometry(1, 0.044, 8, 64)
const pool = new T.CircleGeometry(1.57, 64)
const half = Math.PI / 2

// Bands of glazed ceramic. Inset eight-pointed stars, a fine grid of
// tesserae and salt washed down from the stone coping above them.
function mosaic() {
  const m = new T.MeshStandardMaterial({ roughness: 0.31, metalness: 0.08 })
  m.customProgramCacheKey = () => 'court-mosaic'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.fleck = { value: finishTile() }
    shader.vertexShader =
      'varying vec2 course;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    course=uv;
   `,
      )
    shader.fragmentShader =
      'varying vec2 course;uniform sampler2D fleck;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec2 plane=vec2(course.x*20.,course.y);
    vec4 dust=texture2D(fleck,plane*.35);
    vec2 cell=fract(plane)-.5;
    vec2 a=abs(cell);
    vec2 b=abs(vec2(cell.x+cell.y,cell.x-cell.y)*.7071);
    float star=min(max(a.x,a.y),max(b.x,b.y));
    float stripe=step(.408,a.y);
    float aa=min(.08,fwidth(plane).x+fwidth(plane).y)*.42;
    float inlay=1.-smoothstep(.017,.019+aa,abs(star-.264));
    float core=1.-smoothstep(.2,.2+aa,star);
    vec3 tile=mix(vec3(.008,.067,.118),vec3(.018,.235,.217),core+stripe);
    tile=mix(tile,vec3(.83,.61,.29),max(inlay,1.-smoothstep(.071,.072+aa,star)));
    vec2 seam=abs(fract(plane*12.+.5)-.5);
    float mortar=(1.-smoothstep(.008,.077,min(seam.x,seam.y)))*(1.-smoothstep(.016,.092,aa));
    float age=texture2D(fleck,plane*vec2(.26,.031)).b;
    tile=mix(tile,vec3(.31,.245,.156),.48*mortar+smoothstep(.57,.85,age+.18*(dust.r-.5))*.52);
    diffuseColor.rgb*=tile*(.43+dust.r*.85+dust.b*.29);
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    roughnessFactor+=mortar*.39+age*.25;
   `,
        )
  }
  return m
}

function sundial({ x, z, w }, wall, metal, ceramic, alloy) {
  const band = (y, t, r, c, draw = wall) => draw(x, y, z, r, t, r, c, drum)
  band(1.55, 3.1, w, stone)
  band(0.15, 0.3, w + 0.19, 0xa57b4d)
  for (const y of [0.64, 2.55]) {
    ceramic(x, y, z, w + 0.07, 0.645, w + 0.07, 0xffffff, frieze)
    for (const s of [-1, 1]) {
      band(y + s * 0.356, 0.075, w + 0.132, glaze)
      band(y + s * 0.407, 0.042, w + 0.17, brass, metal)
    }
  }
  // Slim ribs divide the plaster panels below the dial.
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    wall(
      x + (Math.sin(a) * w) / 2,
      1.59,
      z + (Math.cos(a) * w) / 2,
      0.154,
      1.08,
      0.085,
      0xc09b65,
      undefined,
      0,
      a,
    )
  }
  band(3.06, 0.169, w + 0.25, stone)
  band(3.21, 0.137, 3.28, glaze)
  band(3.34, 0.15, 1.88, dark, metal)
  band(3.46, 0.105, 1.39, brass, metal)
  // Concentric meridians and an inclined ecliptic with radial index ticks.
  const y = 4.94
  for (const [r, rx, ry] of [
    [1.53, 0.17, 0],
    [1.41, -0.3, 1.3],
    [1.27, 1.19, 0.18],
    [0.79, 0.9, -0.53],
  ]) {
    alloy(x, y, z, r, r, r, brass, ring, rx, ry)
  }
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36,
      r = 1.48,
      s = Math.sin(a),
      c = Math.cos(a)
    const large = i % 6 === 0
    alloy(
      x + c * r,
      y + s * r * Math.cos(0.17),
      z + s * r * Math.sin(0.17),
      large ? 0.24 : 0.104,
      large ? 0.05 : 0.025,
      0.069,
      large ? brass : dark,
      undefined,
      0.17,
      0,
      a,
    )
  }
  metal(x, y, z, 0.078, 4.16, 0.078, dark, drum, 0.51, 0, 0.79)
  alloy(x, y, z, 0.94, 0.94, 0.94, brass, sun)
  alloy(x, y, z, 0.468, 0.468, 0.468, dark, lip, 1.11, 0.3)
}

// One sheet and four low, ballistic streams. The spray hits the sheet
// just inside the rim. Fold the four landing points onto one ripple field.
const path = new T.QuadraticBezierCurve3(
  new T.Vector3(0, 1.17, 0.085),
  new T.Vector3(0, 1.76, 0.6),
  new T.Vector3(0, 0.987, 1.115),
)
const arc = new T.TubeGeometry(path, 40, 0.019, 7, false)
pool.userData.pool = true
// Separate the translucent streams from the opaque, reflective pool so
// neither a shadow bake nor a bullet can mistake a jet for solid cover.
function spray(clock) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { waveTime: clock, grain: { value: finishTile() } },
    vertexShader: `
     uniform float waveTime;
     varying vec2 st;
     varying vec3 n,eye;
     void main(){
       st=uv;
       float t=uv.x*48.-waveTime*23.;
       vec3 pos=position+normal*(.004*sin(t)+.002*cos(t*2.4));
       vec4 v=modelViewMatrix*instanceMatrix*vec4(pos,1.);
       n=normalMatrix*mat3(instanceMatrix)*normal;
       eye=-v.xyz;
       gl_Position=projectionMatrix*v;
     }`,
    fragmentShader: `
     varying vec2 st;
     varying vec3 n,eye;
     uniform sampler2D grain;
     uniform float waveTime;
     void main(){
       vec2 p=vec2(st.x*3.1-waveTime*2.7,st.y);
       float bubble=texture2D(grain,p).b;
       float rim=1.-clamp(dot(normalize(n),normalize(eye)),0.,1.);
       float white=smoothstep(.56,.79,bubble)*.7+.85*rim*rim;
       gl_FragColor=vec4(mix(vec3(.14,.42,.5),vec3(2.8,3.,3.2),white),min(.95,.25+white+.39*bubble));
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
  })
}
function water(clock, splash) {
  const m = new T.MeshStandardMaterial({ roughness: 0.137, metalness: 0.28 })
  m.customProgramCacheKey = () => 'fountain'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: finishTile() }
    shader.uniforms.waveTime = clock
    shader.uniforms.waterHit = { value: splash }
    shader.vertexShader =
      'varying vec3 stream;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     #include <begin_vertex>
     stream=position;
   `,
      )
    shader.fragmentShader =
      'varying vec3 stream;uniform sampler2D grain;uniform float waveTime;uniform vec3 waterHit;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec2 p=stream.xy;
    float t=waveTime;
    float chop=texture2D(grain,p*.58+vec2(-.23,.072)*t).b;
    float swell=texture2D(grain,p*.91+vec2(.1,-.14)*t+chop*.29).b;
    vec2 spot=abs(p)-step(abs(p.yx),abs(p.xy))*1.09;
    float d=length(spot);
    float wave=sin(36.*d-11.*t+chop*2.);
    float foam=(1.-smoothstep(.02,.228,d))*smoothstep(.32,.65,swell)*.91;
    float ring=wave*(1.-smoothstep(.02,.72,d));
    float age=waveTime-waterHit.z;
    vec2 offset=p-waterHit.xy;
    float front=length(offset)-age*1.33;
    float pulse=exp(-abs(front)*9.)*(1.-smoothstep(.22,1.13,age))*step(0.,age);
    foam+=pulse*(.46+.19*chop);
    float caustic=smoothstep(.77,.985,1.-abs(swell-.48)*7.);
    vec3 blue=mix(vec3(.006,.076,.086),vec3(.027,.21,.182),swell+.35*ring);
    blue*=1.-smoothstep(1.23,1.65,length(p));
    diffuseColor.rgb=blue+foam*.75+caustic*.039;
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     #include <normal_fragment_maps>
       vec2 twist=vec2(chop-.5,swell-.5)*.52+spot/max(d,.02)*sign(p)*ring*.21;
       twist+=offset/max(.01,length(offset))*.47*cos(59.*front)*pulse;
       normal=normalize(normal+mat3(viewMatrix)*vec3(twist.x,0.,-twist.y));
   `,
        )
  }
  return m
}

function fountain({ x, z, w }, wall, metal, ceramic, liquid, jets) {
  wall(x, 0.46, z, w, 0.92, w, stone, drum)
  ceramic(x, 0.54, z, w + 0.028, 0.617, w + 0.028, 0xffffff, frieze)
  for (const y of [0.18, 0.893]) metal(x, y, z, w + 0.081, 0.099, w + 0.081, brass, drum)
  wall(x, 0.977, z, w + 0.085, 0.074, w + 0.085, glaze, drum)
  liquid(x, 1.029, z, 1, 1, 1, 0xffffff, pool, -half)
  for (let i = 0; i < 4; i++) jets(x, 0, z, 1, 1, 1, 0xffffff, arc, 0, i * half)
  metal(x, 1.103, z, 0.265, 0.16, 0.265, brass, drum)
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20
    wall(
      x + Math.sin(a) * 1.67,
      1.09,
      z + Math.cos(a) * 1.67,
      0.253,
      0.18,
      0.248,
      i % 5 === 0 ? glaze : stone,
      undefined,
      0,
      a,
    )
  }
}

export function court(root, index, blocks, pack, wall, metal) {
  const tile = mosaic()
  const clock = { value: 0 }
  const splash = new T.Vector3(0, 0, -1e5)
  const finish =
    index === 9 ? new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.79 }) : water(clock, splash)
  root.userData.surfaces.push(tile, finish)
  const ceramic = pack(root, true, tile)
  const detail = pack(root, index === 9, finish)
  const piece = blocks.find((o) => o.type === 'tower' && o.w > 1)
  if (index === 9) sundial(piece, wall, metal, ceramic, detail)
  else {
    root.userData.sceneryTime = clock
    root.userData.splash = (hit) => {
      if (hit) splash.set(hit.x - piece.x, piece.z - hit.z, clock.value)
      else splash.z = -1e5
    }
    const streams = spray(clock)
    root.userData.surfaces.push(streams)
    const jets = pack(root, false, streams)
    fountain(piece, wall, metal, ceramic, detail, jets)
    jets.end()
  }
  ceramic.end()
  detail.end()
}
