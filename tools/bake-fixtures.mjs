import * as T from 'three'
import { width, depth, cell } from '../src/sky-grid.mjs'
import { pixel, w, d, h, spacing } from '../src/fixtures.mjs'

// Scatter light from the fixture positions exported by the actual arena.
// March toward each probe through the higher resolution sky occupancy.
// Skip the fixture housing and let the endpoint lie against a wall.
export function illuminate(grid, sources) {
  const field = new Float32Array(w * d * h * 3)
  for (const [x, y, z, tint, energy, radius] of sources) {
    const color = new T.Color(tint)
    const cx = x / spacing + w / 2,
      cy = y / spacing,
      cz = z / spacing + d / 2,
      r = radius / spacing
    for (let j = Math.max(0, Math.floor(cy - r)); j < Math.min(h, cy + r); j++)
      for (let k = Math.max(0, Math.floor(cz - r)); k < Math.min(d, cz + r); k++)
        for (let i = Math.max(0, Math.floor(cx - r)); i < Math.min(w, cx + r); i++) {
          const dx = i + 0.5 - cx,
            dy = j + 0.5 - cy,
            dz = k + 0.5 - cz
          const dist2 = dx * dx + dy * dy + dz * dz
          if (dist2 >= r * r) continue
          let weight = (energy * (1 - dist2 / (r * r)) ** 2) / (1 + dist2 * spacing * spacing)
          const steps = Math.ceil((Math.sqrt(dist2) * spacing) / (cell * 0.75))
          for (let n = 3; n < steps - 1; n++) {
            const f = n / steps
            const a = Math.floor(2 * (cx + dx * f)),
              b = Math.floor(2 * (cy + dy * f)),
              c = Math.floor(2 * (cz + dz * f))
            if (a < 0 || a >= width || c < 0 || c >= depth || b < 0) continue
            weight *= 1 - (grid[(b * depth + c) * width + a] || 0)
            if (!weight) break
          }
          const p = 3 * ((j * d + k) * w + i)
          field[p] += weight * color.r
          field[p + 1] += weight * color.g
          field[p + 2] += weight * color.b
        }
  }
  return field
}
export function encodeLights(field) {
  const c = document.createElement('canvas')
  c.width = 4 * w
  c.height = 4 * d
  const ctx = c.getContext('2d'),
    image = ctx.createImageData(c.width, c.height)
  for (let y = 0; y < h; y++)
    for (let z = 0; z < d; z++)
      for (let x = 0; x < w; x++) {
        const p = 4 * pixel(x, z, y),
          i = 3 * ((y * d + z) * w + x)
        for (let k = 0; k < 3; k++) image.data[p + k] = 255 * Math.sqrt(field[i + k])
        image.data[p + 3] = 255
      }
  ctx.putImageData(image, 0, 0)
  return c.toDataURL('image/webp', 0.92).split(',')[1]
}
