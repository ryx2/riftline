import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Points,
  ShaderMaterial,
} from 'three'

const dark = 0x252a29,
  amber = 0xe09727,
  silver = 0xa8aba3,
  red = 0xa33921
const half = Math.PI / 2
const sides = [-1, 1]

// The entire load travels on one transform, always clear of the standing lane.
function carriage(root, pack, surfaces, timber, trunk, log) {
  const trolley = new Group()
  trolley.name = 'Timberline carriage'
  root.add(trolley)
  const metal = pack(trolley, false, surfaces.steel)
  const logs = pack(trolley, false, timber)
  metal(0, 0, 0, 3.82, 0.24, 0.44, amber)
  metal(0, -0.16, 0, 3.6, 0.12, 0.28, dark)
  for (const s of sides) {
    const x = 1.38 * s
    metal(x, 0.12, 0, 0.56, 0.34, 0.84, dark)
    for (const side of sides) {
      metal(x, 0.19, side * 0.38, 0.34, 0.11, 0.34, amber, log, half)
      metal(x, 0.19, side * 0.442, 0.14, 0.024, 0.14, silver, log, half)
      metal(x, -0.67, side * 0.41, 0.108, 1.36, 0.044, amber)
      metal(x, -0.44, side * 0.417, 0.145, 0.16, 0.056, dark)
      metal(x, -0.44, side * 0.417, 0.119, 0.093, 0.061, silver)
    }
    metal(x, -1.33, 0, 0.123, 0.07, 0.87, amber)
    logs(s * 0.062, -1.1, s * 0.199, 0.403, 4.88 + s * 0.23, 0.4, 0xffebcf, trunk, 0, 0, half)
  }
  logs(-0.18, -0.76, 0, 0.4, 4.94, 0.4, 0xe4c9ab, trunk, 0, 0, half)
  metal.end()
  logs.end()
  root.userData.lift = (time) => {
    const phase = time * 0.42
    trolley.position.set(2.96 * Math.sin(phase), 4.19, 0)
    trolley.rotation.z = -0.017 * Math.sin(phase)
  }
  root.userData.lift(0)
}

export function logYard(root, pack, surfaces, timber, trunk, wood, steel, log) {
  carriage(root, pack, surfaces, timber, trunk, log)
  sawdust(root)
  const lamp = (x, y, z, w, h, d, tint) => steel(x, y, z, w, h, d, tint, undefined, 0, 0, 0, false)
  // A vented ridge monitor breaks up the long roof line.
  wood(0, 6.42, 0, 8.85, 0.96, 1.84, 0x4b3021)
  steel(0, 6.96, 0, 9.32, 0.18, 2.28, 0x467472)
  steel(0, 4.52, 0, 13, 0.31, 0.21, dark)
  for (const y of [4.38, 4.68]) steel(0, y, 0, 13, 0.056, 0.47, amber)
  for (const s of sides) {
    for (let i = 0; i < 5; i++)
      steel(0, 6.13 + i * 0.16, s * 0.94, 8.82, 0.071, 0.18, 0x7e8680, undefined, 0.48 * s)
    for (let x = -4.35; x < 4.4; x += 1.45) wood(x, 6.43, s * 1.02, 0.11, 0.95, 0.12, 0x563927)
    for (let x = -5; x <= 5; x += 2) {
      wood(x, 4.12, s * 3.62, 0.17, 1.41, 0.18, 0x996d43, undefined, 0, 0, -0.81)
      wood(x, 4.12, s * 3.62, 0.17, 1.41, 0.18, 0x815236, undefined, 0, 0, 0.81)
    }
    wood(0, 3.65, s * 3.62, 12.24, 0.21, 0.23, 0x875a37)
    // Large enamel bay number, bolt heads and diagonal warning stripes.
    const z = s * 3.81
    steel(0, 4.19, z, 3.6, 1.19, 0.11, dark)
    steel(0, 4.19, z + s * 0.07, 3.48, 1.08, 0.054, red)
    for (const edge of sides) {
      for (let i = 0; i < 3; i++)
        steel(
          s * edge * (0.86 + 0.32 * i),
          4.19,
          z + s * 0.105,
          0.13,
          0.73,
          0.036,
          amber,
          undefined,
          0,
          0,
          -s * 0.41,
        )
      for (const q of sides)
        steel(q * 1.67, 4.19 + edge * 0.46, z + s * 0.11, 0.055, 0.028, 0.055, silver, log, half)
    }
    const digit = (x, y, w, h) => lamp(x * s, 4.19 + y, z + 0.115 * s, w, h, 0.045, 0xffe2b5)
    digit(-0.29, 0, 0.125, 0.76)
    digit(-0.37, 0.32, 0.15, 0.12)
    for (const y of [-0.32, 0, 0.32]) digit(0.18, y, 0.43, 0.12)
    digit(0.02, 0, 0.115, 0.73)
    digit(0.34, -0.17, 0.115, 0.37)
    // The baked lights also illuminate passing operators and first-person arms.
    for (const x of [-3, 3]) {
      const lz = s * 1.86
      for (const q of sides) steel(x + q * 0.58, 4.55, lz, 0.025, 1.53, 0.025, dark)
      steel(x, 3.78, lz, 1.94, 0.17, 0.37, dark)
      lamp(x, 3.668, lz, 1.78, 0.07, 0.23, 0xffebbd)
      root.userData.lamps?.push([x, 3.51, lz, 0xffc381, 6.8, 6.35])
    }
    // Flanged exhaust risers and rain caps at opposite gable ends.
    const px = s * 5.43
    steel(px, 6.62, s * 1.28, 0.64, 2.42, 0.64, 0x765b4c, log)
    for (const y of [5.9, 6.2, 7.24, 7.78]) steel(px, y, s * 1.28, 0.76, 0.091, 0.76, dark, log)
    for (const q of sides) steel(px + q * 0.26, 7.94, s * 1.28, 0.046, 0.36, 0.06, dark)
    steel(px, 8.14, s * 1.28, 0.96, 0.122, 0.96, 0x684832, log)
  }
}

