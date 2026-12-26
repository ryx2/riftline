import * as T from 'three'
import { cell, width, depth, layers, columns, atlasPixel } from '../src/sky-grid.mjs'
const area = width * depth
// Include high tree crowns and roof peaks even though we only sample
// inside the lower eight metres during a match.
const height = layers + 20
export function occupancy(root, [sunX, sunY, sunZ]) {
  const shadow = new Float32Array(area)
  const plane = 1.4 / cell
  function project(p) {
    p[0] -= ((p[2] - plane) * sunX) / sunY
    p[1] -= ((p[2] - plane) * sunZ) / sunY
  }
  const grid = new Float32Array(area * height)
  const extents = [width, depth, height],
    stride = [1, width, area]
  const a = [0, 0, 0],
    b = [0, 0, 0],
    c = [0, 0, 0]
  const transform = new T.Matrix4(),
    vertex = new T.Vector3()
  function point(dest, positions, i) {
    vertex.fromBufferAttribute(positions, i).applyMatrix4(transform)
    dest[0] = vertex.x / cell + width * 0.5
    dest[1] = vertex.z / cell + depth * 0.5
    dest[2] = vertex.y / cell
  }
  // Project onto the dominant plane. Thin rails and the undersides of
  // arches remain independent of whatever sits above or below them.
  function triangle(alpha) {
    if (Math.max(a[2], b[2], c[2]) < 0.38) return
    const x = b[0] - a[0],
      z = b[1] - a[1],
      y = b[2] - a[2]
    const u = c[0] - a[0],
      v = c[1] - a[1],
      w = c[2] - a[2]
    const nx = Math.abs(z * w - y * v),
      nz = Math.abs(x * w - y * u),
      ny = Math.abs(x * v - z * u)
    raster(ny >= nx && ny >= nz ? 2 : nx >= nz ? 0 : 1, alpha, false)
    // Shear into the sun's frame to test direct light on the hands.
    if (Math.max(a[2], b[2], c[2]) > plane) {
      project(a)
      project(b)
      project(c)
      raster(2, alpha, true)
    }
  }
  function raster(k, alpha, direct) {
    const i = (k + 1) % 3,
      j = (k + 2) % 3
    const p = b[i] - a[i],
      q = b[j] - a[j],
      r = c[i] - a[i],
      s = c[j] - a[j]
    const det = p * s - q * r
    if (Math.abs(det) < 1e-6) return
    const right = Math.min(extents[i] - 1, Math.max(a[i], b[i], c[i]) - 0.5)
    const top = Math.min(extents[j] - 1, Math.max(a[j], b[j], c[j]) - 0.5)
    const left = Math.max(0, Math.ceil(Math.min(a[i], b[i], c[i]) - 0.5))
    const bottom = Math.max(0, Math.ceil(Math.min(a[j], b[j], c[j]) - 0.5))
    for (let t = bottom; t <= top; t++)
      for (let h = left; h <= right; h++) {
        const dx = h + 0.5 - a[i],
          dy = t + 0.5 - a[j]
        const f = (dx * s - dy * r) / det,
          g = (dy * p - dx * q) / det
        if (f < 0 || g < 0 || f + g > 1) continue
        const coord = a[k] + f * (b[k] - a[k]) + g * (c[k] - a[k])
        if (direct) {
          if (coord > plane) {
            const n = t * width + h
            shadow[n] += (1 - shadow[n]) * alpha
          }
          continue
        }
        const d = Math.floor(coord)
        if (d < 0 || d >= extents[k]) continue
        const n = h * stride[i] + t * stride[j] + d * stride[k]
        grid[n] = Math.max(grid[n], alpha)
      }
  }
  root.updateMatrixWorld(true)
  root.traverseVisible((node) => {
    if (!node.isMesh || node.material.transparent || node.material.isMeshBasicMaterial) return
    const {
      index,
      attributes: { position },
    } = node.geometry
    const count = index ? index.count : position.count
    const opacity = node.material.alphaTest > 0.01 ? 0.085 : 1
    for (let n = 0; n < (node.isInstancedMesh ? node.count : 1); n++) {
      if (node.isInstancedMesh) {
        node.getMatrixAt(n, transform)
        transform.premultiply(node.matrixWorld)
      } else transform.copy(node.matrixWorld)
      for (let i = 0; i < count; i += 3) {
        point(a, position, index ? index.getX(i) : i)
        point(b, position, index ? index.getX(i + 1) : i + 1)
        point(c, position, index ? index.getX(i + 2) : i + 2)
        triangle(opacity)
      }
    }
  })
  return { grid, shadow }
}

// Sweep downward through the scene, following a Fibonacci hemisphere of
// sky directions. Each slice bilinearly samples the previous slice's
// transmittance. A distance falloff approximates diffuse fill from afar.
export function bake({ grid, shadow }, samples = 48) {
  const field = new Float32Array(area * layers)
  let prev = new Float32Array(area),
    next = new Float32Array(area)
  for (let ray = 0; ray < samples; ray++) {
    const y = 0.15 + (0.85 * (ray + 0.5)) / samples
    const phi = ray * 2.3999632
    const m = Math.sqrt(1 - y * y) / y
    const dx = Math.cos(phi) * m,
      dz = Math.sin(phi) * m
    const sx = Math.floor(dx),
      sz = Math.floor(dz)
    const fx = dx - sx,
      fz = dz - sz
    const loss = Math.exp(-cell / (y * 12))
    prev.fill(0)
    for (let h = height - 1; h >= 0; h--) {
      for (let z = 0; z < depth; z++) {
        const valid = z + sz >= 0 && z + sz < depth - 1
        for (let x = 0; x < width; x++) {
          const n = z * width + x
          const ix = n + sz * width + sx
          let shade = 0
          if (valid && x + sx >= 0 && x + sx < width - 1) {
            shade =
              loss *
              ((1 - fz) * ((1 - fx) * prev[ix] + fx * prev[ix + 1]) +
                fz * ((1 - fx) * prev[ix + width] + fx * prev[ix + width + 1]))
          }
          const idx = h * area + n
          if (h < layers - 1) field[idx] += shade / samples
          const wall = grid[idx]
          next[n] = wall + shade * (1 - wall)
        }
      }
      ;[prev, next] = [next, prev]
    }
  }
  field.set(shadow, area * (layers - 1))
  return field
}
export function encode(field) {
  const c = document.createElement('canvas')
  c.width = width * columns
  c.height = (depth * layers) / columns
  const ctx = c.getContext('2d'),
    image = ctx.createImageData(c.width, c.height)
  for (let y = 0; y < layers; y++)
    for (let z = 0; z < depth; z++)
      for (let x = 0; x < width; x++) {
        const i = 4 * atlasPixel(x, z, y)
        image.data[i] = image.data[i + 1] = image.data[i + 2] = 255 * (1 - field[y * area + z * width + x])
        image.data[i + 3] = 255
      }
  ctx.putImageData(image, 0, 0)
  return c.toDataURL('image/webp', 0.82).split(',')[1]
}
