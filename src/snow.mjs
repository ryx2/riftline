import { inLab } from './summit-plan.mjs'
import { powder } from './powder.mjs'
import { floorAt } from './elevation.mjs'
import * as T from 'three'
import { finishTile } from './finishes.mjs'

// Snow piles against the base of cover, while the center of each lane
// remains flat for foot placement, shots and the capture ring.
function driftField(root, blocks, floor, pack, mobile, index) {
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
    p.setY(i, inLab(index, x, z, 0.48) ? -0.015 : drift - 0.015)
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

export function footprints(root, mobile, index) {
  const bare = (x, z) => floorAt(x, z) || inLab(index, x, z)
  const limit = mobile ? 144 : 288
  const spray = powder(root, mobile)
  const material = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    color: 0x495d74,
  })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 boot; varying float drag;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    boot=uv*2.-1.;
    drag=step(1.5,instanceMatrix[1].y);
   `,
      )
    shader.fragmentShader =
      'varying vec2 boot; varying float drag;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 q=vec2(boot.x*(1.-.11*boot.y),max(0.,abs(boot.y)-.49)*2.);
    float ripple=.046*sin(boot.y*52.)+.035*sin(boot.y*139.);
    float d=mix(length(q),length(vec2(boot.x+ripple,max(0.,abs(boot.y)-.86)*7.)),drag);
    float groove=abs(fract(boot.y*4.2+abs(boot.x)*.42)-.5);
    float aa=clamp(fwidth(groove),.02,.22);
    float tread=1.-smoothstep(.27-aa,.27+aa,groove);
    float cut=(.58+tread*.42)*smoothstep(.045,.18,abs(boot.y+.29));
    float scrape=(.47+.12*sin(boot.x*26.+ripple))*(.86-.22*boot.y);
    float rim=smoothstep(.65,.84,d);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.98,1.),rim);
    diffuseColor.a*=(1.-smoothstep(.72,.99,d))*mix(cut,scrape,drag);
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
  const heel = new T.Vector3()
  let replay = false
  function stamp(x, z, a, drag = 0, slot) {
    if (bare(x, z)) return
    transform.makeRotationY(a).setPosition(x, -0.006, z)
    if (drag) {
      transform.elements[5] = 2
      transform.elements[8] *= drag
      transform.elements[10] *= drag
    }
    if (slot == null) {
      slot = cursor
      marks.count = Math.min(marks.count + 1, limit)
      cursor = (cursor + 1) % limit
    }
    marks.setMatrixAt(slot, transform)
    marks.instanceMatrix.needsUpdate = true
    return slot
  }
  function update(game, animated = false, dt = 0) {
    const reset = game.round !== round || game.time > time + 1 || replay !== !!game.replay
    spray.advance(dt, reset)
    if (reset) {
      replay = !!game.replay
      feet.clear()
      round = game.round
      cursor = marks.count = 0
    }
    time = game.time
    // The backup character has no skeleton. Estimate only for this fallback.
    if (!animated)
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
        stamp(p.x + last.side * 0.103 * Math.cos(a), p.z + last.side * 0.103 * Math.sin(a), -a)
        last.x = p.x
        last.z = p.z
        last.side *= -1
      }
    for (const key of feet.keys()) if (!game.players.some((p) => p.id === key)) feet.delete(key)
  }
  update.track = (actor, p, plant, sliding, jump) => {
    if (!p.hp) {
      feet.delete(p.id)
      return
    }
    const root = actor.rig.matrixWorld.elements
    const x = root[12],
      z = root[14]
    let last = feet.get(p.id)
    if (jump || !last || last.life !== p.life || Math.hypot(x - last.x, z - last.z) > 1.35) {
      feet.set(p.id, { x, z, life: p.life, sliding: false, drag: 0 })
      return
    }
    const dx = x - last.x,
      dz = z - last.z
    last.x = x
    last.z = z
    if (!sliding && !plant) {
      last.sliding = false
      return
    }
    const boots = actor.contact.legs
    if (sliding) {
      if (!last.sliding) last.drag = 0
      for (let i = 0; i < 2; i++) {
        // Trace the heels along the actual travel vector, even when the
        // player turns to look across the slide.
        heel.set(0, -0.094, 0.032).applyMatrix4(boots[i].boot.matrixWorld)
        const track = last[i] ?? (last[i] = {})
        // Start a fresh groove outside, even when a slide began indoors.
        if (!last.sliding || bare(heel.x, heel.z) || bare(track.x, track.z) || heel.y > 0.18) {
          track.x = heel.x
          track.z = heel.z
          track.slot = undefined
          track.length = 0
          continue
        }
        // Extend a single groove per heel. As the knees bend at the
        // end of the slide don't shorten an already cut track.
        const u = heel.x - track.x,
          v = heel.z - track.z
        const len = Math.hypot(u, v)
        if (len < track.length + 0.06) continue
        track.slot = stamp(
          track.x + u * 0.5,
          track.z + v * 0.5,
          Math.atan2(u, v),
          (len + 0.14) / 0.369,
          track.slot,
        )
        if (!i) {
          last.drag += len - track.length
          if (last.drag > 0.17) {
            spray.kick(heel.x, heel.z, dx, dz, 1, true)
            last.drag = 0
          }
        }
        track.length = len
      }
      last.sliding = true
    } else {
      last.sliding = false
      const boot = boots[actor.contact.planted].boot.matrixWorld
      heel.set(0, -0.101, -0.05).applyMatrix4(boot)
      if (heel.y > 0.115 || bare(heel.x, heel.z)) return
      stamp(heel.x, heel.z, Math.atan2(boot.elements[8], boot.elements[10]))
      if (plant > 2.7) spray.kick(heel.x, heel.z, dx, dz, Math.min(0.85, plant * 0.11))
    }
  }
  update.dispose = () => {
    spray.dispose()
    geometry.dispose()
    material.dispose()
  }
  return update
}

export function snow(root, blocks, index, surfaces, pack, mobile) {
  const ground = driftField(root, blocks, surfaces.floor, pack, mobile, index)
  const step = footprints(root, mobile, index)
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
  root.userData.track = step.track
  root.userData.snow = (game, animated, dt) => {
    step(game, animated, dt)
    if (flakes) flakes.material.uniforms.time.value = -game.time
  }
  root.userData.disposeSnow = () => {
    step.dispose()
    ground.dispose()
    flakes?.geometry.dispose()
    flakes?.material.dispose()
  }
}