export function rollerBed(steel, log, w, d) {
  steel(0, 0.46, 0, w, 0.92, d, dark)
  for (const s of sides) {
    const z = s * 0.77
    steel(0, 0.9, z, w, 0.31, 0.12, amber)
    for (let i = -3; i <= 3; i++) {
      steel(i, 0.41, z, 0.94, 0.74, 0.08, 0x436661)
      for (let k = 0; k < 3; k++) steel(i - 0.21, 0.34 + 0.091 * k, z + s * 0.05, 0.32, 0.04, 0.035, dark)
      steel(i + 0.27, 0.56, z + s * 0.05, 0.21, 0.12, 0.03, 0xcdc4a6)
    }
    for (let i = -12; i <= 12; i++) {
      const x = 0.3 * i
      steel(x, 0.94, z + s * 0.07, 0.114, 0.064, 0.114, silver, log, half)
      if (i % 6 === 0) steel(x, 0.9, z + s * 0.067, 0.082, 0.31, 0.021, dark, undefined, 0, 0, -0.57)
    }
    steel(2 * s, 0.54, s * 0.84, 0.76, 0.81, 0.14, 0x9b4728)
    steel(2 * s, 0.56, s * 0.92, 0.64, 0.68, 0.06, dark)
    for (let i = -1; i <= 1; i++) {
      steel(
        2 * s + i * 0.17,
        0.74,
        s * 0.956,
        0.088,
        0.048,
        0.088,
        [0xff6030, 0xffcf76, 0x9dffd2][i + 1],
        log,
        half,
        0,
        0,
        false,
      )
    }
    steel(2 * s, 0.46, s * 0.965, 0.21, 0.088, 0.21, red, log, half)
  }
  for (let i = -12; i <= 12; i++) steel(0.3 * i, 0.99, 0, 0.26, 1.44, 0.26, 0xb5bbc1, log, half)
}

// Fine chips catch the light below the fixtures. One draw, with phase and
// drift in the vertex shader so replay time also controls the dust.
function sawdust(root) {
  const grain = []
  for (let i = 0; i < 440; i++) grain.push((i * 0.72441) % 1, (i * 0.43867) % 1, (i * 0.10557) % 1)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(grain, 3))
  const clock = (root.userData.sceneryTime = { value: 0 })
  const mat = new ShaderMaterial({
    uniforms: { clock },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float clock;
      varying float intensity;
      void main(){
        vec3 p=position;
        float cycle=fract(p.y-clock*(.072+.054*p.x));
        p.y=3.57*cycle;
        p.x=(p.x-.5)*10.+sin(clock*.84+p.z*58.)*.26;
        p.z=(p.z-.5)*6.+.26*cos(clock*.48+position.y*47.);
        vec4 v=modelViewMatrix*vec4(p,1.);
        vec2 d=abs(p.xz)-vec2(3.,1.86);
        intensity=exp(-dot(d,d)*.42)*sin(cycle*3.141593)*smoothstep(.6,2.,-v.z);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(8./max(1.,-v.z),1.2,3.);
      }`,
    fragmentShader: `
      varying float intensity;
      void main(){
        gl_FragColor=vec4(1.,.78,.46,.52*intensity*(1.-smoothstep(.1,.51,length(gl_PointCoord-.5))));
      }`,
  })
  const dust = new Points(geo, mat)
  dust.frustumCulled = false
  root.add(dust)
  root.userData.disposeDust = () => {
    geo.dispose()
    mat.dispose()
  }
}
