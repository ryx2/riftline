import * as T from 'three'

// Sixty-four panes by 32 floors. Neighboring panes share a tenant's
// light temperature and ceiling strips, but have their own blinds.
function offices(c, random) {
  c.fillStyle = '#0b101c'
  c.fillRect(0, 0, 1024, 1024)
  for (let row = 0; row < 32; row++) {
    const y = row * 32
    const open = random()
    const strip = row % 8 === 7
    let remaining = 0,
      lit,
      light,
      glass
    for (let col = 0; col < 64; col++) {
      const x = 16 * col
      if (!remaining) {
        remaining = 1 + Math.floor(random() * 6)
        lit = random() < 0.055 + open * open * 0.51
        light = ['#8fbbea', '#ffb46a', '#b7ddf0', '#a4c9c5', '#ffdcaa'][Math.floor(random() * 5)]
        glass = ['#182535', '#0d1a2c', '#233249', '#101931'][Math.floor(random() * 4)]
      }
      remaining--
      c.fillStyle = glass
      c.fillRect(x + 1, y + 3, 15, 25)
      if (strip) {
        c.fillStyle = '#141d29'
        c.fillRect(x, y, 16, 32)
        c.fillStyle = '#030811'
        for (let k = 4; k < 26; k += 4) c.fillRect(x + 1, y + k, 15, 2)
      } else if (lit && random() > 0.11) {
        const top = y + 3 + Math.floor(random() * 9)
        c.fillStyle = light
        c.globalAlpha = 0.32 + random() * 0.59
        c.fillRect(x + 1, top, 14, 26 - top + y)
        c.globalAlpha = 0.96
        c.fillRect(x + 1, top, 14, 2)
        c.fillStyle = '#0c1425'
        c.globalAlpha = 0.4
        c.fillRect(x + 1, y + 21, 14, 6)
        if (random() < 0.44) c.fillRect(x + random() * 8, y + 15, 5, 12)
        if (random() < 0.22) for (let k = 0; k < 4; k++) c.fillRect(x + 1, top + 3 * k, 14, 1)
        c.globalAlpha = 1
      }
      c.fillStyle = '#2b3644'
      c.fillRect(x, y + 29, 16, 1)
      if (col % 5 === 0) c.fillRect(x, y, 2, 32)
    }
  }
  // Solid trim samples the center of this patch, including in the mirror.
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 64, 64)
  // Bake the bright core and halo onto one broad fascia so the mip
  // filter preserves its energy when the strip projects below one pixel.
  for (let i = 0; i < 96; i++) {
    const d = Math.abs(i - 47.5)
    const v = Math.round(15 + 240 * Math.min(1, Math.exp(-0.016 * d * d) + 0.34 * Math.exp(-0.065 * d)))
    c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
    c.fillRect(0, 64 + i, 64, 1)
  }
}
const tau = Math.PI * 2
export function skyline(arena, mirror, texture, index, accent) {
  function sequence(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  }
  const city = texture(1024, 1024, (c) => offices(c, sequence(index * 714)))
  const random = sequence(index * 137)
  city.anisotropy = 2
  const pos = [],
    uv = [],
    colors = [],
    indices = []
  // Extrude a footprint into a single batch. Floors retain the same
  // physical height across chamfered corners, setbacks and round towers.
  function tier(x, z, width, depth, base, height, angle, round, color, windows = false) {
    const count = round ? 16 : 8,
      floors = Math.round(height / 2.68)
    const start = Math.floor(random() * (31 - floors))
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    const corner = (i) => {
      const a = (i * tau) / count
      let u, v
      if (round) {
        u = Math.cos(a)
        v = Math.sin(a)
      } else {
        const side = (Math.floor(i / 2) * Math.PI) / 2
        const t = i % 2 ? 0.83 : -0.83
        u = Math.cos(side) - t * Math.sin(side)
        v = Math.sin(side) + t * Math.cos(side)
      }
      return [x + (u * width * cos - v * depth * sin) * 0.5, z + (u * width * sin + v * depth * cos) * 0.5]
    }
    let [ax, az] = corner(0)
    for (let i = 1; i <= count; i++) {
      const [bx, bz] = corner(i)
      const length = Math.hypot(bx - ax, bz - az)
      const panes = Math.max(1, Math.round(length / 1.22))
      const offset = 4 + Math.floor(random() * (59 - panes))
      const gain =
        windows === true
          ? 0.42 + 0.54 * Math.max(0, ((bz - az) * 0.8) / length + ((ax - bx) * 0.6) / length)
          : 1
      const k = pos.length / 3
      pos.push(ax, base, az, ax, base + height, az, bx, base + height, bz, bx, base, bz)
      for (const j of [0, 1, 2, 3]) {
        colors.push(color.r * gain, color.g * gain, color.b * gain)
        if (windows === 'strip') uv.push(0.03125, 1 - (j === 1 || j === 2 ? 66 : 158) / 1024)
        else if (windows)
          uv.push((offset + (j > 1 ? panes : 0)) / 64, 1 - (start + (j === 1 || j === 2 ? 0 : floors)) / 32)
        else uv.push(0.03125, 0.96875)
      }
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
      ax = bx
      az = bz
    }
  }
  const roof = new T.Color(0x101729),
    steel = new T.Color(0x3e4652)
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? 27 : 15
    for (let i = 0; i < count; i++) {
      const a = ((i + index * 0.17 + layer * 0.47) * tau) / count
      const distance = layer ? 81 + random() * 12 : 48 + random() * 10
      const x = Math.sin(a) * distance,
        z = Math.cos(a) * distance
      const width = 11 + random() * 6,
        depth = 10 + random() * 5
      const height = (layer ? 12 + Math.floor(random() * 14) : 8 + Math.floor(random() * 10)) * 2.68
      const round = i % 6 === index % 6
      const turn = random() * 0.58 - 0.29
      const glass = new T.Color([0xc2dcff, 0xffeef7, 0x97d9ff, 0xffcf9e][i % 4])
      const trim = new T.Color(i % 3 ? accent : 0xff794e).multiplyScalar(1.28)
      function section(w, d, y, h, c, windows = false) {
        tier(x, z, w, d, y, h, turn, round, c, windows)
      }
      section(width, depth, 0, height, glass, true)
      section(width + 0.1, depth + 0.1, height, 0.52, roof)
      if (i % 3 !== 1) {
        section(width + 0.16, depth + 0.16, height - 0.35, 1.22, trim, 'strip')
        if (round) section(width + 0.18, depth + 0.18, height - 3.3, 1.22, trim, 'strip')
      }
      const penthouse = i % 3 === 0 ? 5.36 : 1.84
      section(
        width * 0.7,
        depth * 0.76,
        height + 0.52,
        penthouse,
        penthouse > 3 ? glass : roof,
        penthouse > 3,
      )
      const top = height + 0.52 + penthouse
      section(width * 0.44, depth * 0.48, top, 0.86, roof)
      if (i % 3 === 0) {
        tier(x, z, 0.43, 0.43, top + 0.86, 3, turn, false, steel)
        tier(x, z, 0.16, 0.16, top + 3.86, 3, turn, false, steel)
        tier(x, z, 0.32, 0.32, top + 6.86, 0.4, turn, false, new T.Color(6, 0.05, 0.012))
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  const material = new T.MeshBasicMaterial({ map: city, vertexColors: true, fog: false })
  // At this distance standard street fog hides most of the upper stories.
  // Compute extinction and the upward glow of the streets per vertex.
  material.onBeforeCompile = (shader) => {
    const vary = 'varying vec4 vMist;\n'
    shader.vertexShader =
      vary +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      float range=length(mvPosition.xyz);
      float low=exp(-.066*position.y);
      float through=exp(-.012*range);
      vec3 haze=mix(vec3(.021,.034,.066),vec3(.07,.12,.17),low);
      vMist=vec4(haze*(1.-through),through);
    `,
      )
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      outgoingLight=outgoingLight*vMist.a+vMist.rgb;
      #include <opaque_fragment>
    `,
      )
  }
  const mesh = new T.Mesh(geo, material)
  mesh.name = 'Skyline'
  arena.add(mesh)
  mirror.add(mesh.clone())
}
