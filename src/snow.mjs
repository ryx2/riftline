import * as T from 'three'
import { finishTile } from './finishes.mjs'

// Snow piles against the base of cover, while the center of each lane
// remains flat for foot placement, shots and the capture ring.
function driftField(root, blocks, floor, pack, mobile) {
  const n = mobile ? 112 : 192
  const geo = new T.PlaneGeometry(52, 42, n, Math.round(n * 0.81)).rotateX(-Math.PI / 2)
  const p = geo.attributes.position,
    colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    let d = 4
    for (const o of blocks) {
      if (o.base || o.type === 'deck') continue
      const dx = Math.max(0, Math.abs(x - o.x) - o.w / 2)
      const dz = Math.max(0, Math.abs(z - o.z) - o.d / 2)
      d = Math.min(d, dx * dx + dz * dz)
    }
    const gust =
      0.5 +
      0.21 * Math.sin(x * 1.83 + z * 0.82) +
      0.18 * Math.cos(z * 2.36 - x * 0.66) +
      0.11 * Math.sin(x * 5.7 + z * 6.1)
    const drift = Math.max(0, 0.055 + 0.48 * gust) * Math.exp(-d * (2 + gust * 3))
    p.setY(i, drift - 0.015)
    const contact = 1 - 0.49 * Math.exp(-d * 2.4) - 0.16 * Math.exp(-d * 0.35)
    colors.push(0.91 * contact, 0.96 * contact, contact)
  }
  geo.computeVertexNormals()
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  floor.vertexColors = true
  const compile = floor.onBeforeCompile
  floor.customProgramCacheKey = () => 'alpine-snow'
  floor.onBeforeCompile = (shader) => {
    compile(shader)
    shader.uniforms.noiseMap = { value: finishTile() }
    shader.fragmentShader =
      'uniform sampler2D noiseMap;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec4 grit=texture2D(noiseMap,vSite.xz*.16);
    vec3 powder=texture2D(map,mat2(.74,-.67,.67,.74)*vMapUv*.59).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,powder*.84,smoothstep(.31,.68,grit.b)*.51);
    // Winding cat tracks. Fade their chevrons where blown snow refills the grooves.
    float lane=abs(vSite.x-1.33*sin(vSite.z*.17)-.48*cos(vSite.z*.37));
    float offset=abs(lane-.96)+(grit.r-.5)*.063;
    float rut=1.-smoothstep(.18,.25,offset);
    float print=abs(fract(vSite.z*5.7+offset*.82)-.5);
    float worn=1.-smoothstep(.18,.32,print);
    float dirt=smoothstep(.26,.56,grit.b);
    diffuseColor.rgb*=1.-(.09+.23*worn)*rut*dirt;
    diffuseColor.rgb*=.95+.1*grit.r-.18*smoothstep(.015,.32,vSite.y);
    diffuseColor.rgb+=vec3(.05,.11,.2)*grit.g;
   `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
    #include <roughnessmap_fragment>
    roughnessFactor=mix(.84,.32,rut*dirt);
   `,
        )
  }
  const ground = pack(root, false, floor)
  ground(0, 0, 0, 1, 1, 1, 0xffffff, geo)
  ground.end()
  return geo
}

export function footprints(root, mobile) {
  const limit = mobile ? 144 : 288
  const material = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    color: 0x495d74,
  })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 boot;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    boot=uv*2.-1.;
   `,
      )
    shader.fragmentShader =
      'varying vec2 boot;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float d=length(vec2(boot.x, max(0.,abs(boot.y)-.49)*2.1));
    float tread=step(.39,fract(boot.y*5.+abs(boot.x)*.36));
    diffuseColor.a*=(1.-smoothstep(.51,1.,d))*(.41+tread*.52)*smoothstep(.01,.17,abs(boot.y+.29));
   `,
      )
  }
  const geometry = new T.PlaneGeometry(0.198, 0.369).rotateX(-Math.PI / 2)
  const marks = new T.InstancedMesh(geometry, material, limit)
  marks.name = 'Tracks'
  marks.count = 0
  marks.frustumCulled = false
  root.add(marks)
  let cursor = 0,
    round,
    time = 0
  const feet = new Map(),
    transform = new T.Matrix4()
  function update(game) {
    if (game.round !== round || game.time > time + 1) {
      feet.clear()
      round = game.round
      cursor = marks.count = 0
    }
    time = game.time
    for (const p of game.players) {
      const last = feet.get(p.id)
      if (!p.hp) {
        feet.delete(p.id)
        continue
      }
      const step = last ? Math.hypot(p.x - last.x, p.z - last.z) : Infinity
      if (!last || last.life !== p.life || step > 2.3) {
        feet.set(p.id, { x: p.x, z: p.z, side: 1, life: p.life })
        continue
      }
      if (step < 0.71) continue
      const a = p.yaw + last.side * 0.075
      transform
        .makeRotationY(-a)
        .setPosition(p.x + last.side * 0.103 * Math.cos(a), -0.006, p.z + last.side * 0.103 * Math.sin(a))
      marks.setMatrixAt(cursor, transform)
      marks.instanceMatrix.needsUpdate = true
      marks.count = Math.min(marks.count + 1, limit)
      cursor = (cursor + 1) % limit
      last.x = p.x
      last.z = p.z
      last.side *= -1
    }
    for (const key of feet.keys()) if (!game.players.some((p) => p.id === key)) feet.delete(key)
  }
  update.dispose = () => {
    geometry.dispose()
    material.dispose()
  }
  return update
}

export function snow(root, blocks, index, surfaces, pack, mobile) {
  const ground = driftField(root, blocks, surfaces.floor, pack, mobile)
  const step = footprints(root, mobile)
  const falling = index === 5 || index === 2 || index === 4
  let flakes
  if (falling) {
    const count = (mobile ? 540 : 1060) * (index === 5 ? 3 : 1)
    const roof = blocks.find((o) => o.type === 'tunnel' || o.type === 'labLink')
    const field = new T.BufferGeometry()
    const data = Float32Array.from({ length: count * 3 }, () => Math.random())
    field.setAttribute('position', new T.BufferAttribute(data, 3))
    flakes = new T.Points(
      field,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: { value: 0 } },
        vertexShader: `
      uniform float time;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.y=fract(p.y-time*(.115+.093*p.x));
        p.x=fract(p.x+time*.032+sin(time*1.4+position.z*38.)*.004);
        p=p*vec3(48.,11.,38.)-vec3(24.,.1,19.);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        alpha=smoothstep(.38,2.,-mv.z)*(1.-smoothstep(9.,22.,-mv.z))*.61;
        ${roof ? `if(p.y<${roof.h.toFixed(3)} && abs(p.x-${roof.x.toFixed(3)})<${(roof.w / 2).toFixed(3)} && abs(p.z-(${roof.z.toFixed(3)}))<${(roof.d / 2).toFixed(3)}) alpha=0.;` : ''}
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(10./max(1.,-mv.z),1.,4.5);
      }`,
        fragmentShader: `
      varying float alpha;
      void main(){
        gl_FragColor=vec4(.91,.96,1.,alpha*(1.-smoothstep(.14,.51,length(gl_PointCoord-.5))));
      }`,
      }),
    )
    flakes.frustumCulled = false
    root.add(flakes)
  }
  root.userData.snow = (game) => {
    step(game)
    if (flakes) flakes.material.uniforms.time.value = -game.time
  }
  root.userData.disposeSnow = () => {
    step.dispose()
    ground.dispose()
    flakes?.geometry.dispose()
    flakes?.material.dispose()
  }
}
