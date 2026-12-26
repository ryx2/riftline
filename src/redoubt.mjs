import { gatehouse } from './gatehouse.mjs'
import * as T from 'three'
import { finishTile } from './finishes.mjs'
import { props } from './props.mjs'

const pi = Math.PI
const cable = new T.CylinderGeometry(0.5, 0.5, 1, 7)
const thinCable = new T.CylinderGeometry(0.5, 0.5, 1, 5, 1, true)
const v = (...a) => new T.Vector3(...a)

// Ground contact independent of the sun. Rasterize just the nearby footprints,
// once on entry, so the same occlusion works on devices with a small shadow map.
export function courtyard(root, blocks, floor, pack, vault = true) {
  const size = 512
  const map = new Uint8Array(size * size).fill(255)
  const meter = size / 64
  for (const b of blocks) {
    if (b.base) continue
    const r = b.type === 'tower'
    const range = Math.min(2.15, b.h * 0.72)
    const ix = (x) => Math.max(0, Math.min(size, Math.floor(size / 2 + x * meter)))
    for (let i = ix(b.t - range); i < ix(b.b + range); i++)
      for (let j = ix(b.l - range); j < ix(b.r + range); j++) {
        const x = Math.abs((j + 0.5) / meter - 32 - b.x),
          z = Math.abs((i + 0.5) / meter - 32 - b.z)
        const d = r
          ? Math.max(0, Math.hypot(x, z) - b.w * 0.5)
          : Math.hypot(Math.max(0, x - b.w * 0.5), Math.max(0, z - b.d * 0.5))
        const occlusion = 0.6 * Math.exp(-d * 6) + 0.28 * Math.max(0, 1 - d / range)
        map[i * size + j] = Math.min(map[i * size + j], 255 * (1 - occlusion))
      }
  }
  const ao = new T.DataTexture(map, size, size, T.RedFormat)
  ao.magFilter = ao.minFilter = T.LinearFilter
  ao.needsUpdate = true
  root.userData.groundContact = ao
  const compile = floor.onBeforeCompile
  floor.customProgramCacheKey = () => 'courtyard' + vault
  floor.onBeforeCompile = (shader) => {
    compile(shader)
    shader.uniforms.dirt = { value: finishTile() }
    shader.uniforms.groundAO = { value: ao }
    shader.fragmentShader =
      'uniform sampler2D groundAO; uniform sampler2D dirt;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
     #include <color_fragment>
     float contact=texture2D(groundAO,vSite.xz/64.+.5).r;
     vec3 grit=texture2D(map,mat2(.61,-.79,.79,.61)*vMapUv*.43).rgb;
     vec2 road=vSite.xz;
     vec4 spread=texture2D(dirt,road*.062);
     float coverageMix=smoothstep(.34,.62,spread.b);
     diffuseColor.rgb=mix(diffuseColor.rgb,grit*.81,coverageMix*.68);
     diffuseColor.rgb*=mix(vec3(.54,.49,.42),vec3(1.07,1.,.94),coverageMix);
     // A winding pair of worn tracks. Keep the center and shoulders rough.
     float center=1.21*sin(road.y*.26)+.14*sin(road.y*.57);
     float lane=abs(road.x-center);
     float path=abs(lane-.83)+.083*(spread.r-.5);
     float wear=1.-smoothstep(.08,.29,path);
     float silt=1.-smoothstep(.48,1.42,lane);
     float tread=abs(fract(road.y*6.4+abs(lane-.83)*2.2)-.5);
     float print=(1.-smoothstep(.14,.235,tread))*(1.-smoothstep(.112,.14,path));
     float worn=smoothstep(.3,.57,spread.b*.63+spread.r*.37);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.204,.114),silt*.23+wear*.2);
     diffuseColor.rgb*=1.-.24*wear-.25*print*worn;
     float vault=${vault ? 'smoothstep(.08,2.8,abs(road.y))+smoothstep(1.85,3.4,abs(road.x))' : '1.'};
     diffuseColor.rgb*=contact*mix(.39,1.,min(1.,vault));
   `,
      )
  }
  const batch = pack(root, true, floor)
  batch(0, -0.11, 0, 62, 0.2, 56, 0xffffff)
  batch.end()
}

// Tensioned shade cloth. The sag goes to zero at the four tied corners.
export function shade(root, x, z, w, d, height, tint) {
  const geo = new T.PlaneGeometry(w, d, 36, 20)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) / w) * 2,
      t = (p.getY(i) / d) * 2
    const y =
      0.51 * (u * u - 1) +
      0.42 * (t * t - 1) +
      0.34 * u * t +
      0.052 * Math.sin(u * 22 + t * 3) * Math.cos(t * 1.5)
    p.setXYZ(i, p.getX(i) * (1 - 0.075 * (1 - t * t)), y, p.getY(i) * (1 - 0.14 * (1 - u * u)))
  }
  geo.computeVertexNormals()
  const sail = new T.MeshStandardMaterial({ color: tint, roughness: 0.96, side: T.DoubleSide })
  sail.onBeforeCompile = (shader) => {
    shader.uniforms.weave = { value: finishTile() }
    shader.vertexShader =
      'varying vec2 vCloth;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth=uv;')
    shader.fragmentShader =
      'varying vec2 vCloth; uniform sampler2D weave;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 edge=min(vCloth,1.-vCloth);
      float hem=min(edge.x,edge.y);
      float seam=abs(fract(vCloth.x*7.)-.5);
      vec4 thread=texture2D(weave,vCloth*vec2(3.,2.));
      diffuseColor.rgb*=.65+thread.b*.62+thread.a*.39;
      diffuseColor.rgb*=.53+.47*smoothstep(.009,.01,hem);
      diffuseColor.rgb*=.76+.24*smoothstep(.006,.016,seam);
      totalEmissiveRadiance+=diffuseColor.rgb*(.18+.56*thread.b);
    `,
      )
  }
  const canvas = new T.Mesh(geo, sail)
  canvas.position.set(x, height, z)
  canvas.castShadow = canvas.receiveShadow = true
  root.add(canvas)
}

