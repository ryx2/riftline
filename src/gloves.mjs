import * as T from 'three'
import { finishTile } from './finishes.mjs'

const canvas = 0x645948,
  hide = 0x3c3b36,
  welt = 0x191b1a,
  rubber = 0x25292a
const vec = (...xyz) => new T.Vector3(...xyz)
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 })
material.onBeforeCompile = (shader) => {
  shader.uniforms.weave = { value: finishTile() }
  shader.vertexShader =
    'attribute float stitch; varying float seamDistance; varying vec3 textileCoord;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    textileCoord=position; seamDistance=stitch;
 `,
    )
  shader.fragmentShader =
    'uniform sampler2D weave; varying float seamDistance; varying vec3 textileCoord;\n' +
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
    diffuseColor.rgb+=.008*dust*surface.r;
    // The welt follows the finger arc. Fade fine thread into the leather
    // as stitches get smaller than a pixel.
    float span=fwidth(seamDistance);
    float thread=smoothstep(.32,.7,cos(seamDistance*.91))*(1.-smoothstep(1.6,4.4,span));
    diffuseColor.rgb+=step(0.,seamDistance)*vec3(.051,.040,.029)*(.26+thread);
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
function tailor(left, open, wide = 0) {
  const positions = [],
    colors = [],
    stitches = [],
    indices = []
  function sweep(points, guide, base, segments = 12, roundness = 0.81, seam = [], stitch = false) {
    let distance = 0
    const paths = seam.map(() => [])
    const axis = vec(...guide)
    const centers = points.map(([x, y, z]) => vec(x, y, z))
    const curve = (t) => Math.sign(t) * Math.abs(t) ** roundness
    for (let i = 0; i < points.length; i++) {
      const [, , , w, h, c = base, value = 1] = points[i]
      if (i) distance += centers[i].distanceTo(centers[i - 1])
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
        stitches.push(stitch ? distance : -1)
        positions.push(p.x * 0.001, p.y * 0.001, p.z * 0.001)
        const col = new T.Color(c).multiplyScalar(value * (segments >= 10 ? 1 - 0.62 * Math.abs(u) ** 5 : 1))
        colors.push(col.r, col.g, col.b)
        if (i) {
          const l = start + j,
            r = start + ((j + 1) % segments)
          indices.push(l - segments, r - segments, l, l, r - segments, r)
        }
      }
    }
    for (const path of paths) {
      sweep(
        path.slice(1, -1).map((p) => [...p.toArray(), 1.18, 1.18]),
        guide,
        welt,
        6,
        1,
        [],
        true,
      )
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
    // Split impact pads. Bridge the palm to the bent knuckles under
    // individual caps so the cloth shows between them when reaching.
    sweep(
      [
        [-147, -83, 72, 1, 1],
        [-154, -82, 54, 10, 33],
        [-159, -80, 31, 10, 41],
        [-152, -82, -28, 11, 46],
        [-142, -84, -64, 12, 42],
        [-128, -83, -89, 1, 1],
      ],
      [1, 0, 0],
      hide,
      16,
      0.64,
      [2.24, 4.04],
    )
    for (let j = 0; j < 4; j++) {
      const z = 41 - 35 * j,
        x = -165 + 3.1 * j,
        y = -78 - 2 * j
      sweep(
        [
          [x + 20, y - 44, z, 1, 1],
          [x + 8, y - 37, z, 13, 9],
          [x, y - 24, z - 1, 17, 10],
          [x - 2, y - 15, z - 1, 16, 11],
          [x - 2, y - 11, z, 16, 10, welt],
          [x - 2, y - 8, z, 16, 11],
          [x - 1, y + 13, z + 1, 16, 10],
          [x + 4, y + 26, z + 2, 14, 9],
          [x + 15, y + 35, z + 3, 8, 5],
          [x + 22, y + 36, z + 3, 1, 1],
        ],
        [0, 0, 1],
        rubber,
        14,
        0.69,
      )
    }
    for (let j = 0; j < 4; j++) {
      const z = -72 + 43 * j
      const curl = open * (1 - 0.08 * j)
      const radius = [20, 22, 21, 18][j]
      const end = [-16, -7, -14, -32][j]
      const points = [
        [-120, -64, 10, 12, hide],
        [-122, -93, radius, 25, hide],
        [-120, -116, radius, 24, hide],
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
    // Thenar pad joins the heel of the palm to the base of the thumb.
    sweep(
      [
        [24, -203, 90, 4, 4],
        [6, -181, 72, 47, 43],
        [-14, -165, 58, 50, 51],
        [-26, -147, 43, 47, 46],
        [-36, -125, 32, 36, 37],
        [-40, -103, 25, 9, 7],
      ],
      [1, 0, 0],
      hide,
      16,
      0.88,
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
        [-65, -84, -37, 29, 27, rubber],
        [-68, -85, -48, 28, 27, rubber],
        [-67, -86, -65, 25, 24, rubber],
        [-63, -88, -75, 18, 17, rubber],
        [-59, -89, -80, 11, 10, rubber],
        [-56, -89, -82, 1, 1, welt],
      ].map(([x, y, z, ...shape], k) => [x - wide * Math.min(1, k / 10) * 0.63, y, z, ...shape]),
      [1, 0, 0],
      hide,
      16,
      0.82,
      [3.84, 2.63],
    )
    for (let j = 0; j < 3; j++) {
      // The handle rakes forward below the trigger. Stagger the tips,
      // compress the inner folds and taper the little finger.
      const y = -146 - j * 40,
        z = -8 * j,
        tip = [3, 0, -8][j],
        scale = [1.04, 1, 0.94][j]
      const path = [
        [87, 18, 4, 4],
        [79, -26, 24, 24],
        [61, -58, 24, 26],
        [37, -73, 24, 24],
        [23, -76, 22, 22, welt],
        [16, -77, 24, 24],
        [1, -78, 23, 24],
        [-28, -78, 23, 23, canvas],
        [-46, -74, 24, 25, canvas],
        [-56, -68, 24, 25, canvas],
        [-62, -62, 23, 24, hide],
        [-65, -56, 21, 21, welt],
        [-66, -52, 22, 23, hide],
        [-66, -47, 21, 21, welt],
        [-66, -43, 22, 22, hide],
        [-65, -33, 22, 22, hide],
        [-64, -21 + tip * 0.35, 21, 21, rubber],
        [-63, -9 + tip * 0.65, 21, 21, rubber],
        [-60, 3 + tip * 0.82, 20, 20, rubber],
        [-56, 10 + tip, 17, 17, rubber],
        [-51, 15 + tip, 11, 12, rubber],
        [-48, 17 + tip, 1, 1, welt],
      ]
      sweep(
        path.map(([x, d, w, h, c], k) => {
          const curl = T.MathUtils.smoothstep(k, 8, 21)
          const spread = wide * T.MathUtils.smoothstep(Math.abs(x), 0, 56) * Math.sign(x)
          return [
            x + spread,
            y + curl * (10 + j * 3) - Math.sin(k * 0.31) * 2,
            z + d,
            w * scale,
            h * scale,
            c,
          ]
        }),
        [0, 1, 0],
        hide,
        16,
        0.79,
        [0.78],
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
  return textileMesh(positions, colors, stitches, indices)
}

function textileMesh(positions, colors, stitches, indices) {
  const geo = new T.BufferGeometry()
  for (const [name, data] of [
    ['position', positions],
    ['color', colors],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3))
  geo.setAttribute('stitch', new T.Float32BufferAttribute(stitches, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function pattern(left) {
  const closed = tailor(left, 0),
    open = tailor(left, 1)
  const wide = left ? null : tailor(false, 0, 28)
  closed.morphTargetsRelative = true
  for (const attr of ['position', 'normal']) {
    const base = closed.attributes[attr]
    closed.morphAttributes[attr] = (wide ? [open, wide] : [open]).map((geo) => {
      const delta = geo.attributes[attr]
      for (let i = 0; i < delta.array.length; i++) delta.array[i] -= base.array[i]
      return delta
    })
  }
  return closed
}
const patterns = [pattern(false), pattern(true)]
export const glove = (left) => new T.Mesh(patterns[Number(left)], material)

// Taper the cuff around an oval wrist. Offset the wrap across the back,
// then raise its end into a ribbed pull tab. All rows share one mesh.
function cuffGeometry(support) {
  const positions = [],
    colors = [],
    stitches = [],
    indices = []
  const steps = 48
  const rows = [
    [-0.1, 0.72, welt],
    [-0.08, 0.88, rubber],
    [-0.04, 0.91, hide],
    [0, 0.9, canvas],
    [0.025, 0.9, welt],
    [0.044, 0.9, hide],
    [0.12, 0.885, hide],
    [0.18, 0.86, hide],
    [0.19, 0.87, welt],
    [0.2, 0.93, rubber],
    [0.22, 0.945, hide],
    [0.24, 0.95, canvas],
    [0.256, 0.945, hide],
    [0.29, 0.94, hide],
    [0.34, 0.938, hide],
    [0.39, 0.94, hide],
    [0.41, 0.94, canvas],
    [0.435, 0.94, hide],
    [0.46, 0.92, rubber],
    [0.47, 0.87, welt],
    [0.475, 0.89, rubber],
    [0.54, 0.9, rubber],
    [0.55, 0.91, welt],
    [0.57, 0.94, welt],
    [0.6, 0.947, rubber],
    [0.64, 0.945, rubber],
    [0.78, 0.94, rubber],
    [0.81, 0.95, welt],
    [0.83, 0.99, hide],
    [0.855, 0.99, canvas],
    [0.86, 0.985, hide],
    [0.91, 0.98, hide],
    [0.95, 1, welt],
    [0.97, 1.04, canvas],
    [1, 1.05, hide],
    [1.05, 1, welt],
    [1.07, 0.78, welt],
  ]
  for (const [i, [t, radius, tone]] of rows.entries()) {
    for (let j = 0; j < steps; j++) {
      const a = (j * Math.PI * 2) / steps
      const wrap = Math.max(0, 1 - Math.abs(t - 0.33) * 5)
      const fold = 0.021 * Math.sin(5 * a + t * 12) + 0.012 * Math.sin(11 * a + t * 9)
      const band = t >= 0.22 && t <= 0.435
      const offset = (j + (support ? 12 : 5)) % steps
      const tab = band && offset <= 9
      const relief = tab ? (offset === 0 || offset === 9 ? 0.012 : offset % 2 ? 0.078 : 0.055) : 0
      const r = radius + relief + fold * (band ? 0.25 : t > 0.52 && t < 0.82 ? 0 : 1)
      const y = t + wrap * 0.062 * Math.sin(a + 0.81) + 0.01 * Math.sin(3 * a + 7 * t)
      positions.push(0.09 * r * Math.sin(a), 0.22 * y, 0.096 * r * Math.cos(a))
      const col = new T.Color(tab ? (offset === 2 ? 0x9e592c : rubber) : tone)
      colors.push(col.r, col.g, col.b)
      stitches.push(-1)
      if (i) {
        const l = i * steps + j,
          h = i * steps + ((j + 1) % steps)
        indices.push(l - steps, h - steps, l, l, h - steps, h)
      }
    }
  }
  return textileMesh(positions, colors, stitches, indices)
}
const cuffs = [cuffGeometry(false), cuffGeometry(true)]
export const cuff = (support) => new T.Mesh(cuffs[Number(support)], material)
