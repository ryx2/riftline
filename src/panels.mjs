import * as T from 'three'
import { assetURL } from './materials.mjs'

// Bake exterior panels into a single indexed mesh per texture sheet. Each
// panel is placed in a local frame whose positive Z points out of the wall.
export function siding(root, file, cols = 3, rows = 3, metalness = 0.13, decorate) {
  const map = file.isTexture ? file : new T.Texture()
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  let mesh
  if (!file.isTexture && typeof Image !== 'undefined') {
    const ready = new T.ImageLoader()
      .loadAsync(assetURL(file))
      .then((image) => {
        map.image = decorate ? decorate(image) : image
        map.needsUpdate = true
      })
      .catch(() => {
        // Preserve the underlying solid geometry if a texture fails.
        if (panel.structural) {
          // A ship shell needs to remain opaque when the paint is offline.
          mesh.material.map = null
          map.dispose()
          mesh.material.needsUpdate = true
        } else mesh.visible = false
        console.warn('Panel texture unavailable', file)
      })
    root.userData.ready = Promise.all([root.userData.ready, ready])
  }
  const material = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.79, metalness })
  const pos = [],
    uv = [],
    indices = [],
    colors = []
  function panel(
    tile,
    x,
    y,
    z,
    w,
    h,
    yaw = 0,
    { tint = 0xffffff, brightness = 1, folds = 0, rise = 0, tilt = 0, rowsHigh = 1, rowOffset = 0 } = {},
  ) {
    const color = new T.Color(tint).multiplyScalar(brightness)
    const sn = Math.sin(yaw),
      cs = Math.cos(yaw),
      slope = Math.sin(tilt),
      run = Math.cos(tilt)
    const sections = folds ? folds * 6 : 1
    const pad = 0.009
    for (let j = 0; j <= sections; j++) {
      const u = j / sections,
        dx = (u - 0.5) * w
      const depth = folds ? [0, 0, 0.033, 0.033, 0.033, 0][j % 6] : 0
      const base = pos.length / 3
      for (let v = 0; v <= 1; v++) {
        const dy = h * (v - 0.5) + rise * v * (1 - Math.abs(u - 0.5) * 2)
        const dz = depth * run + dy * slope,
          py = y + dy * run - depth * slope
        pos.push(x + cs * dx + sn * dz, py, z - sn * dx + cs * dz)
        uv.push(
          ((tile % cols) + pad + (1 - 2 * pad) * u) / cols,
          1 - (Math.floor(tile / cols) + rowOffset + rowsHigh - pad - v * (rowsHigh - 2 * pad)) / rows,
        )
        const ao = (py < 0.16 ? 0.61 : 1) * (depth > 0 ? 1.04 : 1)
        colors.push(color.r * ao, color.g * ao, color.b * ao)
      }
      if (j) indices.push(base - 2, base, base + 1, base - 2, base + 1, base - 1)
    }
  }
  // A tapered plate can share the warehouse atlas and draw call. Use
  // the same diagonal as the two triangles checked by the simulation.
  panel.plate = (tile, points, tint) => {
    panel.structural = true
    const start = pos.length / 3
    const color = new T.Color(tint)
    for (let i = 0; i < 4; i++) {
      pos.push(...points[i])
      colors.push(color.r, color.g, color.b)
      uv.push(
        ((tile % cols) + (i === 1 || i === 2 ? 0.986 : 0.014)) / cols,
        1 - (Math.floor(tile / cols) + (i < 2 ? 0.986 : 0.014)) / rows,
      )
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  panel.map = map
  panel.finish = () => {
    const geo = new T.BufferGeometry()
    for (const [name, values, count] of [
      ['position', pos, 3],
      ['uv', uv, 2],
      ['color', colors, 3],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(values, count))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    mesh = new T.Mesh(geo, material)
    mesh.castShadow = !!panel.structural
    mesh.receiveShadow = true
    root.add(mesh)
  }
  return panel
}
