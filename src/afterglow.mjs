import * as T from 'three'
import { PERIOD, target, zoneColor } from './relay.mjs'

// Reserve negative red values in the club's instanced light buffer for
// the three moving parts. Other fixtures carry their normal RGB values.
// The street reflection and the main camera share one vertex shader.
const mirror = -1,
  meter = -2,
  crown = -3
export function bandLight(row) {
  return new T.Color().setRGB(crown, row, 0)
}

// Fixed apertures hang under the two inner trusses. The moving mirrors
// project down the clear lane between the sound desks.
const count = 6
const height = 3.06
const cyan = 0x3ddcff,
  rose = 0xff3673,
  violet = 0x935cff
export function stageLighting() {
  const rig = [],
    colors = []
  for (const s of [-1, 1]) {
    for (const j of [-1, 0, 1]) {
      rig.push(new T.Vector4(s * (j ? 1.92 : 2), j * 1.75, 0, 0))
      colors.push(new T.Color(j === 0 ? violet : j * s === 1 ? cyan : rose))
    }
  }
  const uniforms = { stageRays: { value: rig }, stageTints: { value: colors } }
  const spin = { value: new T.Vector2() }
  const clock = { value: 0 }
  const tint = new T.Color()
  const control = { value: new T.Vector4() }
  function update(time, relay, team) {
    clock.value = time
    const zone = relay && target(relay)
    if (zone && zone.x === 0 && zone.z === 0) {
      tint.set(zoneColor(relay.owner, team))
      control.value.set(tint.r, tint.g, tint.b, Math.ceil(relay.remaining))
    } else control.value.set(0, 0, 0, -1)
    spin.value.set(Math.cos(time * 0.42), Math.sin(time * 0.42))
    const phase = time * 0.78
    for (let i = 0; i < count; i++) {
      const p = rig[i]
      const side = Math.sign(p.x),
        row = Math.sign(p.y)
      p.z = side * (-0.64 + 1.04 * Math.sin(phase + row * 1.57))
      p.w = row
        ? row * (1.82 + 1.28 * Math.cos(phase * 0.83 + side * row * 1.63))
        : side * 2.97 * Math.sin(phase * 0.64)
    }
  }
  update(0)
  function spill(pos, y, color) {
    if (Math.abs(pos.x) > 3 || Math.abs(pos.z) > 4.4) return
    const t = 1 - y / height
    for (let i = 0; i < count; i++) {
      const p = rig[i]
      const dx = pos.x - p.x - t * (p.z - p.x),
        dz = pos.z - p.y - t * (p.w - p.y)
      const f = Math.max(0, 1 - (dx * dx + dz * dz) / (0.36 + t * 0.95))
      if (f > 0) {
        const c = colors[i],
          v = f * f * 0.78
        color.r += v * c.r
        color.g += v * c.g
        color.b += v * c.b
      }
    }
  }
  // The light shafts share the street's additive halo draw. Each plane
  // rotates about the beam axis, keeping both endpoints in world space.
  function shafts(add) {
    for (let i = 0; i < count; i++) {
      const p = rig[i]
      add(p.x, height, p.y, 1.35, colors[i], 0.85)
      add(p.x, height, p.y, 1, colors[i], 1, i + 1)
    }
  }
  function shader(s) {
    s.uniforms.stageRays = uniforms.stageRays
    s.vertexShader =
      `
      attribute float stageIndex;
      uniform vec4 stageRays[${count}];
      varying vec3 hazeCoord;
    ` +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec3 origin=instanceMatrix[3].xyz;
      vec4 mvPosition=modelViewMatrix*vec4(origin,1.);
      hazeCoord=vec3(0.);
      if(stageIndex>0.){
        vec4 ray=stageRays[int(stageIndex)-1];
        vec3 axis=vec3(ray.z,0.,ray.w)-origin;
        vec3 across=cross(axis,cameraPosition-origin);
        float span=max(.00001,length(across));
        float f=uv.y;
        vec3 site=origin+axis*f+across/span*(uv.x-.5)*(.21+1.42*f);
        mvPosition=modelViewMatrix*vec4(site,1.);
        hazeCoord=vec3((uv.x-.5)*2.,f,.001+smoothstep(.6,3.,span));
      }else{
        mvPosition.xy+=position.xy*instanceMatrix[0].x;
      }
      gl_Position=projectionMatrix*mvPosition;
    `,
      )
    s.fragmentShader =
      'varying vec3 hazeCoord;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      if(hazeCoord.z>0.){
        float u=abs(hazeCoord.x),t=hazeCoord.y;
        float edge=1.-smoothstep(.4,1.,u);
        float core=1.-smoothstep(.0,.21,u);
        float fade=(.12+.53*exp(-t*6.))*(1.-smoothstep(.83,1.,t));
        diffuseColor.a*=hazeCoord.z*fade*(edge*.72+core*.28);
      }else{
        #include <map_fragment>
      }
    `,
      )
  }
  return { rig, colors, uniforms, update, spill, shafts, shader, spin, clock, control }
}

