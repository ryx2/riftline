import * as T from 'three'
import { finishTile } from './finishes.mjs'
import { skid } from './freight.mjs'

const sides = [-1, 1]
const colors = [0xe17b25, 0xb43d28, 0x85a654, 0xdbad47]
const half = Math.PI / 2

// A single instanced draw handles the street stalls and open baskets.
// A slight indentation at the stem and a waxy highlight soften the silhouette.
export function orchard(arena, pack, mobile) {
  const shape = new T.SphereGeometry(0.5, mobile ? 8 : 10, mobile ? 4 : 6)
  const position = shape.attributes.position
  for (let i = 0; i < position.count; i++) if (position.getY(i) > 0.49) position.setY(i, 0.411)
  const peel = new T.MeshStandardMaterial({ roughness: 0.36 })
  peel.onBeforeCompile = (shader) => {
    shader.uniforms.skinNoise = { value: finishTile() }
    const header = 'varying vec3 vFruit;\n'
    shader.vertexShader =
      header +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vFruit=position;
    `,
      )
    shader.fragmentShader =
      header +
      'uniform sampler2D skinNoise;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec4 skin=texture2D(skinNoise,vFruit.xz*.51+vFruit.y*.33);
      float stem=smoothstep(.064,.09,length(vFruit.xz));
      diffuseColor.rgb*=mix(.4,1.28,smoothstep(-.28,.26,vFruit.y))*(.45+.6*skin.b+.44*skin.r);
      diffuseColor.rgb=mix(vec3(.07,.035,.008),diffuseColor.rgb,stem);
      diffuseColor.rgb+=vec3(.12,.07,.01)*skin.g;
    `,
      )
  }
  const batch = pack(arena, false, peel)
  const put = (x, y, z, w, h, d, color, yaw = 0) => batch(x, y, z, w, h, d, color, shape, 0, yaw)
  put.finish = () => batch.end()
  arena.userData.disposeFruit = () => {
    shape.dispose()
    peel.dispose()
  }
  return put
}

