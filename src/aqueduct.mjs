import * as T from 'three'
import { bridge } from './aqueduct-plan.mjs'
import { doorway } from './gallery.mjs'

const stone = 0xc69b70,
  bone = 0xefd1a2,
  iron = 0x573725,
  teal = 0x136b69,
  brass = 0xcf9034
const sides = [-1, 1]
const { z, width, height, span, run } = bridge

// One tapered, sand-worn swallowtail per mast, all in one draw. The
// heading is fixed, but each length of cloth travels on its own phase.
function standards(root, wood, metal, pipe, mobile) {
  const positions = [],
    uv = [],
    indices = []
  const across = mobile ? 16 : 28,
    rows = mobile ? 6 : 10
  for (const end of sides)
    for (const face of sides) {
      const x = end * 4.86,
        v = z + face * (width / 2 + 0.075)
      wood(x, height + 1.88, v, 0.095, 3.93, 0.095, iron, pipe)
      for (const y of [0.3, 1.1, 2.59, 3.77]) metal(x, height + y, v, 0.148, 0.12, 0.148, brass, pipe)
      metal(x, height + 3.92, v, 0.12, 0.25, 0.12, brass, pipe)
      const start = positions.length / 3
      for (let j = 0; j <= rows; j++) {
        const t = j / rows
        for (let i = 0; i <= across; i++) {
          const u = i / across
          const tail = 1 - 0.27 * (1 - Math.abs(2 * t - 1)) * u ** 4
          positions.push(x + u * 2.32 * tail, height + 3.73 - t * 1.08 - 0.32 * u, v - 0.52 * u)
          uv.push(u, t)
          const n = start + j * (across + 1) + i
          if (i && j) indices.push(n - across - 2, n - 1, n, n - across - 2, n, n - across - 1)
        }
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.92 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.wind = root.userData.sceneryTime
    s.vertexShader =
      'uniform float wind; varying vec2 weave;\n' +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
      #include <beginnormal_vertex>
      weave=uv;
      float wave=uv.x*8.3-wind*3.43+position.z+.42*position.x+uv.y*.65;
      float ripple=uv.x*16.-wind*5.1+uv.y*1.7+position.z;
      float billow=uv.x*(.27*sin(wave)+.078*sin(ripple));
      objectNormal.x-=uv.x*(1.13*cos(wave)+.54*cos(ripple));
    `,
        )
        .replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      transformed.z+=billow;
      transformed.y+=uv.x*.09*sin(wave*.66);
    `,
        )
    s.fragmentShader =
      'varying vec2 weave;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=vec2((weave.x-.305)*2.12,weave.y-.5);
      float r=length(p);
      float edge=min(weave.y,1.-weave.y);
      float sun=1.-smoothstep(.11,.127,r);
      sun+=step(.158,r)*step(r,.224+.055*cos(12.*atan(p.y,p.x)));
      float trim=step(.012,edge)*step(edge,.065)+step(.085,edge)*step(edge,.10);
      diffuseColor.rgb*=mix(vec3(.58,.026,.008),vec3(1.,.61,.172),min(1.,sun+trim));
    `,
      )
  }
  const flags = new T.Mesh(geo, mat)
  flags.receiveShadow = true
  root.add(flags)
}

// Extrude each ramp with a continuous face and a vertical cut at the
// springing line. Stagger stone courses along the foot of the incline.
const section = new T.Shape()
section.moveTo(0, -0.13)
section.lineTo(run, -0.13)
section.lineTo(run, height - 0.075)
section.closePath()
const wedge = new T.ExtrudeGeometry(section, { depth: width - 0.018, bevelEnabled: false }).translate(
  0,
  0,
  -width / 2 + 0.009,
)
function buttresses(wall) {
  for (const s of sides)
    for (const face of sides) {
      const v = z + face * (width / 2 + 0.022)
      for (let j = 0; j < 3; j++) {
        const rise = [0.17, 0.52, 0.89][j]
        const n = 9 - j,
          w = run / n
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) * w
          if (rise + 0.29 > height - (u * height) / run + 0.76) continue
          wall(
            s * (span / 2 + u),
            rise,
            v,
            w - 0.017,
            0.344,
            0.087,
            [0xac8256, 0xb68961, stone, 0xba8956][(i + j * 3) % 4],
          )
        }
      }
      for (const u of [0.24, 3.04, 5.84]) {
        const x = s * (span / 2 + u),
          rise = height * (1 - u / run)
        wall(x, rise / 2, v, 0.478, rise, 0.31, 0xb38358)
        wall(x, 0.257, v, 0.578, 0.51, 0.45, 0x97613e)
        wall(x, rise - 0.066, v, 0.606, 0.13, 0.405, bone)
        wall(x, rise - 0.206, v, 0.509, 0.137, 0.337, teal)
        wall(x, rise - 0.323, v, 0.49, 0.048, 0.35, brass)
      }
    }
}

function slope(o, wall) {
  const { x, z, w, d, h, gx } = o
  const rail = o.type === 'bulwark'
  const thickness = rail ? h - (gx ? height / 2 : height) : gx ? 0.13 : h - o.base
  const tilt = Math.atan(gx),
    k = Math.hypot(1, gx)
  const band = (y, t, extra, color) => wall(x, h - y, z, w * k, t, d + extra, color, undefined, 0, 0, tilt)
  if (gx && !rail) wall(x - (Math.sign(gx) * w) / 2, 0, z, 1, 1, 1, stone, wedge, 0, gx > 0 ? 0 : Math.PI)
  band(thickness * 0.5, thickness / k, 0, rail ? stone : 0xb28961)
  if (rail) {
    band(0.055, 0.105, 0.085, bone)
    band(0.175, 0.105, 0.021, teal)
    band(0.24, 0.028, 0.035, brass)
    const n = Math.round(w / 0.66)
    for (let j = 0; j < n; j++) {
      const u = w * ((j + 0.5) / n - 0.5)
      wall(
        x + u,
        h + gx * u - 0.042,
        z,
        (w * k) / n - 0.012,
        0.09,
        d + 0.1,
        j % 3 ? bone : stone,
        undefined,
        0,
        0,
        tilt,
      )
      if (j % 2 === 0)
        wall(x + u, h + gx * u - 0.179, z, 0.067, 0.067, d + 0.033, bone, undefined, 0, 0, Math.PI / 4 + tilt)
    }
  } else {
    for (const s of sides) {
      for (const [off, t, c] of [
        [0.53, 0.085, teal],
        [0.607, 0.038, bone],
      ]) {
        wall(x, h + 0.003, z + s * (d / 2 - off), w * k, 0.009, t, c, undefined, 0, 0, tilt)
      }
    }
    const n = Math.round(w / 0.77)
    for (let i = 1; i < n; i++) {
      const u = w * (i / n - 0.5)
      wall(x + u, h + u * gx + 0.002, z, 0.016, 0.006, d - 1.26, iron, undefined, 0, 0, tilt)
    }
  }
}

export function aqueduct(root, blocks, wall, wood, metal, pipe, mobile) {
  for (const o of blocks) {
    if (o.bridge) slope(o, wall)
    if (o.type === 'abutment') {
      wall(o.x, o.h / 2, z, o.w, o.h, width, stone)
      for (const [y, t, lip, color] of [
        [0.17, 0.34, 0.11, iron],
        [0.39, 0.092, 0.13, bone],
        [0.87, 0.86, 0.047, teal],
        [1.33, 0.068, 0.09, brass],
        [1.41, 0.08, 0.11, bone],
        [1.9, 0.2, 0.14, bone],
      ]) {
        wall(o.x, y, z, o.w + lip, t, width + lip, color)
      }
      for (const s of sides) {
        wall(o.x, 0.87, z + s * (width / 2 + 0.044), 0.214, 0.214, 0.033, brass, undefined, 0, 0, Math.PI / 4)
        wall(o.x, 0.87, z + s * (width / 2 + 0.07), 0.142, 0.142, 0.032, teal, undefined, 0, 0, Math.PI / 4)
      }
    }
    if (!o.vault) continue
    doorway(o, wall)
    // Recessed ribs draw the eye all the way through each barrel vault.
    for (const j of [-1, 0, 1]) {
      const v = z + j * 1.34
      for (let i = -6; i <= 6; i++) {
        const a = (i * Math.PI) / 13
        wall(
          o.x + Math.sin(a) * 1.196,
          o.base + Math.cos(a) * 1.196,
          v,
          0.287,
          0.049,
          0.156,
          (i + j) % 2 ? bone : 0xb37149,
          undefined,
          0,
          0,
          -a,
        )
      }
      for (const s of sides) wall(o.x + s * 1.187, 1.68, v, 0.066, 0.44, 0.157, bone)
    }
    for (const j of [-1, 1]) {
      const v = z + j * 1.34
      metal(o.x, 3.02, v, 0.022, 0.36, 0.022, iron, pipe)
      metal(o.x, 2.732, v, 0.212, 0.313, 0.212, 0xffbb58, pipe, 0, 0, 0, false)
      for (const t of sides) metal(o.x, 2.732 + t * 0.158, v, 0.296, 0.066, 0.296, iron, pipe)
      for (let k = 0; k < 6; k++)
        metal(
          o.x + 0.115 * Math.cos((k * Math.PI) / 3),
          2.73,
          v + 0.115 * Math.sin((k * Math.PI) / 3),
          0.023,
          0.333,
          0.023,
          brass,
        )
      root.userData.lamps?.push([o.x, 2.66, v, 0xffa237, 3.26, 3.65])
    }
    // A darker, irregular stone threshold separates the alley from the sand.
    for (let j = -4; j <= 4; j++) {
      for (let i = -1; i <= 1; i++) {
        wall(
          o.x + i * 0.743,
          -0.043,
          z + j * 0.553,
          0.735,
          0.098,
          0.54,
          [0xb59875, 0x987353, 0xab885c, 0xba966e][(j * 7 + i + 40) % 4],
        )
      }
    }
  }
  for (const s of sides) {
    const v = z + s * (width / 2 + 0.025)
    wall(0, height - 0.128, v, span, 0.19, 0.187, teal)
    wall(0, height - 0.236, v, span, 0.056, 0.23, brass)
    for (let i = -14; i <= 14; i++) {
      wall(i * 0.337, height - 0.123, v + s * 0.099, 0.094, 0.094, 0.021, bone, undefined, 0, 0, Math.PI / 4)
    }
  }
  buttresses(wall)
  standards(root, wood, metal, pipe, mobile)
}