// Weathered battery numbers stay readable from either approach.
function standard(root, x, z, side, texture, number, tint, wire, mobile) {
  const cloth = texture(384, 1024, (ctx) => {
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, 384, 1024)
    ctx.fillStyle = '#d6ccb0'
    ctx.fillRect(19, 0, 4, 1024)
    ctx.fillRect(361, 0, 4, 1024)
    ctx.fillRect(0, 889, 384, 19)
    ctx.fillRect(0, 918, 384, 6)
    ctx.fillRect(0, 946, 384, 42)
    ctx.beginPath()
    ctx.moveTo(67, 362)
    ctx.lineTo(174, 154)
    ctx.lineTo(289, 362)
    ctx.lineTo(229, 362)
    ctx.lineTo(175, 266)
    ctx.lineTo(125, 362)
    ctx.fill()
    ctx.font = 'bold 209px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(number, 192, 623)
    ctx.font = 'bold 38px Arial'
    ctx.fillText('B A T T E R Y', 192, 706)
    let seed = 447
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    for (let i = 0; i < 18000; i++) {
      ctx.fillStyle = i % 2 ? '#2a201533' : '#cdbea41f'
      ctx.fillRect(rnd() * 384, rnd() * 1024, rnd() * 3, rnd() * 6)
    }
    for (let j = 0; j < 75; j++) {
      const u = rnd() * 384
      ctx.clearRect(u, 1024 - rnd() ** 4 * 65, rnd() * 6, 80)
    }
  })
  const geo = new T.PlaneGeometry(1.83, 4.85, mobile ? 24 : 48, mobile ? 16 : 26)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      t = 0.5 - pos.getY(i) / 4.85
    pos.setZ(
      i,
      0.07 * Math.sin(u * 15 + t * 3) + 0.032 * Math.sin(u * 31 + t * 7) + 0.18 * t ** 4 - 0.12 * u * u,
    )
    pos.setY(i, pos.getY(i) + t ** 6 * (Math.sin(u * 9) * 0.086 + Math.sin(u * 53) * 0.045))
  }
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ map: cloth, roughness: 1, side: T.DoubleSide, alphaTest: 0.42 })
  // Keep the hem moving while the top edge stays pinned to its crossbar.
  const clock = { value: 0 }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.wind = clock
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float flex=pow(1.-uv.y,2.);
      transformed.z+=flex*(.108+.09*sin(wind*2.2-uv.x*4.+uv.y*5.));
      transformed.y+=flex*.033*sin(wind*3.8+uv.x*7.);
   `,
      )
  }
  root.userData.flags ??= []
  root.userData.flags.push(clock)
  const mesh = new T.Mesh(geo, mat)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.set(x, 5.19, z)
  mesh.rotation.y = side > 0 ? 0 : pi
  root.add(mesh)
  wire(v(x - 1.16, 7.62, z), v(x + 1.16, 7.62, z), 0.079)
  for (const s of [-1, 1]) wire(v(x + s * 0.75, 7.62, z), v(x + s * 0.75, 7.62, z - side * 0.77), 0.071)
}

export function redoubt(root, blocks, surfaces, pack, texture, mobile, place = props(root)) {
  const steel = pack(root, true, surfaces.steel)
  const stone = pack(root, true, surfaces.wall)
  const pi2 = pi / 2
  const fort = (part, ...args) => place('modular_fort_01#' + part, ...args)
  let seed = 129
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const bush = (x, z, s) => place('shrub_02', x, -0.015, z, s, s * 0.82, s, random() * 6)
  // Keep solid cover orientation independent of the number of decorative
  // shrubs and stones generated on the two render paths.
  const turnAt = (x, z) => 0.5 + 0.5 * Math.sin(17 * x + 3.75 * z)
  const rock = (x, z, w, h, d) =>
    place('namaqualand_boulder_04', x, -0.18, z, w, h + 0.21, d, turnAt(x, z) * 0.32, true)
  const wire = (a, b, r = 0.024, color = 0x262327) => {
    const middle = a.clone().lerp(b, 0.5)
    const rot = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize()),
    )
    steel(
      middle.x,
      middle.y,
      middle.z,
      r,
      a.distanceTo(b),
      r,
      color,
      mobile ? thinCable : cable,
      rot.x,
      rot.y,
      rot.z,
    )
  }
  const lead = (a, b, depth) => {
    const segments = mobile ? 9 : 16
    let last = a
    for (let j = 1; j <= segments; j++) {
      const q = a.clone().lerp(b, j / segments)
      q.y -= depth * Math.sin((j * pi) / segments)
      wire(last, q, 0.031)
      last = q
    }
  }
  root.fog = new T.FogExp2(0xffdfb4, 0.014)
  courtyard(root, blocks, surfaces.floor, pack)
  gatehouse(root, pack, surfaces, steel, wire, mobile)
  fort('gate', 0, -0.29, 0, 2.15, 6.69, 7.88, pi2)
  for (const s of [-1, 1]) {
    standard(
      root,
      -s * 6.86,
      s * 3.79,
      s,
      texture,
      s > 0 ? '07' : '12',
      s > 0 ? '#ad3215' : '#1a4654',
      wire,
      mobile,
    )
    fort('gate', s * 14.2, -0.28, 0, 2.12, 5.88, 7.42, s < 0 ? 0 : pi)
    // Outworks. The gate at the back is sealed by two oak doors.
    fort('gate', 0, -0.29, s * 18.12, 2.38, 6.65, 7.42, s * pi2)
    place('large_castle_door', 0, -0.11, s * 17.45, 4.76, 4.85, 0.71, s > 0 ? pi : 0)
    for (const j of [-1, 1]) {
      fort('long', j * 10.45, -1.55, s * 18.12, 2.32, 6.1, 13.6, s * pi2)
      fort('long', s * 23.16, -2.05, j * 7.36, 2.54, 5.7, 14.97, s < 0 ? 0 : pi)
      fort('round', s * 22.6, -0.6, j * 18.5, 8.96, 8.85, 8.96)
      // On phones, cover each horizon with one wide cliff. Generate
      // both variants' transforms so the central scenery stays aligned.
      const height = 13 + 7 * random(),
        angle = (s > 0 ? pi : 0) + random() * 0.4
      if (!mobile || j === s)
        place('namaqualand_cliff_01', mobile ? 0 : j * 16, -3, s * 33, mobile ? 58 : 43, height, 16, angle)
      const tall = 14 + 8 * random(),
        tilt = -s * pi2 + random() * 0.44
      if (!mobile || j === s)
        place('namaqualand_cliff_01', s * 37, -4, mobile ? 0 : j * 12, mobile ? 50 : 33, tall, 20, tilt)
      const turn = random() * 6
      if (!mobile || s !== j) place('quiver_tree_01', s * 20.9, -0.25, j * 10, 4.6, 6.7, 4.3, turn)
      if (!mobile) bush(s * 20.9, j * 9.3, 1.25)
      else random()
    }
    // Suspended sails, anchored to the walls and the battery.
    const cx = 9.1 * s,
      cz = 7.3 * s
    shade(root, cx, cz, 9.9, 7.3, 4.77, s > 0 ? 0xbb5029 : 0xc69c62)
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const tie = v(cx + 4.95 * x, 4.77 + 0.34 * x * z, cz + 3.65 * z)
        const post = v(tie.x + 0.27 * x, tie.y + 0.27, tie.z + 0.27 * z)
        wire(tie, post, 0.046)
        const anchor =
          s * x > 0
            ? v(14.2 * s, 3.3, Math.min(9.2, Math.abs(post.z)) * s)
            : s * z > 0
              ? v(4.7 * s, 3.7, 11 * s)
              : v(6.86 * s, 6.9, 1.86 * s)
        wire(post, anchor, 0.081, 0x725840)
      }
    const tower = s * 6.86
    for (const face of [-1, 1]) {
      const x = tower + s * 1.54,
        z = face * 3.46
      wire(v(x, 4.2, z), v(x, 6.36, z), 0.075)
      wire(v(x, 4.2, z), v(x, 4, z * 0.79), 0.065)
      wire(v(x, 6.36, z), v(x, 6.54, z * 0.8), 0.065)
      steel(x, 5.82, z, 0.78, 0.35, 0.28, 0x272b2e, undefined, -face * 0.39)
      for (let j = -2; j <= 2; j++)
        steel(
          x + j * 0.136,
          5.75,
          z + 0.145 * face,
          0.118,
          0.25,
          0.04,
          0xffe5be,
          undefined,
          -face * 0.39,
          0,
          0,
          false,
        )
      lead(v(x, 4.31, z), v(tower, 3.57, face * 3.64), 0.86)
      lead(v(tower, 3.57, face * 3.64), v(s * 3.26, 4.9, face * 0.79), 0.44)
    }
    const pole = v(s * 6.86, 12.5, 0)
    wire(v(s * 6.86, 7.1, 0), pole, 0.114)
    for (const dz of [-0.25, 0.25]) {
      wire(v(pole.x, 11.9, dz), v(pole.x, 10, dz), 0.095, 0xbfb9ac)
      wire(v(pole.x, 11.4, dz), v(pole.x, 11.4, 0), 0.05)
    }
    const end = v(21.9 * s, 8.55, 11 * s)
    wire(v(end.x, 0, end.z), end, 0.146, 0x54463b)
    lead(v(pole.x, 9.6, 0), end, 2.6)
    lead(v(pole.x, 9.48, 0), end, 3.2)
    lead(end, v(-6.86 * s, 9.2, 0), 3.6)
    lead(v(-6.86 * s, 8.26, 0), v(6.86 * s, 8.26, 0), 1.12 + 0.41 * s)
    place('quiver_tree_01', s * 4.21, -0.3, s * 7.61, 4.6, 5.87, 4.2, s * 1.6)
    place('quiver_tree_01', -s * 8.8, -0.25, s * 12, 3.34, 5, 3.1, s)
  }
  for (const o of blocks) {
    const { x, z, w, d, h, type } = o
    if (type === 'wall' || type === 'jamb' || type === 'lintel') continue
    if (type === 'tower') fort('round', x, -0.34, z, w * 1.1, h + 0.34, w * 1.1, 0, true)
    if (type === 'rampart') fort('short', x, -1.09, z, w * 1.06, h + 1.09, d, x > 0 ? pi : 0, true)
    if (type === 'parapet') fort('short', x, -1.5, z, d * 1.05, h + 1.5, w, x > 0 ? pi2 : -pi2, true)
    if (type === 'rock') rock(x, z, w, h, d)
    if (type === 'barrier') place('concrete_road_barrier', x, -0.02, z, w, h, d, 0, true)
    if (type === 'supply') {
      place('wooden_military_crate', x - 0.2 * w, -0.01, z, w * 0.61, h, d, 0.037, true)
      for (let j of [-1, 1])
        place(
          'barrel_03',
          x + w * 0.29,
          -0.02,
          z + j * d * 0.236,
          w * 0.36,
          h * 0.98,
          d * 0.455,
          turnAt(x, z + j) * 6,
          true,
        )
    }
    // Avoid duplicating the central ground cover and planting shrubs
    // underneath crates. Keep the outer dressing around major outcrops.
    if (mobile && type !== 'rock') continue
    for (let i = 0; i < (mobile ? 1 : 2); i++) {
      const s = i === 0 ? -1 : 1
      const px = x + (random() - 0.5) * w * 0.9,
        pz = z + s * d * 0.5
      place('namaqualand_stones_01', px, -0.037, pz, 1.72, 0.21, 0.96, random() * pi)
      if (!mobile && random() < 0.7) bush(px, pz, 0.42 + random() * 0.74)
    }
  }
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) {
      for (let n = 0; n < (mobile ? 1 : 5); n++) {
        const q = 1.52 + n * 0.62
        const x = j * (3.22 + q * 0.33),
          z = s * q
        bush(x, z, 0.5 + random() * 0.81)
        place('grass_medium_01', x + j * 0.5, -0.06, z + 0.4 * s, 1.3, 0.82, 1.2, random() * 6)
      }
      if (!mobile) bush(j * 2.81, s * 1.76, 1.92)
      bush(j * 3.4, s * 1.99, 1.51)
      place('namaqualand_stones_01', j * 2.6, -0.06, s * 1.89, 2.07, 0.218, 1.19, 0.35)
      place('grass_medium_01', j * 2.4, -0.06, s * 2.02, 0.94, 0.52, 0.87, 0.41)
    }
    // Recessed vents follow the tower surface. The former utility boxes
    // floated off the curved masonry and cost more than both arch faces.
    for (const j of [-1, 1]) {
      const x = j * 6.86,
        z = s * 3.58
      stone(x, 1.74, z * 0.96, 1.07, 1.39, 0.48, 0x846649)
      steel(x, 1.74, z * 1.034, 0.85, 1.14, 0.08, 0x181616)
      for (const end of [-1, 1]) stone(x, 1.74 + end * 0.621, z * 1.012, 1.212, 0.143, 0.38, 0xb28c65)
      for (let k = -2; k <= 2; k++)
        wire(v(x + 0.162 * k, 1.14, z * 1.049), v(x + 0.162 * k, 2.34, z * 1.049), 0.04, 0x4a3526)
      for (const end of [-1, 1]) steel(x, 1.74 + end * 0.26, z * 1.053, 0.99, 0.048, 0.05, 0x4a3526)
      if (!mobile) bush(x - 0.55, z, 1.04)
    }
  }
  // The heavy grate is raised clear of the arch's playable opening.
  for (let j = -6; j <= 6; j++) {
    const bottom = 3.96 - 0.014 * j * j
    const x = j * 0.227
    steel(x, (bottom + 5.52) / 2, 0, 0.052, 5.52 - bottom, 0.063, 0x39312b)
    wire(v(x, bottom - 0.09, 0), v(x, bottom + 0.035, 0), 0.074, 0x281e19)
  }
  for (let i = 0; i < 4; i++) {
    const y = 4.13 + i * 0.246
    steel(0, y, 0, 3.22, 0.056, 0.094, 0x2f2820)
    for (let j = -6; j <= 6; j += 2) wire(v(j * 0.227, y, -0.057), v(j * 0.227, y, 0.057), 0.031, 0x966239)
  }
  for (const s of [-1, 1]) {
    // Suspended industrial lamps trace the center crossing.
    const a = v(-5.6, 6.42, s * 3.35),
      b = v(5.6, 6.18, s * 3.35)
    lead(a, b, 0.83)
    for (let i = 2; i < 16; i += 3) {
      const p = a.clone().lerp(b, i / 16)
      p.y -= 0.83 * Math.sin((i * pi) / 16)
      const drop = 0.22 + Math.sin(i * 17) * 0.092
      wire(p, p.clone().add(v(0, -drop, 0)), 0.018)
      steel(p.x, p.y - drop, p.z, 0.084, 0.122, 0.084, 0x39322e, cable)
      steel(p.x, p.y - drop - 0.06, p.z, 0.32, 0.04, 0.32, 0x3e3934, cable)
      steel(p.x, p.y - drop - 0.127, p.z, 0.089, 0.108, 0.089, 0xffe5ae, cable, 0, 0, 0, false)
      for (let j of [-1, 1])
        wire(
          p.clone().add(v(0.078 * j, -drop - 0.062, 0)),
          p.clone().add(v(0.042 * j, -drop - 0.19, 0)),
          0.011,
        )
    }
    // Dry brush and gravel collect at the edge of the narrow approach.
    for (let i = 0; i < 4; i += mobile ? 2 : 1) {
      const x = s * (2.94 + 0.32 * i),
        z = s * (6.9 + 0.74 * i)
      place('grass_medium_01', x, -0.063, z, 0.61 + i * 0.17, 0.62 + i * 0.066, 0.52 + i * 0.16, random() * 6)
      bush(x + 0.24 * s, z, 0.44 + 0.58 * random())
      place('namaqualand_stones_01', x, -0.032, z, 0.97, 0.153, 0.68, random() * 6)
    }
  }
  // Invisible walls outside the playable area backstop the door openings.
  for (const s of [-1, 1]) stone(0, 1.9, s * 18.82, 5, 4.4, 0.32, 0x433729)
  stone.end()
  steel.end()
  root.userData.ready = place.finish()
}
