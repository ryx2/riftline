import * as T from 'three'
import { finishTile } from './finishes.mjs'
import { grass } from './firs.mjs'

const sides = [-1, 1]
const stoneColors = [0xc59b77, 0xcda47a, 0xd1b595, 0xb58769, 0xd6a77b, 0xb99473]
const iron = 0x322923,
  brass = 0xbb8150,
  dark = 0x593326
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const tile = new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, true)
const lamp = new T.LatheGeometry(
  [
    [0, -0.24],
    [0.096, -0.185],
    [0.113, -0.125],
    [0.113, 0.125],
    [0.096, 0.185],
    [0, 0.24],
  ].map(([r, y]) => new T.Vector2(r, y)),
  8,
)
// The existing arch is elliptical. Form a ring of tapered stones, with a
// small chamfer on each exposed edge and deeper relief on the keystone.
function surround() {
  const shapes = []
  for (let i = 0; i < 17; i++) {
    const s = new T.Shape()
    const step = Math.PI / 17
    const a = (i + 0.03) * step,
      b = (i + 0.97) * step
    const key = i === 8
    for (const [angle, outer] of [
      [a, 0],
      [a, 1],
      [b, 1],
      [b, 0],
    ]) {
      const x = (1.85 + outer * 0.42) * Math.cos(angle)
      const y = 3.02 + (1.17 + outer * 0.42 + (key ? (outer ? 0.145 : -0.055) : 0)) * Math.sin(angle)
      if (angle === a && !outer) s.moveTo(x, y)
      else s.lineTo(x, y)
    }
    s.closePath()
    shapes.push(s)
  }
  const g = new T.ExtrudeGeometry(shapes, {
    depth: 0.18,
    bevelSegments: 1,
    bevelThickness: 0.016,
    bevelSize: 0.009,
  })
  const p = g.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    const n = Math.min(16, Math.floor((Math.atan2(Math.max(0, y - 3.02) / 1.37, x / 2.06) * 17) / Math.PI))
    const c = new T.Color(n === 8 ? 0xf1d2a0 : stoneColors[n % 6])
    if (n === 8) p.setZ(i, p.getZ(i) * 1.51)
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return g
}
const arch = surround()