// Leave the original lane and cover height intact. The four piles have
// independent orientations, recessed centers and a common forklift pallet.
export function produce(load, wood, metal, detail, goods, fruit, mobile, timber, put) {
  const { x, z, w, d, h } = load
  let seed = Math.floor((x + 30) * 793 + (z + 30) * 291)
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const first = Math.floor(random() * 4)
  skid(wood, x, z, w, d)
  for (const sx of sides)
    for (const sz of sides) {
      seed = Math.floor((x + 31) * 461 + (z + 31) * 1543 + sx * 683 + sz * 857)
      const px = x + sx * w * 0.25,
        pz = z + sz * d * 0.25
      const width = w * 0.5 - 0.035,
        depth = d * 0.5 - 0.035
      const base = 0.145
      const boxed = timber && sx === 1
      const layers = boxed ? 2 : 3
      const top = h - 0.025 - random() * 0.052
      const rise = (top - base) / layers
      const tint = random() < 0.6 ? 0x386095 : 0x214777
      const paint = boxed ? 0x9b6944 : tint
      const draw = boxed ? wood : metal
      const yaw = (random() - 0.5) * 0.045
      for (let j = 0; j < layers; j++) {
        const y = base + rise * j
        const rot = yaw + (random() - 0.5) * (j === layers - 1 ? 0.068 : 0.018)
        const edge = y + rise
        const inner = rise - (j === layers - 1 ? 0.087 : 0.024)
        draw(
          px,
          y + inner / 2,
          pz,
          width - 0.077,
          inner,
          depth - 0.077,
          boxed ? 0x76462b : 0x101b2a,
          undefined,
          0,
          rot,
        )
        for (const t of sides)
          for (const s of sides) {
            const dx = t * (width / 2 - 0.03),
              dz = s * (depth / 2 - 0.03)
            draw(
              px + Math.cos(rot) * dx + Math.sin(rot) * dz,
              y + rise * 0.5,
              pz - Math.sin(rot) * dx + Math.cos(rot) * dz,
              0.055,
              rise - 0.008,
              0.055,
              paint,
              undefined,
              0,
              rot,
            )
          }
        for (let f = 0; f < 4; f++) {
          const angle = f * half + rot
          const breadth = f % 2 ? depth : width,
            offset = (f % 2 ? width : depth) * 0.5
          const nx = Math.sin(angle),
            nz = Math.cos(angle)
          const ox = px + nx * (offset - 0.019),
            oz = pz + nz * (offset - 0.019)
          draw(ox, edge - 0.02, oz, breadth, 0.036, 0.04, paint, undefined, 0, angle)
          // Only the two outward panels per basket need full label detail.
          if (
            (f === 0 && sz === -1) ||
            (f === 1 && sx === -1) ||
            (f === 2 && sz === 1) ||
            (f === 3 && sx === 1)
          )
            continue
          const gain = (0.33 + 0.19 * random()) * (0.78 + 0.11 * j)
          if (boxed) {
            goods(0, ox, y + rise * 0.5, oz, breadth - 0.056, rise - 0.023, angle, gain)
            for (const side of sides)
              metal(
                ox + nz * side * breadth * 0.37 + nx * 0.015,
                y + rise * 0.5,
                oz - nx * side * breadth * 0.37 + nz * 0.015,
                0.025,
                rise,
                0.021,
                0x595553,
                undefined,
                0,
                angle,
              )
          } else {
            // Reuse one cropped basket face, preserving the worn vents and paper labels.
            const tile = Math.floor(random() * 6)
            const u = (tile % 2) * 0.5,
              v = Math.floor(tile / 2) / 3
            goods(1, ox, y + rise * 0.49, oz, breadth - 0.053, rise - 0.012, angle, gain, [
              u + 0.013,
              v + 0.012,
              0.474,
              0.307,
            ])
            draw(ox, y + 0.018, oz, breadth - 0.012, 0.029, 0.047, paint, undefined, 0, angle)
            for (const side of sides)
              draw(
                ox + nz * side * breadth * 0.348 + nx * 0.013,
                y + rise * 0.5,
                oz - nx * side * breadth * 0.348 + nz * 0.013,
                0.017,
                rise - 0.024,
                0.027,
                tint,
                undefined,
                0,
                angle,
              )
          }
        }
      }
      if (boxed) {
        for (let i = -3; i <= 3; i++) {
          const shift = (i * (depth - 0.085)) / 7
          wood(
            px + shift * Math.sin(yaw),
            top - 0.052,
            pz + shift * Math.cos(yaw),
            width - 0.052,
            0.05,
            (depth - 0.085) / 7 - 0.007,
            0x956138,
            undefined,
            0,
            yaw,
          )
        }
        continue
      }
      // Offset rows along the bed, with a smaller crown and stems above it.
      const variety = (first + (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0)) % 4
      const n = mobile ? 5 : 6
      const size = (Math.min(width, depth) * 0.91) / n
      for (let i = 0; i < n; i++)
        for (let k = 0; k < n; k++) {
          const a = (i + 0.5) / n - 0.5,
            b = (k + 0.5) / n - 0.5
          const cx = px + a * (width - 0.092) + (random() - 0.5) * 0.031,
            cz = pz + b * (depth - 0.092) + (random() - 0.5) * 0.031
          const y = top - 0.068 + 0.082 * (1 - 3 * (a * a + b * b)) + (random() - 0.5) * 0.041
          const radius = size * (0.94 + 0.13 * random())
          const tint = new T.Color(colors[variety]).offsetHSL(
            (random() - 0.5) * 0.046,
            0,
            (random() - 0.5) * 0.14,
          )
          put(cx, y, cz, radius, radius * (0.84 + 0.22 * random()), radius, tint, random() * Math.PI)
          if (random() > 0.61)
            detail(
              cx + 0.014,
              y + radius * 0.421,
              cz,
              0.074,
              0.012,
              0.027,
              0x51772b,
              fruit,
              0.19,
              random() * 3,
              0.34,
            )
        }
    }
}
