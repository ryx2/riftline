import { Vector3 } from 'three'

export function shade(scene, samples = 80, size = 1024) {
  const depth = new Float32Array(size * size)
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()

  // Project the whole assembly from points evenly spread over a sphere.
  // Weight visible sky by the surface cosine. The depth bias accounts for the
  // slope across one texel so broad faces don't cast shadows on themselves.
  scene.updateMatrixWorld()
  const parts = scene.children.map((piece) => {
    const g = piece.geometry,
      { position, normal } = g.attributes
    const p = [],
      n = []
    for (let i = 0; i < position.count; i++) {
      p.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(piece.matrixWorld))
      n.push(new Vector3().fromBufferAttribute(normal, i).transformDirection(piece.matrixWorld))
    }
    return {
      piece,
      p,
      n,
      index: g.index.array,
      uv: new Float32Array(3 * p.length),
      weight: new Float32Array(p.length),
      dark: new Float32Array(p.length),
    }
  })
  for (let pass = 0; pass < samples; pass++) {
    const h = 1 - (2 * (pass + 0.5)) / samples,
      r = Math.sqrt(1 - h * h),
      angle = pass * 2.399963229728653
    c.set(r * Math.cos(angle), h, r * Math.sin(angle))
    a.set(c.z, 0, -c.x).normalize()
    b.crossVectors(c, a)
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity
    for (const { p, uv } of parts)
      for (let j = 0; j < p.length; j++) {
        const pos = p[j]
        const x = pos.dot(a),
          y = pos.dot(b)
        uv[j * 3] = x
        uv[j * 3 + 1] = y
        uv[j * 3 + 2] = pos.dot(c)
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    const sx = (size - 3) / (maxX - minX),
      sy = (size - 3) / (maxY - minY)
    depth.fill(-Infinity)
    for (const { uv, index } of parts) {
      for (let i = 0; i < uv.length; i += 3) {
        uv[i] = 1 + (uv[i] - minX) * sx
        uv[i + 1] = 1 + (uv[i + 1] - minY) * sy
      }
      for (let i = 0; i < index.length; i += 3) {
        const l = 3 * index[i],
          m = 3 * index[i + 1],
          o = 3 * index[i + 2]
        const x = uv[l],
          y = uv[l + 1],
          z = uv[l + 2]
        const dx = uv[m] - x,
          dy = uv[m + 1] - y,
          dz = uv[m + 2] - z
        const ex = uv[o] - x,
          ey = uv[o + 1] - y,
          ez = uv[o + 2] - z
        const det = dx * ey - dy * ex
        if (Math.abs(det) < 1e-6) continue
        const lo = Math.ceil(Math.min(x, uv[m], uv[o])),
          hi = Math.floor(Math.max(x, uv[m], uv[o]))
        const top = Math.ceil(Math.min(y, uv[m + 1], uv[o + 1])),
          bottom = Math.floor(Math.max(y, uv[m + 1], uv[o + 1]))
        for (let row = top; row <= bottom; row++) {
          const offset = row * size
          for (let col = lo; col <= hi; col++) {
            const u = ((col - x) * ey - (row - y) * ex) / det,
              v = ((row - y) * dx - (col - x) * dy) / det
            if (u >= 0 && v >= 0 && u + v <= 1)
              depth[offset + col] = Math.max(depth[offset + col], z + u * dz + v * ez)
          }
        }
      }
    }
    for (const { uv, n, weight, dark } of parts)
      for (let j = 0; j < n.length; j++) {
        const cos = n[j].dot(c)
        if (cos < 0.06) continue
        const bias = 0.0006 + (0.72 * (Math.abs(n[j].dot(a)) / sx + Math.abs(n[j].dot(b)) / sy)) / cos
        const z = depth[Math.round(uv[j * 3]) + size * Math.round(uv[j * 3 + 1])] - uv[3 * j + 2]
        weight[j] += cos
        if (z > bias) dark[j] += cos / (1 + z * 4)
      }
  }
  return parts
}
