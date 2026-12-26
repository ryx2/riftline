import { festival } from './festival.mjs'
import { stageLighting, mirrorBall } from './afterglow.mjs'
import { landmarkRenderer } from './transit.mjs'
import { produce, orchard } from './produce.mjs'
import * as T from 'three'
import { wetStreet } from './wet-street.mjs'
import { skyline } from './skyline.mjs'
import { fronts, signs, halos } from './market-art.mjs'

const pi = Math.PI
const pipe = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const fruit = new T.IcosahedronGeometry(0.5, 0)
const shade = new T.LatheGeometry(
  Array.from({ length: 7 }, (_, i) => {
    const y = i / 6 - 0.5
    return new T.Vector2(0.48 - 0.7 * y * y, y)
  }),
  10,
)
const ink = 0x222933,
  iron = 0x525460
const districts = [
  // Accent, stall color, apartment floors, street sign offset.
  [0x64dfff, 0x195264, 6, 1],
  [0xff4212, 0x97291c, 3, 0],
  [0x47ffc9, 0x235059, 4, 7],
  [0xff4097, 0x702946, 5, 3],
  [0x80aeff, 0x29375c, 6, 8],
]
export function metro(arena, index, blocks, surfaces, pack, texture, mobile) {
  // Freeze the original street generator at its first shop. Roof detail
  // must never move a fixture out of its baked pool of light.
  let seed = [4241858371, 2205837928, 169817485, 2428764338, 392743895][index - 11]
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const [accent, cloth, levels, start] = districts[index - 11]
  arena.fog = new T.FogExp2(0x23344b, 0.024)
  if (index === 14) arena.userData.stage = stageLighting()
  const { mirror, glow, contact } = wetStreet(arena, surfaces.floor, mobile, texture, index, blocks)
  const floor = pack(arena, false, surfaces.floor)
  floor(0, -0.255, 0, 56, 0.5, 46, 0x889ab6)
  const walls = pack(arena, true, surfaces.wall),
    wood = pack(arena, true, surfaces.wood)
  const metal = pack(arena, true, surfaces.steel)
  const detail = pack(arena, false)
  // Small round mounts use the same batch as roof vents and lantern caps
  // on phones, leaving one batch for spray when someone crosses the street.
  const mounts = mobile ? detail : metal
  const put = orchard(arena, pack, mobile)
  const occluder = new T.MeshBasicMaterial({ color: 0x030608 })
  const black = pack(mirror, false, occluder)
  const bright = new T.MeshBasicMaterial()
  const paper = new T.MeshBasicMaterial()
  paper.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 vPaper;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaper=uv;')
    shader.fragmentShader =
      'varying vec2 vPaper;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float folds=sin(vPaper.y*110.);
      ${
        index === 12
          ? `
      // Inked concentric crests wrap around the paper shades.
      vec2 p=vec2((fract(vPaper.x*4.)-.5)*.64,vPaper.y-.5);
      float r=length(p);
      float edgeAA=max(fwidth(r),.002);
      float ring=abs(r-.147);
      float flower=r-.08-.035*cos(6.*atan(p.y,p.x+.0001));
      diffuseColor.rgb*=.035+.965*smoothstep(-edgeAA,edgeAA,min(ring-.014,flower));
      `
          : ''
      }
      float band=1.-.54*smoothstep(.52,.89,folds);
      float edge=abs(vPaper.y-.5);
      diffuseColor.rgb*=band*(1.-edge*1.65)*vec3(1.,1.-edge,1.-edge);
    `,
      )
  }
  arena.userData.disposeMarket = () => {
    arena.userData.disposeFruit()
    paper.dispose()
    bright.dispose()
    occluder.dispose()
    const haze = arena.userData.haze
    haze.geometry.dispose()
    haze.material.map.dispose()
    haze.material.dispose()
  }
  const lanterns = pack(arena, false, paper)
  const light = pack(arena, false, bright)
  const reflected = pack(mirror, false, bright)
  const luminous = (...args) => {
    light(...args)
    reflected(...args)
  }
  if (index === 14) mirrorBall({ stage: arena.userData.stage, bright, luminous, metal: detail, pipe, mobile })
  const goods = fronts(arena, mirror, 'market-goods.webp')
  const front = fronts(arena, mirror, 'shopfronts.webp'),
    sign = signs(arena, mirror, texture, index)
  const haze = halos(arena, texture)
  skyline(arena, mirror, texture, index, accent)
  function bulb(x, y, z, tint, diam = 0.31) {
    const color = new T.Color(tint).multiplyScalar(3.6)
    lanterns(x, y, z, diam, 0.46, diam, color, shade)
    reflected(x, y, z, diam, 0.46, diam, color, fruit)
    for (const s of [-1, 1]) detail(x, y + s * 0.226, z, 0.21, 0.054, 0.21, ink, pipe)
    arena.userData.lamps?.push([x, y, z, tint, 0.86, 4.5])
    haze(x, y, z, 2.1, tint, 0.62)
  }
  function wire(x, z, dx, dz, y, drop, count, tint) {
    const len = Math.hypot(dx, dz),
      ry = Math.atan2(-dz, dx)
    const h = (t) => y - drop * 4 * t * (1 - t)
    const p = new T.Vector3(),
      q = new T.Vector3()
    for (let j = 0; j < count; j++) {
      const t = j / count,
        u = (j + 1) / count
      p.set(x + dx * t, h(t), z + dz * t)
      q.set(x + dx * u, h(u), z + dz * u)
      const c = (t + u) * 0.5
      detail(
        x + dx * c,
        (p.y + q.y) * 0.5,
        z + dz * c,
        p.distanceTo(q) + 0.005,
        0.025,
        0.025,
        ink,
        undefined,
        0,
        ry,
        Math.atan2(q.y - p.y, len / count),
      )
      if (tint) {
        const bx = x + dx * c,
          bz = z + dz * c
        detail(bx, h(c) - 0.11, bz, 0.022, 0.22, 0.022, ink)
        bulb(bx, h(c) - 0.425, bz, j % 4 === 1 ? 0xffab49 : tint)
        if (j % 3 === 1) glow(bx, bz, 3.7, '#f6521e')
      }
    }
  }
  // All solids use the same footprint as the authoritative map layout.
  function shell(x, z, w, d, h) {
    walls(x, h * 0.5, z, w, h, d, 0x4a515c)
    black(x, h * 0.5, z, w, h, d, 0xffffff)
  }
  function facade(x, z, w, h, rot, ground, high, blade = false) {
    const nx = Math.sin(rot),
      nz = Math.cos(rot)
    const point = (u, out) => [x + u * nz + nx * out, z - u * nx + nz * out]
    function part(batch, u, y, out, width, height, depth, tint, shape, angle = 0) {
      const [px, pz] = point(u, out)
      batch(px, y, pz, width, height, depth, tint, shape, angle, rot)
    }
    const a = point(0, 0.016)
    if (ground === 7 || (ground === 2 && rnd() < 0.5)) {
      goods(ground === 7 ? (rnd() < 0.5 ? 8 : 6) : 7, a[0], h / 2, a[1], w, h, rot, 0.49)
    } else front(ground, a[0], h / 2, a[1], w, h, rot, ground === 1 ? 0.94 : ground === 5 ? 1.08 : 0.82)
    const warm = ground === 0 || ground === 4
    const color = warm ? 0xff9636 : 0x80edff
    const [lx, lz] = point(0, 0.4)
    if (ground !== 3 && ground !== 2) {
      arena.userData.lamps?.push([lx, 1.62, lz, color, 0.85, 4.1])
      glow(lx, lz, 4, warm ? '#ff7830' : '#47adf9')
      haze(lx, 1.56, lz, 3.4, color, 0.076)
    }
    part(metal, 0, 0.074, 0.07, w, 0.148, 0.14, iron)
    part(metal, 0, h - 0.04, 0.19, w + 0.04, 0.17, 0.45, ink)
    part(metal, -w * 0.485, h / 2, 0.05, 0.135, h, 0.15, iron)
    if (warm) {
      part(wood, 0, h - 0.12, 0.27, w + 0.04, 0.08, 0.64, 0x784a3d, undefined, 0.2)
      for (const side of [-1, 1]) {
        const [bx, bz] = point(side * w * 0.38, 0.43)
        bulb(bx, h - 0.43, bz, 0xff5423, 0.26)
      }
    } else if (ground !== 5) {
      part(luminous, 0, h - 0.155, 0.28, w * 0.64, 0.046, 0.04, new T.Color(color).multiplyScalar(2))
    }
    if (ground === 7 || ground === 2 || ground === 3) {
      // Downpipe, clamps and a shallow folded awning break up the shutter plane.
      part(mounts, w * 0.435, h * 0.49, 0.104, 0.091, h * 0.98, 0.091, 0x84827a, pipe)
      for (let i = 0; i < 3; i++)
        part(mounts, w * 0.435, 0.38 + i * 0.87, 0.104, 0.125, 0.049, 0.125, ink, pipe)
      part(metal, -w * 0.07, h + 0.013, 0.38, w * 0.77, 0.075, 0.77, 0x496265, undefined, 0.21)
      part(metal, -w * 0.07, h - 0.088, 0.75, w * 0.77, 0.09, 0.037, iron)
    }
    if (high) {
      const y = h + 1.31
      front(rnd() < 0.45 ? 8 : 6, a[0], y, a[1], w, 2.62, rot, 0.47 + rnd() * 0.22)
      part(metal, 0, h + 0.17, 0.19, w, 0.12, 0.55, iron)
      if (rnd() < 0.62) {
        part(detail, 0, h + 1.03, 0.49, w, 0.045, 0.045, iron)
        for (let k = 0; k < 13; k++) part(detail, ((k - 6) * w) / 12, h + 0.59, 0.49, 0.033, 0.87, 0.03, iron)
      } else {
        part(metal, w * 0.28, h + 0.61, 0.27, 0.87, 0.62, 0.46, 0xa7afaa)
        const [fx, fz] = point(w * 0.28, 0.515)
        goods(2, fx, h + 0.61, fz, 0.87, 0.61, rot, 0.43)
      }
    }
    if (blade) {
      const u = w * 0.4,
        out = 0.53,
        sy = h + 0.84
      const tile = (start + Math.floor(rnd() * 12)) % 12
      part(metal, u, sy, out, 0.21, 2.58, 0.92, 0x353c40)
      for (const s of [-1, 1]) {
        const [px, pz] = point(u + 0.108 * s, out)
        sign(tile, px, sy, pz, 0.845, 2.49, rot + s * pi * 0.5, 2.25)
      }
      const [px, pz] = point(u, 1.03)
      const tone = [0xff5422, 0x47dfff, 0xffb658, 0xee4085, 0x4acbff, 0xffc24a][tile % 6]
      part(luminous, u, sy, out + 0.47, 0.062, 2.48, 0.02, new T.Color(tone).multiplyScalar(2))
      haze(px, sy, pz, 3.1, tone, 0.22)
      arena.userData.lamps?.push([px, sy, pz, tone, 1.7, 4.6])
      glow(px, pz, 4.6, '#' + tone.toString(16))
    }
  }
  // Build up the street perimeter from shopfronts, apartments and roof trim.
  for (let side = 0; side < 4; side++) {
    const rot = (side * pi) / 2,
      nx = Math.sin(rot),
      nz = Math.cos(rot)
    const cells = side % 2 ? 8 : 10,
      width = (side % 2 ? 34 : 44) / cells
    const radius = side % 2 ? 22 : 17
    for (let j = 0; j < cells; j++) {
      const u = (j - (cells - 1) / 2) * width
      const x = u * nz - radius * nx,
        z = -radius * nz - u * nx
      const count = 1 + Math.floor(rnd() * levels)
      const height = 5.42 + 2.65 * count
      const shop = [0, 2, 3, 1, 4, 2, 5, 3, 2, 4][(start + j + 3 * side) % 10]
      walls(x - nx * 2.6, height / 2, z - nz * 2.6, width, height, 5.2, 0x38475b, undefined, 0, rot)
      facade(x, z, width, 2.8, rot, shop, true, j % 3 === 1)
      for (let k = 0; k < count; k++) {
        const y = 5.42 + 2.65 * k
        front(
          6 + Math.floor(rnd() * 3),
          x + 0.035 * nx,
          y + 1.325,
          z + 0.035 * nz,
          width,
          2.65,
          rot,
          0.14 + rnd() * 0.44,
        )
        // Exposed party walls are visible where adjacent roof heights
        // change. These panels sit behind the street face of the next lot.
        for (const dir of [-1, 1]) {
          const offset = dir * (width / 2 + 0.016)
          front(
            6 + ((side + j + k) % 3),
            x + nz * offset - nx * 2.6,
            y + 1.325,
            z - nx * offset - nz * 2.6,
            5.1,
            2.65,
            rot + (dir * pi) / 2,
            0.21,
          )
        }
        detail(x, y, z, width, 0.14, 0.32, ink, undefined, 0, rot)
      }
      detail(
        x + nz * width * 0.47 + nx * 0.08,
        height * 0.5,
        z - nx * width * 0.47 + nz * 0.08,
        0.091,
        height,
        0.091,
        iron,
        pipe,
      )
      detail(x, height, z, width + 0.05, 0.24, 0.48, ink, undefined, 0, rot)
    }
  }
  function house({ x, z, w, d, h, type }) {
    shell(x, z, w, d, h)
    const tall = type === 'station' || type === 'relay'
    const upper = h >= 4.8
    const groundHeight = upper ? h - 2.62 : h
    for (let side = 0; side < 4; side++) {
      const a = (side * pi) / 2,
        nx = Math.sin(a),
        nz = Math.cos(a)
      const width = side % 2 ? d : w,
        depth = side % 2 ? w : d
      const n = Math.max(1, Math.round(width / 4))
      for (let j = 0; j < n; j++) {
        const u = ((j - (n - 1) / 2) * width) / n
        const tile = tall
          ? [0, 1, 2, 3, 4][Math.floor(rnd() * 5)]
          : width < 3
            ? 7
            : [2, 3, 5][Math.floor(rnd() * 3)]
        facade(
          x + (depth / 2) * nx + u * nz,
          z + (depth / 2) * nz - u * nx,
          width / n,
          groundHeight,
          a,
          tile,
          upper,
          upper && j === 0 && side % 2 === 0,
        )
      }
    }
    metal(x, h, z, w + 0.22, 0.13, d + 0.22, iron)
    if (!tall) {
      const sx = w > d ? 1 : 0,
        sz = 1 - sx
      const a = sx ? 0 : pi * 0.5
      metal(x, h + 0.34, z, 1.15, 0.68, 0.72, 0x7a8491, undefined, 0, a)
      for (const side of [-1, 1])
        goods(
          2,
          x + 0.37 * sz * side,
          h + 0.34,
          z + 0.37 * sx * side,
          1.15,
          0.68,
          a + (side > 0 ? 0 : pi),
          0.46,
        )
      detail(x + sx * 0.74, h + 0.22, z - sz * 0.74, 0.09, 0.49, 0.09, iron, pipe)
      detail(x + sx * 0.74, h + 0.5, z - sz * 0.74, 0.21, 0.076, 0.21, ink, pipe)
    }
    if (tall) {
      detail(x - 0.52, h + 0.46, z, 0.67, 0.85, 0.67, iron, pipe)
      detail(x - 0.52, h + 0.87, z, 0.82, 0.085, 0.82, ink, pipe)
      metal(x + 0.52, h + 0.35, z, 0.93, 0.72, 1.04, 0x9d9b92)
    }
  }
  function stand({ x, z, w, d, h }) {
    wood(x, h * 0.49, z, w, h * 0.98, d, 0x663b20)
    black(x, h * 0.5, z, w, h, d, 0x888888)
    metal(x, h - 0.04, z, w + 0.05, 0.092, d + 0.08, 0x9d9781)
    const tint = rnd() > 0.45 ? cloth : 0x15616b
    for (let j = 0; j < 4; j++) {
      const a = (j * pi) / 2,
        breadth = j % 2 ? d : w,
        depth = j % 2 ? w : d
      const n = Math.round(breadth / 2)
      for (let m = 0; m < n; m++) {
        const shift = breadth * ((m + 0.5) / n - 0.5)
        goods(
          j % 2 ? 0 : 3,
          x + Math.sin(a) * (depth * 0.5 + 0.008) + Math.cos(a) * shift,
          h * 0.47,
          z + Math.cos(a) * (depth * 0.5 + 0.008) - Math.sin(a) * shift,
          breadth / n,
          h * 0.925,
          a,
          0.56,
        )
      }
    }
    // Separate the valance from the counter so the lane remains visible under it.
    for (const side of [-1, 1]) {
      const az = z + side * (d / 2 - 0.09)
      for (const sx of [-1, 1]) mounts(x + sx * (w / 2 - 0.08), 1.3, az, 0.06, 2.6, 0.06, iron, pipe)
      for (let i = 0; i < 14; i++) {
        const bx = x + ((i - 6.5) * w) / 14
        detail(
          bx,
          2.79,
          z + side * d * 0.28,
          w / 14 + 0.008,
          0.05,
          d * 0.61,
          i % 4 === 0 ? 0xcab692 : tint,
          undefined,
          0.36 * side,
        )
        detail(bx, 2.46, z + side * d * 0.56, w / 14 + 0.002, 0.29, 0.034, i % 4 === 0 ? 0xcab692 : tint)
      }
      if (tint === cloth) {
        for (let panel = -1; panel <= 1; panel++)
          goods(
            5,
            x + (panel * w) / 3,
            2.46,
            z + side * (d * 0.56 + 0.019),
            w / 3,
            0.29,
            side === 1 ? 0 : pi,
            0.63,
          )
      }
      goods(4, x, 2.38, z + side * (d * 0.56 + 0.031), 1.31, 0.67, side === 1 ? 0 : pi, 0.92)
      luminous(x, 2.56, az, w * 0.68, 0.034, 0.054, new T.Color(0xffd586).multiplyScalar(4))
      for (const offset of [-0.28, 0, 0.28])
        arena.userData.lamps?.push([x + w * offset, 2.4, az, 0xffbc65, 0.66, 3.85])
      haze(x, 2.47, az, 2.9, 0xffbb59, 0.12)
      for (const sx of [-1, 1]) bulb(x + sx * (w / 2 - 0.32), 2.07, az, 0xff5219)
      for (let i = 0; i < Math.floor(w / 0.7); i++) {
        const px = x - w / 2 + 0.42 + i * 0.69
        wood(px, h + 0.04, az - side * 0.24, 0.65, 0.115, 0.6, 0x986435)
        const color = [0xe34f28, 0xef951c, 0x7eaa50, 0xffbb4b][i % 4]
        for (let n = 0; n < (mobile ? 9 : 15); n++)
          put(
            px + ((n % 5) - 2) * 0.113,
            h + 0.115 + Math.sin(n * 1.77 + i) * 0.027,
            az - side * (0.11 + Math.floor(n / 5) * 0.14),
            0.15,
            0.14,
            0.16,
            color,
          )
      }
    }
    glow(x, z, d + 2, '#ff8e3b')
  }
  function freight(load) {
    const { x, z, w, d, h } = load
    black(x, h / 2, z, w, h, d, 0xffffff)
    produce(load, wood, metal, goods, mobile, rnd() < 0.46, put)
  }
  const landmark = landmarkRenderer({
    arena,
    metal,
    walls,
    detail,
    black,
    luminous,
    sign,
    haze,
    glow,
    pipe,
    accent,
    mobile,
  })
  const court =
    index === 12 &&
    festival({
      arena,
      wood,
      metal,
      detail,
      black,
      sign,
      lanterns,
      shade,
      reflected,
      fruit,
      pipe,
      bulb,
      glow,
      haze,
      mobile,
    })
  for (const b of blocks) {
    if (b.type === 'wall') continue
    if (b.type === 'stall') stand(b)
    else if (b.type === 'crate') freight(b)
    else if (['station', 'red', 'blue', 'relay'].includes(b.type)) house(b)
    else if (court && b.type.startsWith('festival')) court(b)
    else landmark(b)
  }
  const spacing = index === 12 ? 7 : 11
  for (let i = -1; i <= 1; i++) {
    if (court && i === 0) continue
    const roof = index === 14 && i === 0
    if (index !== 11 || i !== 0) {
      wire(-22, i * spacing - 2, 44, 4, 6.4, roof ? 0.72 : 2.24, 22, index === 12 ? accent : 0)
      wire(-22, i * spacing - 2.13, 44, 4, 6.54, roof ? 0.71 : 2.1, 18, 0)
    }
    wire(i * 12 - 2, -17, 4, 34, index === 11 ? 13.12 : 8.1, 2.2, 16, i === 0 ? accent : 0)
  }
  for (const b of blocks) if (!b.base) contact(b)
  // Drain grates, loose paper and the kerb lip sit below the player's feet.
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2,
      nx = Math.sin(a),
      nz = Math.cos(a)
    const radius = i % 2 ? 21.43 : 16.43
    const span = i % 2 ? 33 : 43
    walls(-nx * radius, 0.039, -nz * radius, span, 0.078, 0.72, 0xa0a5ae, undefined, 0, a)
    for (let n = -2; n <= 2; n++) {
      const x = -nx * (radius - 0.62) + nz * n * 6,
        z = -nz * (radius - 0.62) - nx * n * 6
      for (let j = -6; j <= 6; j++)
        detail(x + nz * j * 0.062, 0.006, z - nx * j * 0.062, 0.046, 0.012, 0.38, ink, undefined, 0, a)
    }
  }
  for (let i = 0; i < 110; i++) {
    const x = (rnd() - 0.5) * 43,
      z = (rnd() - 0.5) * 33
    detail(
      x,
      0.004,
      z,
      0.07 + 0.12 * rnd(),
      0.006,
      0.11 + 0.17 * rnd(),
      i % 2 ? 0x998879 : 0x82765f,
      undefined,
      0,
      rnd() * pi,
    )
  }
  for (const batch of [floor, wood, walls, metal, detail, black, light, reflected, lanterns]) batch.end()
  put.finish()
  goods.finish()
  front.finish()
  sign.finish()
  haze.finish()
}
