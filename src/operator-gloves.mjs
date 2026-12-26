import * as T from 'three'

// Both wrists follow weapon space, including the rotation of the support
// hand during a reload. Model each finger as a series of elliptical sections.
// Dimensions here are millimeters relative to the corresponding wrist.
function glove(left) {
  const points = [],
    faces = [],
    tones = []
  const V = T.Vector3
  function section(path, shade = 1, sides = 7, pole = [0, 1, 0]) {
    const axis = new V(...pole),
      across = new V(),
      center = new V(),
      tangent = new V()
    const centers = path.map(([x, y, z]) => new V(x, y, z))
    for (let i = 0; i < path.length; i++) {
      const [, , , a, b = a, light = 1] = path[i]
      tangent.subVectors(centers[Math.min(i + 1, path.length - 1)], centers[Math.max(0, i - 1)]).normalize()
      across.crossVectors(tangent, axis).normalize()
      axis.crossVectors(across, tangent)
      const first = tones.length
      for (let j = 0; j < sides; j++) {
        const t = (j * Math.PI * 2) / sides
        center
          .copy(centers[i])
          .addScaledVector(axis, a * Math.cos(t))
          .addScaledVector(across, b * Math.sin(t))
        points.push(center.x * 0.001, center.y * 0.001, center.z * 0.001)
        tones.push(shade * light)
        if (!i) continue
        const k = first + j,
          l = first + ((j + 1) % sides)
        faces.push(k - sides, l - sides, k, k, l - sides, l)
      }
    }
  }
  // Anchor the knit cuff to the forearm, so flexing the wrist cannot
  // pull the glove off the sleeve. The arm runs down and forward in bind pose.
  const side = left ? -1 : 1
  section(
    [
      [-side * 10, 54, 25, 4],
      [-side * 7, 35, 17, 50],
      [-side * 4, 19, 9, 56],
      [-side * 3, 14, 7, 57, 57, 0.55],
      [0, 0, 0, 55],
      [side * 2, -12, -6, 50],
      [side * 4, -25, -12, 42],
      [side * 6, -36, -18, 23],
      [side * 7, -40, -19, 1],
    ],
    0.65,
    12,
    [1, 0, 0],
  )
  const cuff = tones.length
  // A ribbed closure overlaps the cuff as the wrist turns.
  section(
    [
      [0, 0, 42, 10, 10],
      [0, 0, 27, 44, 46],
      [0, 0, 19, 49, 50, 0.42],
      [0, 0, 14, 50, 50],
      [0, 0, -2, 50, 49],
      [0, 0, -5, 48, 48, 0.38],
      [0, 0, -9, 45, 45],
      [0, 0, -13, 42, 40],
      [0, 0, -14, 1, 1],
    ],
    0.66,
    12,
  )
  if (left) {
    // Palm under the fore-end. The outside of the four fingers curls up
    // the opposite flank, with the thumb higher on the near side.
    section(
      [
        [0, 0, 12, 33, 34],
        [6, -1, -13, 36, 32],
        [14, -3, -36, 32, 28],
        [26, -7, -59, 27, 29],
        [28, -9, -82, 21, 21],
        [30, -10, -91, 5, 5],
      ],
      1,
      10,
    )
    for (let j = 0; j < 4; j++) {
      const z = -80 + j * 21,
        tip = [55, 61, 53, 39][j]
      section(
        [
          [14, -8, z, 13],
          [33, -18, z, 13],
          [60, -17, z, 12.8, 12, 0.69],
          [83, -11, z, 12.5],
          [94, 3, z, 11, 11, 0.68],
          [96, tip * 0.56, z, 11],
          [91, tip - 5, z, 10],
          [86, tip, z, 4],
        ],
        1.12,
      )
      section(
        [
          [44, -26, z, 5, 6],
          [55, -28, z, 6, 8],
          [72, -24, z, 4, 7],
          [76, -21, z, 1, 3],
        ],
        0.45,
        6,
      )
    }
    section(
      [
        [4, -1, -9, 18],
        [10, 16, -27, 18],
        [13, 37, -46, 15],
        [16, 52, -65, 13, 13, 0.6],
        [21, 58, -92, 12],
        [27, 54, -101, 4],
      ],
      1.13,
      8,
      [1, 0, 0],
    )
    section(
      [
        [-14, 4, -12, 12, 6],
        [-13, 6, -28, 20, 8],
        [-7, 6, -55, 17, 7],
        [2, 7, -70, 4, 4],
      ],
      0.52,
      8,
    )
  } else {
    // Heel and back of the firing hand, raised knuckles and trigger finger.
    section(
      [
        [0, 0, 12, 32, 31],
        [1, 0, -17, 41, 31],
        [0, -1, -41, 46, 24],
        [-1, -3, -69, 45, 21],
        [-4, -5, -90, 40, 17],
        [-7, -5, -101, 9, 8],
      ],
      1,
      10,
    )
    section(
      [
        [21, -3, -16, 8, 6],
        [25, 0, -30, 27, 7],
        [24, 0, -63, 31, 7],
        [18, 0, -79, 10, 3],
      ],
      0.57,
      8,
    )
    for (let j = 0; j < 4; j++) {
      const y = 27 - j * 22
      const len = 123 - j * 3
      section(
        [
          [13, y, -61, 6, 4],
          [19, y, -78, 11, 9],
          [16, y, -91, 9, 6],
          [12, y, -97, 3, 3],
        ],
        0.44,
        6,
      )
      if (j === 0) {
        section(
          [
            [0, y, -76, 14],
            [0, y + 5, -99, 12],
            [0, y + 8, -132, 11, 11, 0.72],
            [-8, y + 8, -151, 11],
            [-24, y + 8, -156, 10],
            [-36, y + 8, -150, 4],
          ],
          1.16,
        )
      } else {
        section(
          [
            [0, y, -78, 13],
            [-2, y, -98, 12],
            [-9, y, -len, 12, 12, 0.78],
            [-25, y, -len - 10, 12],
            [-49, y, -len - 11, 11, 11, 0.71],
            [-67, y, -len, 11],
            [-73, y, -len + 16, 9],
            [-72, y, -len + 20, 4],
          ],
          1.12,
        )
      }
    }
    section(
      [
        [0, 9, -28, 23],
        [-21, 23, -49, 20],
        [-47, 27, -56, 16],
        [-67, 27, -72, 14, 14, 0.66],
        [-71, 20, -98, 13],
        [-71, 16, -109, 4],
      ],
      1.05,
      8,
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return { geo, tones, cuff }
}

// Bake both gloves into the existing skinned draw. Keep the original mesh
// available for the coarse ground shadow. The model uses interleaved data.
export function fitGloves(body, skeleton) {
  const src = body.attributes
  const index = body.index.array
  const pieces = ['handL', 'handR'].map((name, i) => {
    const id = skeleton.bones.findIndex((b) => b.name === name)
    const bind = skeleton.boneInverses[id].clone().invert()
    const { geo, tones, cuff } = glove(!i)
    geo.applyMatrix4(bind)
    return { id, geo, tones, cuff, arm: skeleton.bones.indexOf(skeleton.bones[id].parent) }
  })
  const hand = (i) => pieces.some(({ id }) => src.skinIndex.getX(i) === id)
  const indices = []
  const edge = new Map()
  // Only mixed hand/sleeve edges can border the cut. Shared edges cancel.
  function boundary(a, b) {
    if (hand(a) === hand(b)) return
    const key = Math.min(a, b) * src.position.count + Math.max(a, b)
    if (!edge.delete(key)) edge.set(key, [a, b])
  }
  for (let i = 0; i < index.length; i += 3) {
    if (hand(index[i]) + hand(index[i + 1]) + hand(index[i + 2]) < 2) {
      indices.push(index[i], index[i + 1], index[i + 2])
      boundary(index[i], index[i + 1])
      boundary(index[i + 1], index[i + 2])
      boundary(index[i + 2], index[i])
    }
  }
  const count = src.position.count + pieces[0].tones.length + pieces[1].tones.length + pieces.length
  const out = {}
  for (const [name, a] of Object.entries(src)) {
    const data = new a.array.constructor(count * a.itemSize)
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < a.itemSize; k++) data[i * a.itemSize + k] = a.getComponent(i, k)
    out[name] = new T.BufferAttribute(data, a.itemSize, a.normalized)
  }
  // Keep the last rows of the original sleeve on the forearm side of the seam.
  for (let i = 0; i < src.position.count; i++) {
    for (const { id, arm } of pieces) {
      if (src.skinIndex.getX(i) !== id && src.skinIndex.getX(i) !== arm) continue
      if (src.skinIndex.getX(i) === id || src.skinIndex.getY(i) === id) {
        out.skinIndex.setXYZW(i, arm, 0, 0, 0)
        out.skinWeight.setXYZW(i, 1, 0, 0, 0)
      }
    }
  }
  let start = src.position.count
  for (const { id, geo, tones, cuff, arm } of pieces) {
    for (const n of ['position', 'normal']) out[n].array.set(geo.attributes[n].array, start * 3)
    for (let i = 0; i < tones.length; i++) {
      out.skinIndex.setX(start + i, i < cuff ? arm : id)
      out.skinWeight.setX(start + i, 1)
      out.uv.setXY(start + i, -8, tones[i])
    }
    for (const k of geo.index.array) indices.push(start + k)
    start += tones.length
  }
  // Close each exposed cuff with a fan recessed into the sleeve. Use
  // forearm weights on both sides so it stays closed at full extension.
  for (const { id, arm } of pieces) {
    const wrist = new T.Vector3().setFromMatrixPosition(skeleton.boneInverses[id].clone().invert())
    const elbow = new T.Vector3().setFromMatrixPosition(skeleton.boneInverses[arm].clone().invert())
    const n = wrist.clone().sub(elbow).normalize()
    wrist.addScaledVector(n, -0.018)
    out.position.setXYZ(start, wrist.x, wrist.y, wrist.z)
    out.normal.setXYZ(start, n.x, n.y, n.z)
    out.skinIndex.setX(start, arm)
    out.skinWeight.setX(start, 1)
    out.uv.setXY(start, -8, 0.24)
    for (const [a, b] of edge.values()) {
      if (src.skinIndex.getX(a) === id || src.skinIndex.getX(b) === id) indices.push(b, a, start)
    }
    start++
  }
  for (const [name, a] of Object.entries(out)) body.setAttribute(name, a)
  body.setIndex(indices)
}