// Darken the recessed joints, break up the fresh-cut limestone with
// mineral stains and let sand accumulate in the lower courses.
function limestone(base, colors) {
  const m = base.clone()
  m.vertexColors = colors
  m.customProgramCacheKey = () => 'ashlar-' + colors
  m.onBeforeCompile = (shader) => {
    base.onBeforeCompile(shader)
    shader.uniforms.dust = { value: finishTile() }
    shader.fragmentShader =
      'uniform sampler2D dust;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 plane=vec2(vSite.x+.4*vSite.z,vSite.y);
        vec4 pores=texture2D(dust,plane*1.76);
        float age=texture2D(dust,plane*vec2(1.3,.28)).b;
        float wash=smoothstep(.34,.64,age+.42*(pores.b-.5));
        diffuseColor.rgb*=mix(vec3(.37,.31,.24),vec3(1.13,1.07,.96),wash)*(.56+.79*pores.r);
        diffuseColor.rgb*=.46+.54*smoothstep(.08,1.36,vSite.y+.39*(age-.5));
        diffuseColor.rgb*=.81+.19*smoothstep(1.07,1.17,abs(vSite.z));
      `,
      )
  }
  return m
}
export function gatehouse(root, pack, surfaces, steel, wire, mobile) {
  const trim = pack(root, true, limestone(surfaces.wall, true))
  const stone = pack(root, true, limestone(surfaces.wall, false))
  const brush = grass(root, mobile, 1627)
  let seed = 4451
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Low pavers only millimetres above the sand. Break up the margins
  // without changing the collision profile or hiding contact shadows.
  for (let j = -6; j <= 6; j++) {
    for (let i = -3; i <= 3; i++) {
      const z = j * 0.41,
        x = i * 0.56 + (j % 2) * 0.23
      if (Math.abs(z) > 1.54 && random() < 0.42) continue
      const y = 0.004 - random() * 0.007
      stone(
        x,
        y - 0.048,
        z,
        0.535 + random() * 0.017,
        0.096,
        0.385 + random() * 0.017,
        new T.Color(0xb69777).multiplyScalar(0.64 + 0.52 * random()),
        undefined,
        0,
        0.03 * (random() - 0.5),
      )
    }
  }
  const beam = pack(root, true, surfaces.wood)
  // The arcade is walkable. Leave the entire central opening and the
  // perpendicular passages free, including at the feet of the jambs.
  for (const s of sides) {
    const turn = s > 0 ? 0 : Math.PI
    trim(0, 0, s * 0.983, 1, 1, 1, 0xffffff, arch, 0, turn)
    for (const j of sides) {
      brush(j * 2.66, s * 1.55, 0.38, 0.41)
      brush(j * 3.48, s * 2.65, 0.67, 0.49)
      brush(j * 4.73, s * 3.45, 0.66, 0.33)
      brush(j * 2.12, s * 2.36, 0.28, 0.25)
      const x = j * 2.062
      for (let i = 0; i < 8; i++) {
        stone(x, 0.194 + i * 0.376, s * 1.067, 0.438, 0.363, 0.21, stoneColors[(i + (j + 1)) % 6])
      }
      stone(x, 0.195, s * 1.087, 0.59, 0.39, 0.295, 0xb79979)
      stone(x, 0.415, s * 1.095, 0.535, 0.075, 0.27, 0xe6c296)
      stone(x, 2.98, s * 1.091, 0.6, 0.14, 0.31, 0xe6c194)
      stone(x, 2.865, s * 1.093, 0.514, 0.091, 0.264, 0x9f7756)
      // A pair of caged lamps flank each approach. Light probes sit just
      // clear of the glass so the fixture itself cannot block the pool.
      const bx = j * 2.65,
        bz = 1.52 * s
      steel(bx, 2.63, s * 1.08, 0.205, 0.53, 0.142, iron)
      steel(bx, 2.834, s * 1.32, 0.058, 0.062, 0.53, iron)
      wire(new T.Vector3(bx, 2.48, s * 1.13), new T.Vector3(bx, 2.827, bz), 0.035, brass)
      steel(bx, 2.54, bz, 1, 1, 1, 0xffd78f, lamp, 0, 0, 0, false)
      for (const end of sides) {
        steel(bx, 2.54 + end * 0.205, bz, 0.294, 0.059, 0.294, brass, cylinder)
        steel(bx, 2.54 + end * 0.248, bz, 0.18, 0.05, 0.18, iron, cylinder)
        steel(bx, 2.54 + end * 0.106, bz, 0.254, 0.014, 0.254, iron, cylinder)
        for (const t of sides) steel(bx + 0.089 * end, 2.54, bz + t * 0.089, 0.018, 0.398, 0.018, iron)
      }
      root.userData.lamps?.push([bx, 2.54, bz, 0xffa051, 1.85, 3.9])
    }
    // Timber gallery. Shadowed slits break up the skyline, with a separate
    // pitched cap, exposed rafters and diagonal corbels below the deck.
    const y = 4.95
    beam(0, y, s * 1.54, 6.38, 0.161, 1.37, dark)
    beam(0, y + 0.1, s * 2.16, 6.58, 0.163, 0.193, 0x895439)
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.75
      beam(x, y - 0.146, s * 1.59, 0.185, 0.173, 1.38, 0x623a25)
      if (Math.abs(i) >= 3)
        beam(x, y - 0.635, s * 1.53, 0.166, 1.24, 0.162, dark, undefined, Math.PI * 0.26 * s)
      beam(x, y + 0.811, s * 2.08, 0.155, 1.56, 0.162, dark)
      beam(x, y + 1.55, s * 1.63, 0.116, 0.164, 1.814, 0x975b38, undefined, 0.2 * s)
      for (const h of [0.31, 1.16])
        steel(x, y + h, s * 2.188, 0.059, 0.045, 0.059, brass, cylinder, Math.PI / 2)
      if (i === 4) continue
      for (let k = 0; k < 4; k++)
        beam(x + 0.375, y + 0.19 + k * 0.173, s * 2.016, 0.728, 0.165, 0.116, k % 2 ? 0x996342 : 0x855940)
      beam(x + 0.375, y + 0.967, s * 1.133, 0.76, 1.17, 0.125, 0x281e19)
    }
    for (const j of sides) {
      for (let k = 0; k < 4; k++)
        beam(j * 3.03, y + 0.186 + k * 0.173, s * 1.52, 0.107, 0.163, 1.086, 0x88563c)
      beam(j * 3.03, y + 0.811, s * 1.071, 0.16, 1.58, 0.158, dark)
    }
    // Painted copper shield inset into the rail, with a hammered sunburst.
    const badgeZ = s * 2.266
    steel(0, y + 0.46, badgeZ, 1.01, 0.085, 1.01, brass, cylinder, Math.PI / 2)
    steel(
      0,
      y + 0.46,
      badgeZ + s * 0.046,
      0.917,
      0.055,
      0.917,
      s > 0 ? 0x7f291a : 0x225459,
      cylinder,
      Math.PI / 2,
    )
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      steel(
        0.287 * Math.cos(a),
        y + 0.46 + 0.287 * Math.sin(a),
        badgeZ + s * 0.088,
        0.172,
        0.046,
        0.04,
        0xebbb6e,
        undefined,
        0,
        0,
        a,
      )
    }
    steel(0, y + 0.46, badgeZ + s * 0.106, 0.332, 0.067, 0.332, 0xeab065, cylinder, Math.PI / 2)
    beam(0, y + 0.831, s * 2.071, 6.32, 0.079, 0.234, 0xad7447)
    beam(0, y + 1.375, s * 2.07, 6.35, 0.161, 0.205, dark)
    beam(0, y + 1.79, s * 1.204, 6.75, 0.116, 2.93, 0x5a3527, undefined, 0.202 * s)
    // Overlapping rows of terracotta roll tiles.
    for (let i = -19; i <= 19; i++) {
      const c = [0xb05c3c, 0x92553a, 0xb96948, 0x89472d][Math.abs(i + 3 * s) % 4]
      stone(i * 0.169, y + 1.84, s * 1.362, 0.166, 2.791, 0.14, c, tile, s * (Math.PI / 2 + 0.202))
    }
  }
  brush.finish()
  trim.end()
  beam.end()
  stone.end()
}
