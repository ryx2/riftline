import * as T from 'three'

// Opponents share one draw per gun. Pack lens coordinates to the left of
// the ordinary UV range so the simple fallback guns can use this shader too.
export function remoteFinish() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.42, roughness: 0.49 })
  material.onBeforeCompile = (s) => {
    const share = 'varying vec2 optic;\n'
    s.vertexShader =
      share +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n optic=uv+vec2(4.,0.);')
    s.fragmentShader =
      share +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      if(optic.x<2.)roughnessFactor=.135;
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      if(optic.x<2.){
        vec3 eye=normalize(vViewPosition);
        vec3 ray=reflect(-eye,normal);
        // The lens gathers sky above its horizon. Shade the recessed edge
        // and let the moving highlight travel with the reflected view.
        float r=dot(optic,optic);
        float h=ray.y+optic.y*.48-.11*r;
        float sky=smoothstep(-.14,.04,h);
        vec2 spot=optic+ray.xy*1.46-vec2(-.26,.38);
        vec3 film=mix(vec3(.017,.006,.004),vec3(.039,.102,.155),sky);
        film+=vec3(.15,.063,.018)*exp(-abs(h+.05)*14.);
        #ifdef USE_ENVMAP
          // Sample the same prefiltered arena as the weapon, with additional
          // curvature across the glass. This costs no extra render pass.
          vec3 curve=normalize(normal+vec3(optic*.36,0.));
          vec3 arena=getIBLRadiance(eye,curve,.16);
          film=film*.28+arena*vec3(.69,.88,1.24);
        #endif
        film+=vec3(.33,.46,.59)*exp(-dot(spot,spot)*18.);
        outgoingLight=(outgoingLight*.54+film)*(1.-.83*smoothstep(.48,1.,r));
      }
      #include <opaque_fragment>
    `,
        )
  }
  return material
}

// All dimensions in millimeters relative to the weapon's receiver.
export function opticParts(type) {
  const parts = []
  function part(g, color) {
    const { position } = g.attributes
    const tint = new T.Color()
    const rgb = []
    for (let i = 0; i < position.count; i++)
      rgb.push(...tint.setHex(typeof color === 'function' ? color(i) : color).toArray())
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    if (!g.hasAttribute('uv'))
      g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(position.count * 2), 2))
    parts.push(g.scale(0.001, 0.001, 0.001))
  }
  const black = 0x191b1c,
    steel = 0x474a48
  function turret(x, y, z, r, h, side = false) {
    const g = new T.CylinderGeometry(r, r + 1, h, 8)
    if (side) g.rotateZ(-Math.PI / 2)
    part(g.translate(x, y, z), (i) => (i < 18 ? 0x343638 : black))
  }
  function pane(z, contour, back = false) {
    const geo = new T.BufferGeometry()
    const v = [0, 85, z],
      uv = [-4, 0],
      faces = []
    const n = contour.length
    for (const [x, y] of contour) {
      v.push(x, y + 85, z + (back ? -1 : 1) * 2)
      const r = Math.hypot(x, y)
      uv.push(-4 + x / r, y / r)
    }
    for (let i = 0; i < n; i++) {
      const a = i + 1,
        b = 1 + (a % n)
      faces.push(0, back ? a : b, back ? b : a)
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    part(geo, 0x182630)
  }
  if (type === 'Pistol') return parts
  const scoped = type === 'Sniper' || type === 'DMR'
  part(new T.BoxGeometry(47, 22, scoped ? 149 : 76).translate(0, 51, -81), black)
  if (scoped) {
    const n = 11
    const profile = [
      [33, -194, black],
      [33, -207, black],
      [38, -209, steel],
      [42, -205, 0x353634],
      [42, -155, 0x262827],
      [28, -127, 0x454644],
      [27, -33, 0x222423],
      [34, -15, 0x3a3c3b],
      [34, 35, 0x242626],
      [32, 39, steel],
      [26, 39, black],
      [26, 29, black],
    ]
    const housing = new T.LatheGeometry(
      profile.map(([r, z]) => new T.Vector2(r, z)),
      n,
    )
    part(housing.rotateX(Math.PI / 2).translate(0, 85, 0), (i) => profile[i % profile.length][2])
    const ring = (r) =>
      Array.from({ length: n }, (_, i) => [
        r * Math.cos((2 * i * Math.PI) / n),
        r * Math.sin((2 * i * Math.PI) / n),
      ])
    pane(-198, ring(34))
    pane(33, ring(27), true)
    turret(0, 119, -61, 19, 23)
    turret(34, 85, -61, 16, 22, true)
  } else {
    // Bevel both faces of the reflex hood. Square bottom, clipped corners.
    const contour = [
      [-20, -23],
      [20, -23],
      [24, -18],
      [24, 14],
      [15, 23],
      [-15, 23],
      [-24, 14],
      [-24, -18],
    ]
    const rows = [
      [1, -99, black],
      [1, -104, black],
      [1.15, -106, steel],
      [1.31, -103, 0x393a38],
      [1.31, -69, 0x212322],
      [1.15, -65, steel],
      [1, -66, black],
      [1, -99, black],
    ]
    const v = [],
      faces = []
    for (const [i, [r, z]] of rows.entries()) {
      for (const [j, [x, y]] of contour.entries()) {
        v.push(x * r, 85 + y * r, z)
        if (!i) continue
        const k = i * 8 + j,
          l = i * 8 + ((j + 1) % 8)
        faces.push(k - 8, l - 8, k, k, l - 8, l)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    part(geo, (i) => rows[Math.floor(i / 8)][2])
    pane(-96, contour)
    pane(-91, contour, true)
    turret(33, 76, -85, 13, 14, true)
    for (const z of [-98, -67]) turret(-24, 50, z, 6, 7, true)
  }
  return parts
}
