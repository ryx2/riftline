import * as T from 'three'
import { w, d, h, spacing } from './fixtures.mjs'

// Each 50 cm cell stores an impact point, speed and starting phase.
// The asphalt samples the same bytes as the falling streaks, so a ring
// starts where and when a drop hits, including in a slowed replay.
export const size = 96
const driftX = -0.074,
  driftZ = 0.032
export function rainfall(blocks, index, mobile) {
  const data = new Uint8Array(size * size * 4),
    cells = []
  let seed = 731 * index
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  // Follow the wind back to the height of the awning. Skip paths that
  // would come through a canopy, a stall, a roof or a pile of crates.
  const roofs = blocks
    .filter((b) => b.type !== 'wall')
    .map((b) => {
      const stall = b.type === 'stall',
        roof = stall ? 3.2 : b.h + 0.15
      const margin = b.type === 'crate' ? 0.1 : stall ? 0.17 : 0.45
      return {
        x: b.x - roof * driftX,
        z: b.z - roof * driftZ,
        w: b.w / 2 + margin,
        d: b.d * (stall ? 0.61 : 0.5) + margin,
      }
    })
  for (let i = 0; i < size * size; i++) {
    const ix = i % size,
      iz = Math.floor(i / size)
    const dx = 65 + Math.floor(random() * 126),
      dz = 65 + Math.floor(random() * 126)
    const speed = 1 + Math.floor(random() * 255),
      phase = Math.floor(random() * 256)
    const x = (ix + dx / 255) * 0.5 - 24,
      z = (iz + dz / 255) * 0.5 - 24
    if (Math.abs(x) > 21.2 || Math.abs(z) > 16.2) continue
    if (roofs.some((b) => Math.abs(x - b.x) < b.w && Math.abs(z - b.z) < b.d)) continue
    if (mobile && speed < 84) continue
    data.set([dx, dz, speed, phase], i * 4)
    cells.push(ix, iz)
  }
  return { data, cells }
}
const cycle = 'float phase=fract(rainTime*(.78+drop.b*.41)+drop.a);'
export const ripples = `
    vec2 rainSite=(vSite.xz+24.)*2.;
    vec4 drop=texture2D(rainMap,(floor(rainSite)+.5)/${size}.);
    ${cycle}
    vec2 delta=fract(rainSite)-drop.rg;
    float age=phase*2.9;
    float radius=length(delta);
    float ring=radius-age*.21;
    float ripple=(1.-smoothstep(.001,.021,abs(ring)))-.54*(1.-smoothstep(.0,.018,abs(ring+.035)));
    float life=(1.-smoothstep(.15,1.,age))*step(.001,drop.b);
    offset+=ripple*delta*.124*life*water;
`

export function shower(root, blocks, index, mobile, time, viewport) {
  const { data, cells } = rainfall(blocks, index, mobile)
  const rainMap = new T.DataTexture(data, size, size)
  rainMap.needsUpdate = true
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3))
  geo.setAttribute('cell', new T.InstancedBufferAttribute(new Uint8Array(cells), 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.instanceCount = cells.length / 2
  const fixtures = { value: null }
  const mat = new T.ShaderMaterial({
    uniforms: { rainMap: { value: rainMap }, rainTime: time, viewport: { value: viewport }, fixtures },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec2 cell;
      uniform sampler2D rainMap;
      uniform highp sampler3D fixtures;
      uniform vec2 viewport;
      uniform float rainTime;
      varying vec2 edge;
      varying vec4 reflection;
      void main(){
        vec4 drop=texture2D(rainMap,(cell+.5)/${size}.);
        ${cycle}
        vec2 strike=(cell+drop.rg)*.5-24.;
        float rise=phase/.066;
        float y=phase<.066?.006+.24*rise*(1.-rise):8.*(1.-phase);
        vec3 wind=vec3(${driftX},1.,${driftZ});
        vec3 world=vec3(strike.x,0.,strike.y)+wind*y;
        vec4 at=viewMatrix*vec4(world,1.);
        float dist=length(at.xyz);
        float fade=smoothstep(.6,2.,dist)*(1.-smoothstep(12.,22.,dist))*(1.-smoothstep(6.,7.45,y));
        if(at.z>-.25||fade<=0.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        vec3 lamp=texture(fixtures,world.xzy/vec3(${w * spacing},${d * spacing},${h * spacing})+vec3(.5,.5,0.)).rgb;
        vec3 tint=vec3(.24,.37,.58)+lamp*lamp*2.85;
        vec3 dir=mat3(viewMatrix)*wind;
        vec2 axis=dir.xy-dir.z*at.xy/at.z;
        vec2 side=vec2(axis.y,-axis.x)/max(.01,length(axis));
        float pixel=-at.z*2./(projectionMatrix[1][1]*viewport.y);
        float width=max(.0037,pixel*.93);
        float span=.085+.106*drop.b;
        if(phase<.066){
          span=.017;
          width*=1.45;
          at.x+=rise*(drop.r-.5)*.22;
        }
        at.xyz+=dir*span*position.y;
        at.xy+=side*width*position.x;
        gl_Position=projectionMatrix*at;
        reflection=vec4(tint,fade*(.12+.12*drop.b)*min(1.,.009/width));
        edge=position.xy;
      }`,
    fragmentShader: `
      varying vec2 edge;
      varying vec4 reflection;
      void main(){
        float mask=(1.-abs(edge.x))*(1.-edge.y*edge.y);
        gl_FragColor=vec4(reflection.rgb,reflection.a*mask);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Rain'
  mesh.frustumCulled = false
  mesh.onBeforeRender = () => {
    fixtures.value = root.userData.fixtures
  }
  root.add(mesh)
  return rainMap
}