export const stageUniforms = `
  uniform vec4 clubControl;
  uniform vec4 stageRays[${count}];
  uniform vec3 stageTints[${count}];
`
export const stageFloor = `
  // Project the lens pattern onto the floor. Oblique spots spread
  // longitudinally. The lamp and floor share the same target coordinates.
  for(int j=0;j<${count};j++){
    vec4 ray=stageRays[j];
    vec2 axis=ray.zw-ray.xy;
    vec2 delta=local-ray.zw;
    float along=dot(delta,axis);
    float d2=dot(delta,delta)-along*along/(dot(axis,axis)+${height * height});
    float core=1.-smoothstep(.06,.37,d2);
    float rim=1.-smoothstep(.015,.095,abs(.31-d2));
    outgoingLight+=stageTints[j]*(.20*core+.18*rim+.16*max(0.,1.-d2))*(1.-seam*.61);
  }
`

// All fittings use existing instanced geometry. No dynamic shadow cameras.
export function soundStage({ arena, metal, detail, luminous, pipe, haze, lamp, sign }) {
  const dark = 0x151622,
    steel = 0x767988,
    black = 0x090914
  const bright = (c) => new T.Color(c).multiplyScalar(3.1)
  const stage = arena.userData.stage
  stage.shafts(haze)
  for (const [i, p] of stage.rig.entries()) {
    const x = p.x,
      z = p.y
    detail(x, 3.65, z, 0.081, 0.55, 0.081, steel, pipe)
    detail(x, 3.35, z, 0.42, 0.37, 0.42, dark, pipe)
    detail(x, 3.18, z, 0.37, 0.09, 0.37, steel, pipe)
    detail(x, 3.126, z, 0.326, 0.048, 0.326, black, pipe)
    luminous(x, 3.087, z, 0.215, 0.039, 0.215, bright(stage.colors[i]))
    for (const s of [-1, 1]) metal(x + s * 0.236, 3.416, z, 0.052, 0.426, 0.125, steel)
  }

  for (const s of [-1, 1]) {
    const tint = s === 1 ? rose : cyan
    // Stacked two-way cabinets facing in from the end walls.
    const bay = -3.22 * s
    metal(6.763 * s, 1.977, bay, 0.226, 3.934, 2.52, black)
    for (let i = 0; i < 3; i++) {
      const y = 1.057 + i * 1.05
      sign.wide(3, 6.639 * s, y, bay, 2.473, 1.034, (-s * Math.PI) / 2, 0.93)
      for (const j of [-1, 0, 1]) {
        metal(6.625 * s, y, bay + j * 1.239, 0.065, 1.017, 0.041, steel)
        for (const k of [-1, 1]) metal(6.593 * s, y + k * 0.424, bay + j * 1.239, 0.03, 0.087, 0.088, dark)
      }
      for (const t of [-1, 1]) {
        metal(6.625 * s, y + 0.512 * t, bay, 0.082, 0.042, 2.53, steel)
        luminous(6.586 * s, y + 0.351, bay - 0.994 * t, 0.032, 0.026, 0.09, bright(tint))
      }
    }
    lamp(6.12 * s, 3.68, bay, tint, 1.68, 4)
    lamp(6.2 * s, 0.56, bay, tint, 1.42, 3.1)
    luminous(6.606 * s, 0.33, bay, 0.075, 0.049, 2.51, bright(tint))
    // Steel braces with cable trays and a backlit face in front of the stack.
    metal(6.71 * s, 3.955, -3.22 * s, 0.42, 0.38, 2.93, black)
    luminous(6.48 * s, 3.78, -3.22 * s, 0.045, 0.063, 2.85, bright(tint))
    for (let k = -7; k <= 7; k++) {
      metal(6.464 * s, 3.98, (-3.22 + k * 0.18) * s, 0.092, 0.243, 0.066, steel)
    }
    // Two decks, a channel mixer and strips of level indicators. Keep the
    // equipment low enough to preserve the standing sightline.
    const x = 3.4 * s,
      z = -1.25 * s
    const at = (u, y, v) => [x + s * u, y, z + s * v]
    metal(...at(0, 1.103, 0), 1.163, 0.097, 3.54, dark)
    // Raised flight-case rails enclose the platters at the cover height.
    for (const j of [-1, 1]) {
      metal(...at(j * 0.602, 1.183, 0), 0.045, 0.234, 3.7, steel)
      metal(...at(j * 0.602, 1.188, 0), 0.047, 0.157, 3.7, black)
      metal(...at(0, 1.183, j * 1.815), 1.18, 0.234, 0.07, dark)
      metal(...at(0, 1.266, j * 1.82), 1.18, 0.043, 0.074, steel)
      for (const k of [-1, 1]) metal(...at(0.42 * k, 1.156, j * 1.846), 0.065, 0.146, 0.044, steel)
    }
    for (const j of [-1, 1]) {
      const v = j * 1.12
      detail(...at(0, 1.183, v), 0.904, 0.073, 0.904, black, pipe)
      detail(...at(0, 1.218, v), 0.82, 0.039, 0.82, steel, pipe)
      detail(...at(0, 1.241, v), 0.765, 0.021, 0.765, black, pipe)
      detail(...at(0, 1.262, v), 0.285, 0.017, 0.285, tint, pipe)
      detail(...at(0, 1.283, v), 0.033, 0.033, 0.033, steel, pipe)
      for (let k = 0; k < 5; k++)
        luminous(
          ...at(0.526, 1.163, v - 0.304 + 0.145 * k),
          0.066,
          0.018,
          0.071,
          bright(k < 3 ? tint : 0xffc456),
        )
      metal(...at(-0.466, 1.204, v + 0.11), 0.04, 0.088, 0.495, steel)
      luminous(...at(-0.416, 1.178, v + 0.443), 0.138, 0.052, 0.058, bright(0x65ceff))
    }
    for (let j = -4; j <= 4; j++) {
      const v = j * 0.11
      metal(...at(0.133, 1.158, v), 0.47, 0.02, 0.032, steel)
      metal(...at(0.115 + Math.sin(j * 4) * 0.162, 1.191, v), 0.064, 0.054, 0.085, 0xcfcac0)
      for (let i = 0; i < 3; i++)
        detail(...at(-0.212 - 0.132 * i, 1.182, v), 0.064, 0.076, 0.064, i === 1 ? steel : black, pipe)
      luminous(...at(0.467, 1.178, v), 0.076, 0.027, 0.075, bright(j % 3 ? tint : 0x80efff))
    }
    for (const t of [-1, 1]) {
      // Count down left to right from either face. Every fifth bar is
      // taller, making the last few seconds readable across the room.
      for (let k = 0; k < PERIOD; k++) {
        const v = ((k + 0.5) / PERIOD - 0.5) * 3.34
        const second = t === -1 ? k + 1 : PERIOD - k
        const tag = new T.Color().setRGB(meter, second, s)
        luminous(...at(0.668 * t, 0.702, v), 0.021, 0.6, 0.061, tag)
      }
    }
    lamp(x, 1.59, z, tint, 1.44, 2.74)
  }
}

