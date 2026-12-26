import * as T from 'three'
import { finishTile } from './finishes.mjs'

const canvas = 0x645948,
  hide = 0x3c3b36,
  welt = 0x191b1a,
  rubber = 0x25292a,
  thread = 0xb39b70
const vec = (...xyz) => new T.Vector3(...xyz)
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
material.onBeforeCompile = (shader) => {
  shader.uniforms.weave = { value: finishTile() }
  shader.vertexShader =
    'varying vec3 textileCoord;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    textileCoord=position;
 `,
    )
  shader.fragmentShader =
    'uniform sampler2D weave; varying vec3 textileCoord;\n' +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 uvCloth=textileCoord.zy+textileCoord.x*vec2(.87,-.71);
    vec4 surface=texture2D(weave,uvCloth*2.3);
    vec4 fiber=texture2D(weave,uvCloth*1.1);
    float dust=smoothstep(.46,.67,fiber.b);
    float twill=.5+.5*sin(uvCloth.y*1150.+sin(uvCloth.x*870.));
    twill=mix(twill,.5,smoothstep(.65,2.6,length(fwidth(uvCloth))*1150.));
    diffuseColor.rgb*=.28+.65*surface.a+.47*fiber.r+.26*dust+.17*twill;
    diffuseColor.rgb+=.012*dust*surface.r;
 `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.48+vColor.r*1.7+fiber.r*.17,.49,.96);
 `,
      )
}

// Section centers and radii in thousandths of the weapon's local units.
// Sweep a continuous seam around the glove. Round the tips, pinch the
// flexion creases and darken the leather where adjacent fingers meet.
function tailor(left, open) {
  const positions = [],
    colors = [],
    indices = []
  function sweep(points, guide, base, segments = 12, roundness = 0.81, seam = []) {
    const paths = seam.map(() => [])
    const axis = vec(...guide)
    const centers = points.map(([x, y, z]) => vec(x, y, z))
    const curve = (t) => Math.sign(t) * Math.abs(t) ** roundness
    for (let i = 0; i < points.length; i++) {
      const [, , , w, h, c = base, value = 1] = points[i]
      const tangent = centers[Math.min(i + 1, points.length - 1)]
        .clone()
        .sub(centers[Math.max(0, i - 1)])
        .normalize()
      const b = tangent.clone().cross(axis).normalize()
      const a = b.clone().cross(tangent)
      for (let j = 0; j < seam.length; j++) {
        const angle = seam[j]
        paths[j].push(
          centers[i]
            .clone()
            .addScaledVector(a, curve(Math.cos(angle)) * (w + 0.55))
            .addScaledVector(b, curve(Math.sin(angle)) * (h + 0.55)),
        )
      }
      const start = positions.length / 3
      for (let j = 0; j < segments; j++) {
        const theta = (2 * Math.PI * j) / segments
        const u = curve(Math.cos(theta)),
          v = curve(Math.sin(theta))
        const p = centers[i]
          .clone()
          .addScaledVector(a, u * w)
          .addScaledVector(b, v * h)
        positions.push(p.x * 0.001, p.y * 0.001, p.z * 0.001)
        const col = new T.Color(c).multiplyScalar(value * (segments >= 10 ? 1 - 0.38 * Math.abs(u) ** 6 : 1))
        colors.push(col.r, col.g, col.b)
        if (i) {
          const l = start + j,
            r = start + ((j + 1) % segments)
          indices.push(l - segments, r - segments, l, l, r - segments, r)
        }
      }
    }
    // The raised welt and individual stitches follow the same surface
    // sections as each finger so the seams bend with the fabric.
    for (const path of paths) {
      const row = path.slice(1, -1)
      sweep(
        row.map((p) => [...p.toArray(), 1.54, 1.54]),
        guide,
        welt,
        6,
      )
      for (let i = 1; i < row.length; i++) {
        const a = row[i - 1],
          b = row[i]
        const n = 2
        for (let k = 0; k < n; k++) {
          const stitch = (f) => [
            ...a
              .clone()
              .lerp(b, (k + f) / n)
              .toArray(),
            1.8,
            1.8,
          ]
          sweep([stitch(0.1), stitch(0.62)], guide, thread, 5)
        }
      }
    }
  }
  if (left) {
    // Palm, thenar pad and thumb.
    sweep(
      [
        [-112, -118, 98, 4, 4],
        [-112, -112, 73, 54, 58],
        [-105, -91, 37, 63, 64],
        [-99, -80, 5, 58, 68],
        [-93, -79, -41, 53, 64],
        [-91, -88, -73, 44, 49],
        [-84, -90, -92, 29, 31],
        [-80, -88, -102, 1, 1],
      ],
      [1, 0, 0],
      hide,
      20,
    )
    sweep(
      [
        [-113, -72, 76, 6, 9],
        [-104, -53, 56, 41, 39],
        [-96, -25, 33, 42, 38, hide],
        [-95, -22, 29, 44, 39, rubber],
        [-95, -18, 25, 45, 38, rubber],
        [-95, -16, 22, 42, 35, welt],
        [-95, -14, 20, 43, 36, rubber],
        [-95, -11, 16, 42, 36, rubber],
        [-94, -7, 12, 36, 33, hide],
        [-94, 1, -1, 33, 31, hide],
        [-94, 4, -7, 30, 27, welt],
        [-94, 6, -11, 31, 29, hide],
        [-91, 11, -22, 32, 30, canvas],
        [-88, 15, -30, 31, 29, canvas],
        [-88, 15, -32, 31, 29, welt],
        [-87, 16, -35, 31, 29, canvas],
        [-84, 19, -43, 30, 28, canvas],
        [-79, 23, -51, 29, 28, welt],
        [-76, 24, -57, 27, 26, rubber],
        [-72, 25, -74, 23, 22, rubber],
        [-69, 25, -81, 17, 15, welt],
        [-67, 25, -86, 1, 1, welt],
      ].map(([x, y, z, ...other]) => [
        x - open * Math.max(0, 44 - z) * 0.15,
        y + open * Math.max(0, 48 - z) * 0.1,
        z,
        ...other,
      ]),
      [1, 0, 0],
      canvas,
      18,
      0.78,
      [3.87, 2.62],
    )
    // Stitched pull tab and flexible armor on the back of the hand.
    sweep(
      [
        [-152, -77, 63, 1, 1],
        [-159, -74, 54, 9, 33],
        [-162, -77, 31, 10, 41],
        [-155, -80, -28, 11, 43],
        [-147, -81, -64, 10, 37],
        [-138, -84, -81, 5, 24],
        [-128, -87, -87, 1, 1],
      ],
      [1, 0, 0],
      welt,
      16,
      0.56,
    )
    for (let j = 0; j < 7; j++) {
      const z = 43 - 16 * j,
        x = -173 + 1.75 * j
      sweep(
        [
          [x + 6, -104, z, 1, 1],
          [x, -99, z, 4, 6],
          [x - 2, -87, z - 1, 6, 7],
          [x - 1, -64, z, 6, 7],
          [x + 5, -46, z, 4, 6],
          [x + 9, -43, z, 1, 1],
        ],
        [0, 0, 1],
        j === 0 ? canvas : rubber,
        10,
        0.62,
      )
    }
    for (let j = 0; j < 4; j++) {
      const z = -72 + 43 * j
      const curl = open * (1 - 0.08 * j)
      const radius = [20, 22, 21, 18][j]
      const end = [-16, -7, -14, -32][j]
      const points = [
        [-120, -64, 10, 12, hide],
        [-128, -93, radius, 27, canvas],
        [-122, -116, radius, 24, canvas],
        [-105, -129, radius, 22, hide],
        [-89, -132, radius * 0.96, 20, welt],
        [-79, -131, radius, 22, hide],
        [-51, -123, radius, 21, hide],
        [-31, -116, radius, 20, hide],
        [-21, -114, radius * 0.91, 18, welt],
        [-14, -112, radius, 20, hide],
        [10, -106, radius, 21, hide],
        [34, -97, radius, 21, welt],
        [49, -82, radius, 21, rubber],
        [55, -66, radius * 0.96, 20, rubber],
        [54, -57, radius * 0.93, 17, welt],
        [55, -49, radius, 18, rubber],
        [54, end - 8, radius * 0.88, 17, rubber],
        [51, end, radius * 0.6, 12, welt],
        [48, end + 4, 0.5, 0.5, welt],
      ]
      sweep(
        points.map(([x, y, w, h, c], k) => {
          const t = Math.max(0, k - 4) / 14
          return [
            x + curl * t * (x > 30 ? 63 : 34),
            y - curl * t * (152 + y * 0.45),
            z + curl * (j - 1.5) * t * 10,
            w,
            h,
            c,
          ]
        }),
        [0, 0, 1],
        hide,
      )
    }
  } else {
    sweep(
      [
        [51, -217, 99, 3, 3],
        [49, -190, 63, 77, 77],
        [50, -178, 33, 79, 89],
        [55, -165, -11, 70, 90],
        [57, -164, -47, 61, 84],
        [57, -162, -81, 45, 66],
        [48, -160, -98, 1, 1],
      ],
      [1, 0, 0],
      hide,
      20,
    )
    // Thumb travels down the near face of the receiver.
    sweep(
      [
        [31, -157, 94, 4, 4],
        [10, -141, 81, 51, 42],
        [-19, -117, 62, 46, 42],
        [-42, -104, 39, 39, 36],
        [-46, -102, 35, 40, 37, rubber],
        [-49, -101, 29, 40, 37, rubber],
        [-50, -100, 26, 37, 35, welt],
        [-52, -99, 23, 38, 35, rubber],
        [-54, -97, 18, 37, 34, rubber],
        [-55, -96, 15, 33, 32, hide],
        [-58, -92, 6, 31, 29, welt],
        [-60, -90, 0, 33, 32, canvas],
        [-63, -86, -24, 30, 30, canvas],
        [-64, -85, -32, 29, 26, welt],
        [-63, -84, -37, 29, 27, rubber],
        [-61, -84, -64, 25, 25, rubber],
        [-59, -85, -74, 17, 17, welt],
        [-56, -85, -81, 1, 1, welt],
      ],
      [1, 0, 0],
      hide,
      16,
      0.82,
      [3.84, 2.63],
    )
    for (let j = 0; j < 3; j++) {
      const y = -143 - j * 43,
        z = 11 * j
      const end = j === 2 ? -18 : 6
      const path = [
        [84, 12, 1, 1],
        [79, -38, 22, 24],
        [61, -79, 23, 25],
        [35, -94, 22, 24],
        [20, -97, 21, 23, welt],
        [11, -98, 22, 24],
        [-19, -99, 22, 24],
        [-51, -89, 22, 23],
        [-67, -73, 22, 23, rubber],
        [-72, -62, 20, 20, welt],
        [-73, -55, 21, 22, hide],
        [-72, -28, 21, 22, hide],
        [-66, end - 5, 20, 21, rubber],
        [-60, end + 4, 15, 15, rubber],
        [-54, end + 10, 1, 1, welt],
      ]
      sweep(
        path.map(([x, d, w, h, c], k) => [x, y + Math.sin(k / 3) * 3, z + d, w, h, c]),
        [0, 1, 0],
        hide,
        14,
        0.8,
        [0.9],
      )
    }
    // Trigger finger flexes around the trigger while the grip remains planted.
    sweep(
      [
        [79, -117, -17, 1, 1],
        [71, -104, -53, 24, 23],
        [56, -105, -90, 22, 22],
        [52, -108, -112, 20, 21, welt],
        [49, -109, -121, 22, 22],
        [31, -108, -144, 21, 21],
        [13, -107, -149, 20, 19, rubber],
        [-7, -105, -147, 18, 17, rubber],
        [-16, -105, -143, 1, 1, welt],
      ].map(([x, y, z, ...other], k) => [x, y, z + open * Math.max(0, k - 3) * 4, ...other]),
      [0, 1, 0],
      hide,
    )
  }
  const geo = new T.BufferGeometry()
  for (const [name, data] of [
    ['position', positions],
    ['color', colors],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function pattern(left) {
  const closed = tailor(left, 0),
    open = tailor(left, 1)
  for (const attr of ['position', 'normal']) closed.morphAttributes[attr] = [open.attributes[attr]]
  return closed
}
const patterns = [pattern(false), pattern(true)]
export const glove = (left) => new T.Mesh(patterns[Number(left)], material)
