import * as T from 'three'
import { finishTile } from './finishes.mjs'

const pi = Math.PI,
  black = 0x171819,
  steel = 0x41474c,
  dark = 0x272a2d,
  rubber = 0x222323,
  satin = 0x676a68,
  ink = 0xc9c5ad
const cache = new Map()
// Distance from the view camera to the weapon origin at full aim.
export const eyeDistance = 0.205
const sightMaterial = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.56, roughness: 0.43 })
sightMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.finishMap = { value: finishTile() }
  const varying = 'varying vec3 localPos; varying vec3 localNormal;\n'
  shader.vertexShader =
    varying +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
   #include <begin_vertex>
   localPos=position;
   localNormal=normal;
  `,
    )
  shader.fragmentShader =
    'uniform sampler2D finishMap;\n' +
    varying +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec3 n=abs(normalize(localNormal));
    vec2 st=n.z>=max(n.x,n.y)?localPos.xy:(n.x>n.y?localPos.zy:localPos.xz);
    vec4 wear=texture2D(finishMap,st*9.7+localPos.z*.91);
    vec4 grain=texture2D(finishMap,st*4.1+vec2(.19,.26));
    float edge=1.-smoothstep(.88,.997,max(n.x,max(n.y,n.z)));
    float scuff=wear.g*.28+grain.g*.081+edge*smoothstep(.52,.72,grain.r)*.21;
    diffuseColor.rgb*=.34+.62*wear.r+.71*grain.b;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.25,.21),scuff);
  `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(.27+.17*grain.r+.19*wear.r-.12*scuff,.2,.69);
  `,
      )
}

// Build each sight once. All the bezels, fasteners, dials and rail teeth share
// one indexed draw in both the armory and the first-person scene.
function housing(kind) {
  const scope = kind === 'precision' || kind === 'marksman'
  const micro = kind === 'micro',
    wide = kind === 'wide'
  const rear = scope ? -126 : micro ? -144 : -172
  const xyz = [],
    rgb = [],
    normals = [],
    index = []
  const tint = new T.Color(),
    n = new T.Vector3(),
    v = new T.Vector3(),
    rot = new T.Quaternion()
  const cube = new T.BoxGeometry()
  const barrel = new T.CylinderGeometry(0.5, 0.5, 1, 24)
  const hex = new T.CylinderGeometry(0.5, 0.5, 1, 6)
  function append(geo, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const { position, normal } = geo.attributes
    rot.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    tint.setHex(color)
    const start = xyz.length / 3
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      v.set(v.x * w, v.y * h, v.z * d).applyQuaternion(rot)
      n.fromBufferAttribute(normal, i)
      n.set(n.x / w, n.y / h, n.z / d)
        .normalize()
        .applyQuaternion(rot)
      xyz.push((v.x + x) * 0.001, (v.y + y) * 0.001, (v.z + z) * 0.001)
      normals.push(n.x, n.y, n.z)
      const ao = 0.81 + 0.19 * n.y
      rgb.push(tint.r * ao, tint.g * ao, tint.b * ao)
    }
    if (geo.index) for (const j of geo.index.array) index.push(start + j)
    else for (let j = 0; j < position.count; j++) index.push(start + j)
  }
  const box = (x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) => append(cube, c, x, y, z, w, h, d, rx, ry, rz)
  const disc = (x, y, z, r, h, c, axis = 'z', shape = barrel) =>
    append(shape, c, x, y, z, r * 2, h, r * 2, axis === 'z' ? pi / 2 : 0, 0, axis === 'x' ? pi / 2 : 0)
  function bolt(x, y, z, r) {
    disc(x, y, z, r + 1, 0.8, black)
    disc(x, y, z + 0.58, r, 1.1, satin)
    disc(x, y, z + 1.17, r * 0.64, 0.31, black, 'z', hex)
  }
  function extrude(shape, z, depth, c, bevel = 1) {
    const g = new T.ExtrudeGeometry(shape, {
      depth,
      curveSegments: 6,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
    append(g, c, 0, 0, z - depth)
    g.dispose()
  }
  // Capsule with steep sides and separate corner radii at the crown and foot.
  function outline(w, lo, hi, top, foot = 4) {
    const s = new T.Shape()
    s.moveTo(-w + foot, lo)
    s.lineTo(w - foot, lo)
    s.quadraticCurveTo(w, lo, w, lo + foot)
    s.lineTo(w, hi - top)
    s.quadraticCurveTo(w, hi, w - top, hi)
    s.lineTo(-w + top, hi)
    s.quadraticCurveTo(-w, hi, -w, hi - top)
    s.lineTo(-w, lo + foot)
    s.quadraticCurveTo(-w, lo, -w + foot, lo)
    return s
  }
  function rim(outer, inner, z, depth, c, bevel = 1) {
    outer.holes.push(inner)
    extrude(outer, z, depth, c, bevel)
  }
  // Machined mounting rail with a stepped, chamfered profile.
  const length = scope ? 406 : micro ? 246 : 326
  const rail = new T.Shape(
    [
      [-36, 52],
      [36, 52],
      [36, 76],
      [41, 80],
      [34, 88],
      [-34, 88],
      [-41, 80],
      [-36, 76],
    ].map(([x, y]) => new T.Vector2(x, y)),
  )
  extrude(rail, -14, length, black, 1.1)
  for (let z = -25; z > -length; z -= 26) {
    box(0, 90, z, 74, 6, 15, dark)
    box(0, 94, z, 69, 3, 14, steel)
    for (let s of [-1, 1]) box(s * 36, 92, z, 5, 4, 14, steel, 0, 0, -s * 0.65)
  }
  // Rear locking plate and a recessed, checkered release. Keep the top
  // flush with the rail so it stays below the lens through recoil.
  extrude(outline(38, 51, 84, 6), -10, 8, steel, 1.15)
  extrude(outline(36, 52, 82, 5), -8.9, 3, black, 0.6)
  extrude(outline(21, 55, 79, 5), -7, 4, dark, 0.9)
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 10; col++) {
      const x = (col - 4.5) * 3.6
      const y = 60 + row * 4.3
      box(x, y, -6.3, 2.57, 2.57, 2, steel, 0.25, 0.31, 0.785)
    }
  for (const s of [-1, 1]) {
    bolt(29 * s, 68, -7, 4.6)
    box(38 * s, 65, -27, 8, 21, 27, dark, 0, 0, s * 0.14)
    disc(43 * s, 67, -27, 7, 6, satin, 'x')
    disc(46 * s, 67, -27, 4, 1, black, 'x', hex)
  }
  if (!scope) {
    extrude(outline(36, 85, 105, 5), -23, 44, dark, 1.3)
    extrude(outline(29, 91, 104, 4), -21, 7, black, 0.65)
    for (let s of [-1, 1]) bolt(22 * s, 97, -20.6, 3.2)
    disc(0, 106, -43, 10, 3, black, 'y')
    disc(0, 108, -43, 7, 2, satin, 'y')
    disc(0, 109.2, -43, 4.2, 1, black, 'y', hex)
    for (let i = 0; i < 5; i++)
      box((i - 2) * 2.36, 97, -19.85, 1.04, 6 - Math.abs(i - 2) * 1.3, 1.7, 0x928a72)
  }
  const anchor = scope ? -230 : rear - 24
  const span = scope ? 198 : micro ? 84 : 132
  box(0, 98, anchor, 94, 12, span, black)
  for (const s of [-1, 1]) {
    box(s * 45, 92, anchor, 8, 17, span, dark, 0, 0, s * 0.24)
    box(s * 47, 88, anchor, 6, 4, span - 3, steel)
    for (const offset of [-1, 1]) {
      disc(s * 49, 94, anchor + offset * (span * 0.5 - 14), 9, 7, rubber, 'x')
      disc(s * 54, 94, anchor + offset * (span * 0.5 - 14), 6, 6, satin, 'x', hex)
      disc(s * 57, 94, anchor + offset * (span * 0.5 - 14), 3, 1, black, 'x')
    }
  }
  let pane
  if (!scope) {
    const width = wide ? 61 : micro ? 45 : 53
    const height = micro ? 201 : wide ? 207 : 211
    const radius = micro ? 23 : wide ? 12 : 19
    const depth = micro ? 26 : wide ? 42 : 53
    const frame = (pad, low) => outline(width + pad, low, height + pad, radius + pad, 5)
    // An air gap separates the outer guard from the rounded lens carrier.
    rim(frame(10, 109), frame(5, 123), rear - 1.4, depth, dark, 1.35)
    rim(frame(4, 115), frame(0, 132), rear - 4, depth - 4, steel, 0.64)
    rim(frame(0, 120), frame(-2, 133), rear - 6, depth - 10, black, 0.45)
    pane = new T.ShapeGeometry(frame(-0.6, 131))
    pane.translate(0, -165, 0).scale(0.001, 0.001, 0.001)
    const ledge = rear + (micro ? 14 : 29)
    extrude(outline(width + 7, 99, 130, 5), ledge - 6, depth + ledge - rear + 7, dark, 1.6)
    extrude(outline(width + 4, 101, 129, 6), ledge - 3, 5, steel, 0.85)
    extrude(outline(width + 2, 102, 128, 5), ledge - 1, 3, rubber, 0.8)
    for (const s of [-1, 1]) {
      const x = s * (width - 26)
      disc(x, 115, ledge, 10.8, 1.9, black)
      disc(x, 115, ledge + 1, 9.1, 2.4, steel)
      disc(x, 115, ledge + 2, 8, 2, rubber)
      box(x, 115, ledge + 3.1, 9, 1.5, 0.28, ink)
      if (s > 0) box(x, 115, ledge + 3.1, 1.5, 9, 0.29, ink)
      bolt((width - 5) * s, 115, ledge, 3.7)
      bolt((width + 7.4) * s, 138, rear, 1.8)
      box((width + 9) * s, 130, rear - depth * 0.5, 6, 32, depth * 0.8, dark, 0, 0, s * 0.045)
    }
    // Status lamp and engraved index ticks.
    box(0, 118, ledge, 14, 5, 2, black)
    box(0, 118, ledge + 1, 8, 2, 1, 0xa1bc71)
    for (let i = -3; i <= 3; i++) box(i * 2.25, 110, ledge + 0.1, 0.9, i % 3 ? 2.3 : 4, 1.4, 0x959183)
    if (!micro) {
      const z = rear - depth * 0.5
      disc(-width - 12, 152, z, 15, 6, black, 'x')
      disc(-width - 16, 152, z, 13.5, 5, steel, 'x')
      disc(-width - 19, 152, z, 11, 2, black, 'x')
      box(-width - 20, 152, z, 1, 4, 17, satin, 0.35)
      for (let j = 0; j < 24; j++) {
        const a = (pi * j) / 12
        box(-width - 16, 152 + 13.7 * Math.cos(a), z + 13.7 * Math.sin(a), 5.3, 1.4, 1.6, black, a)
      }
      // Sealed battery compartment along the outer right edge.
      const x = width + 19
      disc(x, 134, z, 17, depth + 23, dark)
      disc(x, 134, rear + 10, 18, 10, black)
      disc(x, 134, rear + 15, 15.5, 2, steel)
      disc(x, 134, rear + 16, 12, 1, dark)
      box(x, 134, rear + 16.6, 15, 2, 1, black, 0, 0, 0.4)
      for (let j = 0; j < 32; j++) {
        const a = (pi * j) / 16
        box(x + 18 * Math.sin(a), 134 + 18 * Math.cos(a), rear + 10, 1.72, 1.6, 8, steel, 0, 0, -a)
      }
    }
  } else {
    // Hollow stepped tube. Roll the lip inward so the eyepiece shades its
    // retaining ring, then flare the barrel toward the objective.
    function lathe(rows, c) {
      const mesh = new T.LatheGeometry(
        rows.map(([z, r]) => new T.Vector2(r, z)),
        64,
      )
      append(mesh, c, 0, 165, 0, 1, 1, 1, pi / 2)
      mesh.dispose()
    }
    const front = kind === 'precision' ? -414 : -372
    lathe(
      [
        [front, 73],
        [front + 3, 76],
        [front + 27, 76],
        [front + 68, 52],
        [-204, 52],
        [-191, 59],
        [-139, 59],
        [-132, 56],
        [-132, 48],
        [-141, 46],
        [front + 3, 70],
        [front, 73],
      ],
      dark,
    )
    lathe(
      [
        [-163, 59],
        [-160, 62],
        [-139, 62],
        [-136, 60],
      ],
      steel,
    )
    lathe(
      [
        [-143, 60],
        [-139, 64],
        [-130, 64],
        [rear, 62],
        [rear + 1, 60],
        [rear + 1, 51],
        [rear - 1, 48],
        [rear - 7, 47],
        [rear - 11, 48],
      ],
      rubber,
    )
    lathe(
      [
        [rear - 0.5, 49],
        [rear - 1.5, 48],
        [rear - 4, 47],
        [rear - 4, 46.5],
      ],
      satin,
    )
    lathe(
      [
        [rear - 3, 47],
        [rear - 6, 46],
        [rear - 10, 46],
      ],
      black,
    )
    for (let j = 0; j < 56; j++) {
      const a = (j * pi) / 28
      box(62 * Math.sin(a), 165 + 62 * Math.cos(a), -151, 3.2, 2.6, 18, dark, 0, 0, -a)
      if (j % 2 === 0)
        box(
          56 * Math.sin(a),
          165 + 56 * Math.cos(a),
          rear + 1.2,
          j % 8 === 0 ? 1.6 : 0.86,
          j % 8 === 0 ? 4 : 2,
          0.55,
          j === 0 ? 0xfe9a25 : 0x595958,
          0,
          0,
          -a,
        )
    }
    for (const z of [-196, -298]) {
      lathe(
        [
          [z - 12, 52],
          [z - 9, 59],
          [z + 9, 59],
          [z + 12, 52],
        ],
        black,
      )
      box(0, 109, z, 84, 16, 27, dark)
      for (const s of [-1, 1]) {
        box(57 * s, 165, z, 25, 15, 24, steel)
        disc(63 * s, 173, z, 4, 3, satin, 'y', hex)
      }
    }
    // Graduated elevation turret and low windage drum.
    const z = -243
    disc(0, 221, z, 32, 16, dark, 'y')
    disc(0, 231, z, 28, 12, black, 'y')
    disc(0, 240, z, 31, 10, steel, 'y')
    disc(0, 246, z, 28, 3, dark, 'y')
    disc(58, 165, z, 25, 20, dark, 'x')
    disc(70, 165, z, 26, 10, black, 'x')
    disc(76, 165, z, 21, 3, steel, 'x')
    for (let i = 0; i < 42; i++) {
      const a = (i * 2 * pi) / 42,
        c = Math.cos(a),
        s = Math.sin(a)
      box(31 * s, 240, z + 31 * c, 2.4, 9, 2.1, dark, 0, a)
      box(28 * s, 231, z + 28 * c, 1, i % 3 ? 3 : 6, 1, ink, 0, a)
      box(70, 165 + 26 * c, z + 26 * s, 8, 1, 2, dark, a)
    }
    pane = new T.CircleGeometry(0.0469, 64)
  }
  const geometry = new T.BufferGeometry()
  for (const [key, values] of Object.entries({ position: xyz, normal: normals, color: rgb }))
    geometry.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  geometry.setIndex(index)
  return { geometry, pane, center: new T.Vector3(0, 0.165, (rear - 8) * 0.001) }
}

// The gun camera sits at the origin. Rotate reflected rays back to the
// world's panorama using the exact orientation used for the visible sky.
// One binding per renderer lets the armory use its own studio lights.
export function opticLight() {
  const field = {
    backdrop: { value: null },
    toSky: { value: new T.Matrix3() },
    exposure: { value: 0 },
  }
  const rotation = new T.Matrix4()
  function update(camera, texture, angle = 0, brightness = 1, cover = 1) {
    field.backdrop.value = texture ?? null
    field.exposure.value = texture ? brightness * (0.08 + 0.92 * cover * cover) : 0
    field.toSky.value.setFromMatrix4(rotation.makeRotationY(-angle).multiply(camera.matrixWorld))
  }
  return { field, update }
}

// Glass coating and projected reticle share the lens surface. Fade the
// projection as the eye moves out of line during a reload or inspection.
function glass(kind, lighting) {
  const scope = kind === 'precision' || kind === 'marksman'
  const radius = scope ? 0.046 : kind === 'micro' ? 0.042 : kind === 'wide' ? 0.058 : 0.051
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { ...lighting.field, grain: { value: finishTile() }, radius: { value: radius } },
    vertexShader: `
    uniform float radius;
    varying vec2 lens,eye;
    varying vec3 ray, surface;
    void main(){
      lens=position.xy/radius;
      vec3 origin=modelViewMatrix[3].xyz;
      eye=(-normalize(origin)*mat3(modelViewMatrix)).xy/length(modelViewMatrix[0].xyz);
      vec4 vertex=modelViewMatrix*vec4(position,1.);
      ray=vertex.xyz;
      // Vary the normal over the subtly convex rear element. The plate
      // itself stays flat so the depth stop and aiming axis don't move.
      surface=mat3(modelViewMatrix)*vec3(lens*.31,1.);
      gl_Position=projectionMatrix*vertex;
    }`,
    fragmentShader: `
    #include <common>
    uniform sampler2D grain,backdrop;
    uniform mat3 toSky;
    uniform float exposure;
    varying vec2 lens,eye;
    varying vec3 ray,surface;
    float line(float d,float w,float pixel){
      return 1.-smoothstep(w-pixel*.6,w+pixel*.6,abs(d));
    }
    void main(){
      vec2 p=lens;
      float pixel=max(.0001,fwidth(p.x));
      float lean=length(eye);
      float aligned=1.-smoothstep(.085,.34,lean);
      float r=length(p);
      float border=${scope ? 'r' : 'max(abs(p.x),abs(p.y-.11)*1.21)'};
      vec3 incident=normalize(ray);
      vec3 normal=normalize(surface);
      vec3 reflected=toSky*reflect(incident,normal);
      vec3 field=texture2D(backdrop,equirectUv(reflected)).rgb*exposure;
      float grazing=1.-abs(dot(incident,normal));
      float edge=smoothstep(.60,1.,border);
      float offset=smoothstep(.045,.31,lean);
      vec3 dust=texture2D(grain,p*.54).rgb;
      float view=mix(.07,.48,offset)+.27*edge;
      // Blue-green at normal incidence, amber near grazing angles.
      float shift=smoothstep(.02,.38,grazing+.12*edge+.04*dust.b);
      vec3 film=mix(vec3(.28,.82,1.0),vec3(1.,.38,.095),shift);
      vec3 shine=field/(.42+field);
      float glint=dot(shine,vec3(.25,.6,.15));
      vec3 coat=vec3(.004,.009,.013)+film*(shine*.68+.017);
      float opacity=.024+view*(.23+.68*glint)+.38*edge*edge+.13*grazing;
      opacity+=view*(.085*dust.r+.18*dust.g);
      ${
        scope
          ? `
      // A long tube loses its exit pupil as the eye leaves the axis.
      float pupil=length(p+eye*6.8);
      float shade=smoothstep(.84,1.02,pupil);
      opacity=mix(opacity,.989,shade);
      coat*=1.-.92*shade;
      coat+=film*shine*(.04+.33*grazing)*shade*offset;
      coat*=1.-.88*edge;
      float ringGlint=exp(-abs(length(p+eye*1.9+vec2(.4,-.2))-.96)*36.);
      coat+=vec3(.062,.14,.162)*glint*offset*ringGlint;
      `
          : ''
      }
      vec2 q=p-eye*5.4*smoothstep(.012,.091,lean);
      float m=length(q);
      vec2 a=abs(q);
      float projection=0.,etched=0.;
      ${
        scope
          ? `
      // Thin center wires, stepped posts and a graduated lower scale.
      float minor=min(a.x,a.y);
      float major=max(a.x,a.y);
      float thickness=mix(.0027,.011,smoothstep(.54,.56,major));
      etched=line(minor,max(pixel*.42,thickness),pixel)*smoothstep(.044,.055,major);
      float stepNo=floor(major*10.+.5);
      float hash=abs(major-stepNo*.1);
      float len=mix(.016,.032,1.-mod(stepNo,2.));
      len+=q.y<-.09&&a.x<a.y?stepNo*.009:0.;
      etched=max(etched,line(hash,max(pixel*.45,.003),pixel)*step(minor,len)*step(.075,major)*step(major,.55));
      etched=smoothstep(.07,.79,etched)*aligned;
      `
          : `
      float angleGap=min(a.x,a.y);
      float ringRadius=${kind === 'wide' ? '.373' : '.268'};
      float ring=line(m-ringRadius,max(.009,pixel*.65),pixel);
      projection=ring*smoothstep(.023,.05,angleGap);
      projection=max(projection,line(angleGap,max(.009,pixel*.64),pixel)*step(ringRadius+.025,m)*step(m,ringRadius+.105));
      ${kind === 'micro' ? 'projection=0.;' : ''}
      `
      }
      float spot=1.-smoothstep(max(pixel*1.06,${scope ? '.009' : '.022'}-pixel*.4),max(pixel*1.83,${scope ? '.010' : '.023'}+pixel*.65),m);
      float halo=exp(-m*${scope ? '58.' : '19.'});
      float light=aligned*max(spot,projection*.91);
      float alpha=max(opacity,max(light+.24*halo*aligned,etched));
      vec3 tint=mix(coat,vec3(.0025,.002,.002),etched);
      tint=mix(tint,vec3(1.,.027,.002),light);
      tint+=vec3(.82,.045,.004)*halo*aligned;
      gl_FragColor=vec4(tint,clamp(alpha,0.,1.));
      #include <colorspace_fragment>
    }`,
  })
}

const aperture = new T.MeshBasicMaterial({ colorWrite: false })
export function sight(parent, type, display, lighting = opticLight()) {
  const kind =
    { Sniper: 'precision', DMR: 'marksman', Shotgun: 'wide', SMG: 'micro', Pistol: 'micro' }[type] ?? 'reflex'
  if (!cache.has(kind)) cache.set(kind, housing(kind))
  const { geometry, pane, center } = cache.get(kind)
  const optic = new T.Group()
  optic.name = kind
  if (type === 'Pistol') {
    optic.scale.setScalar(0.67)
    optic.position.set(0, 0.022, -0.015)
  }
  const frame = new T.Mesh(geometry, sightMaterial)
  frame.name = 'Housing'
  const lens = new T.Mesh(pane, glass(kind, lighting))
  lens.position.copy(center)
  lens.name = 'Lens'
  lens.renderOrder = 2
  optic.add(frame, lens)
  if (!display && (type === 'Sniper' || type === 'DMR')) {
    // Mask the forward rail and barrel inside the scope after world rendering.
    const stop = new T.Mesh(pane, aperture)
    stop.position.copy(center)
    stop.position.z -= 0.001
    stop.renderOrder = -1
    optic.add(stop)
  }
  parent.add(optic)
  const dotPosition = center.clone().multiply(optic.scale).add(optic.position)
  const scopeRatio =
    pane instanceof T.CircleGeometry ? pane.parameters.radius / (eyeDistance - dotPosition.z) : 0
  return { optic, dotPosition, scopeRatio }
}