// Build the globe from inward-overlapping mirror tiles. Rotate the tiles
// and evaluate their reflections once per vertex, in the same draw as the
// neon tubes. The wet street mirror shares the clock and geometry.
export function mirrorBall({ stage, bright, luminous, metal, pipe, mobile }) {
  const center = 3.51,
    r = 0.72,
    rows = mobile ? 27 : 38
  const normal = new T.Euler(0, 0, 0, 'YXZ')
  const rotation = new T.Euler()
  const size = 2 * r * Math.tan((0.5 * Math.PI) / rows)
  const marker = new T.Color().setRGB(mirror, 0, 0)
  metal(0, 4.415, 0, 0.086, 0.48, 0.086, 0x191a25, pipe)
  for (let j = 0; j < rows; j++) {
    const a = ((j + 0.5) / rows - 0.5) * Math.PI
    const around = Math.max(8, Math.round(2 * rows * Math.cos(a)))
    for (let k = 0; k < around; k++) {
      const b = (2 * Math.PI * k) / around
      normal.set(-a, b, 0, 'YXZ')
      rotation.setFromQuaternion(new T.Quaternion().setFromEuler(normal))
      const radius = r * Math.cos(a)
      luminous(
        radius * Math.sin(b),
        center + r * Math.sin(a),
        radius * Math.cos(b),
        2 * radius * Math.tan(Math.PI / around),
        size,
        0.014,
        marker,
        undefined,
        rotation.x,
        rotation.y,
        rotation.z,
      )
    }
  }

  bright.customProgramCacheKey = () => 'club-mirrors'
  bright.onBeforeCompile = (shader) => {
    shader.uniforms.spin = stage.spin
    shader.uniforms.clubClock = stage.clock
    shader.uniforms.clubControl = stage.control
    shader.vertexShader =
      'uniform vec2 spin;uniform float clubClock;uniform vec4 clubControl;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 point=instanceMatrix*vec4(transformed,1.);
      vec3 facet=instanceMatrix[3].xyz;
      bool taking=clubControl.w>=0.;
      if(instanceColor.r==${meter}.){
        float k=instanceColor.g;
        float ratio;
        if(taking){
          float live=step(k,clubControl.w);
          ratio=mix(.065,mod(k,5.)==0.?1.:.68,live);
          vColor.xyz=clubControl.rgb*mix(.09,1.32,live);
        }else{
          float phase=k*1.47+instanceColor.b;
          ratio=.55+.36*sin(phase+clubClock*3.4)*cos(k*.42-clubClock*1.94);
          vColor.xyz=instanceColor.b>0.?vec3(2.5,.069,.36):vec3(.043,1.52,2.41);
        }
        point.y=.402+(point.y-.402)*ratio;
      }else if(instanceColor.r==${crown}.){
        float band=instanceColor.g;
        vec3 original=band==0.?vec3(2.95,.053,.444):band==1.?vec3(3.,.788,.035):vec3(.279,2.59,3.);
        vColor.xyz=taking?clubControl.rgb*(1.48-.28*band):original;
      }else if(instanceColor.r==${mirror}.){
        mat2 turn=mat2(spin.x,spin.y,-spin.y,spin.x);
        // Taper each row to the latitude above and below its centre.
        float y=facet.y-${center};
        vec3 topOffset=instanceMatrix[1].xyz*transformed.y;
        float scaleX=1.-y*topOffset.y/max(.00001,dot(facet.xz,facet.xz));
        point.xyz+=instanceMatrix[0].xyz*transformed.x*(scaleX-1.);
        point.xz=turn*point.xz;
        facet.xz=turn*facet.xz;
        vec3 n=normalize(facet-vec3(0.,${center},0.));
        vec3 viewer=cameraPosition*vec3(1.,modelMatrix[1].y,1.);
        // Slightly mismatched tiles break a reflected band into glints.
        n=normalize(n+.062*sin(instanceMatrix[3].xyz*vec3(95.,32.,188.)+n.zxy*34.));
        vec3 ray=reflect(normalize(facet-viewer),n);
        float rim=1.-abs(dot(n,normalize(facet-viewer)));
        vec3 base=vec3(.016,.017,.039)+rim*vec3(.12,.134,.22);
        float red=1.-smoothstep(.01,.082,abs(ray.y-.12));
        float ice=1.-smoothstep(.012,.096,abs(ray.y+.16));
        float line=1.-smoothstep(.0,.076,abs(ray.z));
        vec3 bulbs=vec3(2.2,.085,.52)*red+vec3(.095,1.32,2.42)*ice;
        bulbs+=vec3(1.32,.76,.38)*line;
        float sparkle=max(0.,dot(ray,normalize(vec3(.68,-.18,.62))));
        sparkle=max(sparkle,dot(ray,normalize(vec3(-.72,.2,-.6))));
        vColor.xyz=(base+bulbs+vec3(7.)*pow(sparkle,48.))*(normal.z>.9?1.:.08);
      }
      vec4 mvPosition=modelViewMatrix*point;
      gl_Position=projectionMatrix*mvPosition;
    `,
      )
  }
}
