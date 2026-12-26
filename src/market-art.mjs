import { railcars } from './railcar.mjs'
import { screenArt } from './festival.mjs'
import { cityArt } from './city-art.mjs'
import * as T from 'three'
import { assetURL } from './materials.mjs'

// One indexed draw for all panels in an atlas. u runs along each wall's face.
export function panels(arena, mirror, map, cols, rows) {
  const pos = [],
    uv = [],
    colors = [],
    indices = []
  function add(
    tile,
    x,
    y,
    z,
    w,
    h,
    angle,
    gain = 1,
    [left, top, width, height] = [0.012, 0.012, 0.976, 0.976],
  ) {
    const base = pos.length / 3
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(x + (u - 0.5) * w * Math.cos(angle), y + h * (v - 0.5), z - (u - 0.5) * w * Math.sin(angle))
      uv.push(
        ((tile % cols) + left + u * width) / cols,
        1 - (Math.floor(tile / cols) + top + (1 - v) * height) / rows,
      )
      colors.push(gain, gain, gain)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  add.finish = (extend) => {
    const material = new T.MeshBasicMaterial({ map, vertexColors: true })
    extend?.(arena, { pos, uv, colors, indices }, material)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    map.anisotropy = 4
    const mesh = new T.Mesh(geo, material)
    arena.add(mesh)
    mirror?.add(mesh.clone())
  }
  return add
}
export function fronts(arena, mirror, file) {
  const map = new T.Texture()
  map.colorSpace = T.SRGBColorSpace
  if (typeof Image !== 'undefined')
    arena.userData.ready = Promise.all([
      arena.userData.ready,
      new T.ImageLoader()
        .loadAsync(assetURL(file))
        .then((img) => {
          map.image = img
          map.needsUpdate = true
        })
        .catch(() => console.warn('Shopfront texture unavailable')),
    ])
  return panels(arena, mirror, map, 3, 3)
}

const shops = [
  ['夜 市', 'NIGHT MARKET', '#ff5332'],
  ['東京', 'TOKYO', '#45e5f9'],
  ['居酒屋', 'IZAKAYA', '#ffb968'],
  ['レコード', 'RECORDS', '#fc629d'],
  ['青空', 'AOZORA', '#62caff'],
  ['珈琲', 'COFFEE', '#ffc548'],
  ['ラーメン', 'RAMEN', '#fe7351'],
  ['薬 局', 'PHARMACY', '#5de6d2'],
  ['電 器', 'ELECTRIC', '#7ed4ff'],
  ['焼き鳥', 'YAKITORI', '#ff8765'],
  ['旅 館', 'HOTEL', '#ffa65c'],
  ['音 楽', 'STEREO', '#ec54bb'],
]
export function signs(arena, mirror, texture, index = 12) {
  const atlas = texture(1536, 1024, (c) => {
    if (index === 12) screenArt(c)
    else cityArt(c, index)
    for (let i = 0; i < 12; i++) {
      const [name, en, color] = shops[i]
      const x = (i % 6) * 170,
        y = Math.floor(i / 6) * 512
      c.save()
      c.translate(x + 85, y + 256)
      c.fillStyle = i % 3 === 2 ? '#ffd291' : '#0a1425'
      c.fillRect(-86, -256, 172, 512)
      const ink = i % 3 === 2 ? '#3d0e0b' : color
      c.strokeStyle = c.fillStyle = ink
      c.lineWidth = 5
      c.shadowColor = ink
      c.shadowBlur = i % 3 === 2 ? 0 : 14
      c.strokeRect(-74, -245, 148, 490)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const text = [...name.replaceAll(' ', '')]
      c.font = '900 ' + Math.min(110, 390 / text.length) + 'px sans-serif'
      text.forEach((ch, n) => c.fillText(ch, 0, -210 + ((n + 0.5) * 375) / text.length))
      c.font = '800 23px Arial'
      c.fillText(en, 0, 199, 124)
      c.restore()
    }
  })
  const paint = panels(arena, mirror, atlas, 9, 2)
  const sign = (tile, ...args) => paint(tile < 6 ? tile : tile + 3, ...args)
  if (index === 11)
    sign.ticket = (x, y, z, s) => {
      const angle = s > 0 ? 0 : Math.PI
      paint(6, x, y, z, 3.84, 0.96, angle, 1.73, [0.024, 1.506, 2.952, 0.238])
      // First of fourteen cells. The train shader selects the current ETA.
      paint(6, x + 1.306 * s, y, z + 0.006 * s, 0.874, 0.63, angle, 2.22, [0.018, 1.755, 0.391, 0.114])
    }
  sign.print = (row, ...args) => paint(6, ...args, [0.024, row + 0.012, 2.952, 0.976])
  sign.wide = (row, ...args) =>
    paint(6, ...args, [0.024, row * 0.5 + 0.014, 2.952, index === 13 ? 0.222 : 0.472])
  sign.strip = (row, ...args) => paint(6, ...args, [0.024, row * 0.5 + 0.262, 2.952, 0.226])
  sign.finish = () => paint.finish(index === 11 ? railcars : null)
  return sign
}
// Camera-facing light scatter with a small hot core and wide falloff.
export function halos(arena, texture) {
  const list = []
  const add = (x, y, z, size, color, power, stageIndex = 0) =>
    list.push({ x, y, z, size, color, power, stageIndex })
  add.finish = () => {
    const map = texture(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [v, a] of [
        [0, 1],
        [0.1, 0.74],
        [0.3, 0.24],
        [0.58, 0.06],
        [1, 0],
      ])
        g.addColorStop(v, 'rgba(255,255,255,' + a + ')')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    })
    const material = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const stage = arena.userData.stage
    material.customProgramCacheKey = () => (stage ? 'haze-beams' : 'haze')
    material.onBeforeCompile = (shader) => {
      if (stage) return stage.shader(shader)
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        mvPosition.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*mvPosition;`,
      )
    }
    const lights = new T.InstancedMesh(new T.PlaneGeometry(), material, list.length)
    if (stage)
      lights.geometry.setAttribute(
        'stageIndex',
        new T.InstancedBufferAttribute(new Float32Array(list.map((l) => l.stageIndex)), 1),
      )
    list.forEach(({ x, y, z, size, color, power }, i) => {
      lights.setMatrixAt(i, new T.Matrix4().makeScale(size, size, size).setPosition(x, y, z))
      lights.setColorAt(i, new T.Color(color).multiplyScalar(power))
    })
    arena.add(lights)
    arena.userData.haze = lights
  }
  return add
}
