import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { assetURL } from './materials.mjs'
import { maps } from './maps.mjs'
import { finishTile } from './finishes.mjs'
import { clamp, guns, reloadTime } from './sim.mjs'

const V = T.Vector3
const pi = Math.PI
const kitColors = [0xb7996a, 0x59604a, 0x535d65, 0x83674d, 0x818068, 0x62614a, 0x7d8684]
const profiles = new Map()
const weaponMaterial = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.42, roughness: 0.49 })

// One vertex-colored draw per remote weapon. Share receivers of the same class.
function longarm(type) {
  if (profiles.has(type)) return profiles.get(type)
  const scoped = type === 'Sniper' || type === 'DMR'
  const short = type === 'Pistol'
  const heavy = type === 'LMG'
  const end = short ? 0.258 : scoped ? 0.715 : type === 'SMG' ? 0.415 : 0.547
  const polymer = 0x212524,
    barrel = 0x383c3b,
    coat = 0x655d4c
  const parts = []
  function part(x, y, z, w, h, d, color, cylinder = false, tilt = 0) {
    const geom = cylinder ? new T.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(pi / 2) : new T.BoxGeometry()
    geom.scale(w, h, d).rotateX(tilt).translate(x, y, z)
    const colors = new Float32Array(geom.attributes.position.count * 3)
    const tint = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geom)
  }
  part(0, 0, -0.064, 0.068, 0.099, 0.231, polymer)
  part(0, 0.019, -0.075, 0.076, 0.065, 0.241, barrel)
  part(0, -0.08, 0.014, 0.049, 0.142, 0.062, polymer, false, -0.29)
  if (!short) {
    part(0, 0.001, 0.143, 0.064, 0.065, 0.25, polymer, true)
    part(0, -0.006, 0.214, 0.072, 0.089, 0.145, coat)
    part(0, -0.037, 0.28, 0.067, 0.169, 0.035, polymer, false, 0.08)
    part(0, -0.076, 0.213, 0.032, 0.026, 0.155, polymer, false, 0.54)
    part(0, 0, -0.281, 0.065, 0.076, 0.237, coat)
    for (let j = 0; j < 7; j++) part(0, 0.005, -0.209 - j * 0.026, 0.069, 0.027, 0.014, polymer)
    if (type !== 'Shotgun')
      part(0, -0.097, -0.131, heavy ? 0.164 : 0.055, heavy ? 0.135 : 0.19, 0.083, barrel, false, 0.14)
    part(0, 0.068, -0.073, 0.059, 0.044, 0.081, polymer)
    part(
      0,
      0.105,
      -0.089,
      scoped ? 0.079 : 0.061,
      scoped ? 0.079 : 0.061,
      scoped ? 0.242 : 0.075,
      barrel,
      true,
    )
    if (scoped) part(0, 0.105, -0.199, 0.094, 0.094, 0.082, polymer, true)
  }
  part(0, 0.012, -end / 2, 0.032, 0.032, end, barrel, true)
  part(0, 0.012, -end, 0.045, 0.045, 0.096, polymer, true)
  const geo = mergeGeometries(parts)
  const model = { geo, end }
  profiles.set(type, model)
  return model
}

// Camouflage and identification tape are projected in the undeformed bind pose.
// The pattern stays attached to the cloth when elbows and knees flex.
function uniform(base, index) {
  const m = base.clone()
  m.userData.neon = { value: 0 }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.neon = m.userData.neon
    shader.uniforms.cloth = { value: finishTile() }
    shader.uniforms.dye = { value: new T.Color(kitColors[index % kitColors.length]) }
    const share = 'varying vec3 vRest;\n'
    shader.vertexShader =
      share +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest=position;')
    shader.fragmentShader =
      share +
      'uniform sampler2D cloth; uniform vec3 dye; uniform float neon;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float x=abs(vRest.x), h=vRest.y;
      vec2 uv=vec2(vRest.x+vRest.z*.69,vRest.y+vRest.z*.31);
      float cloud=texture2D(cloth,uv*1.54).b;
      float noise=texture2D(cloth,uv*3.8).r;
      float camoPattern=smoothstep(.37,.41,cloud+noise*.07)*.63+.29;
      camoPattern*=1.-.68*smoothstep(.59,.61,cloud);
      float sleeve=step(.201,x)*step(1.03,h)*step(h,1.51);
      float trousers=step(.243,h)*step(h,.902)*step(x,.256);
      float helmet=step(1.761,h)*step(-.119,vRest.z);
      vec3 albedo=diffuseColor.rgb;
      float detail=clamp(albedo.r*12.+.42,.38,1.37);
      diffuseColor.rgb*=1.27;
      diffuseColor.rgb+=dye*camoPattern*detail*(sleeve+trousers+helmet)*.82;
      float tape=step(1.271,h)*step(h,1.344)*step(.228,x);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.154,.029)*detail*(.7+.56*noise),tape);
    `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      // Cool skylight on the silhouette and warm bounce from the stalls.
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      outgoingLight+=neon*(vec3(.13,.35,.5)*rim+diffuseColor.rgb*vec3(.66,.32,.18)+vec3(.42,.068,.01)*tape);
      #include <opaque_fragment>
    `,
    )
  }
  return m
}

// Solve in the parent frame, so the shoulder and leg chains can use the same
// two-link inverse kinematics. The bend vector selects the elbow/knee plane.
function limb(a, b, end) {
  const lenA = b.position.length(),
    lenB = end.position.length()
  const upper = b.position.clone().normalize(),
    lower = end.position.clone().normalize()
  const direction = new V(),
    bend = new V(),
    joint = new V(),
    inv = new T.Quaternion()
  return (target, pole, rotation) => {
    direction.subVectors(target, a.position)
    const distance = clamp(direction.length(), Math.abs(lenA - lenB) + 0.001, lenA + lenB - 0.001)
    direction.normalize()
    const along = (lenA * lenA - lenB * lenB + distance * distance) / (2 * distance)
    bend.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize()
    joint
      .copy(direction)
      .multiplyScalar(along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, lenA * lenA - along * along)))
    a.quaternion.setFromUnitVectors(upper, bend.copy(joint).normalize())
    inv.copy(a.quaternion).invert()
    direction.multiplyScalar(distance).sub(joint).normalize()
    b.quaternion.setFromUnitVectors(lower, direction).premultiply(inv)
    end.quaternion.copy(rotation).premultiply(inv)
    end.quaternion.premultiply(inv.copy(b.quaternion).invert())
  }
}

export function loadOperators() {
  if (typeof Image === 'undefined') return
  return new GLTFLoader().loadAsync(assetURL('operator.glb')).then(({ scene }) => scene)
}

// Wraparound smoked lenses, fitted to the balaclava just above the bridge.
const visor = new T.SphereGeometry(1, 20, 10).scale(0.116, 0.036, 0.066).translate(0, 0.175, -0.084)
const visorMaterial = new T.MeshStandardMaterial({ color: 0x33261d, metalness: 0.67, roughness: 0.19 })
export function poseOperator(root, source, index, mobile) {
  const rig = clone(source)
  root.add(rig)
  const byName = (name) => rig.getObjectByName(name)
  const skin = byName('Uniform')
  skin.material = uniform(skin.material, index)
  skin.castShadow = !mobile
  skin.receiveShadow = true
  skin.boundingSphere = new T.Sphere(new V(0, 0.96, 0), 1.38)
  const hips = byName('pelvis'),
    chest = byName('chest'),
    head = byName('head')
  const goggles = new T.Mesh(visor, visorMaterial)
  head.add(goggles)
  const weapon = new T.Mesh(longarm('Rifle').geo, weaponMaterial)
  weapon.castShadow = !mobile
  weapon.receiveShadow = true
  chest.add(weapon)
  const legs = [],
    arms = []
  for (const side of ['L', 'R']) {
    legs.push(limb(byName('thigh' + side), byName('shin' + side), byName('boot' + side)))
    arms.push(limb(byName('arm' + side), byName('forearm' + side), byName('hand' + side)))
  }
  const target = new V(),
    pole = new V(),
    rot = new T.Quaternion(),
    euler = new T.Euler()
  let phase = index * 0.82,
    stride = 0,
    vx = 0,
    vz = 0,
    time = index * 0.62,
    recoil = 0,
    lastShot = 0,
    tilt = 0,
    flinch = 0,
    health = 100,
    fall = 0
  function update(game, p, dt, dx, dz, reset) {
    skin.material.userData.neon.value = maps[game.map]?.region === 2 ? 1 : 0
    const k = 1 - Math.exp(-14 * dt)
    if (reset) {
      vx = vz = stride = recoil = 0
      health = p.hp
      fall = flinch = 0
      lastShot = p.shots
      tilt = p.pitch
    }
    flinch = p.hp < health ? 1 : Math.max(0, flinch - dt * 5.2)
    health = p.hp
    fall = p.hp > 0 ? 0 : Math.min(1, fall + dt * 1.8)
    const slump = fall * fall * (3 - 2 * fall)
    const turn = root.rotation.y
    const x = dx * Math.cos(turn) - dz * Math.sin(turn),
      z = dx * Math.sin(turn) + dz * Math.cos(turn)
    const inv = dt > 0 && !reset ? 1 / dt : 0
    vx += (x * inv - vx) * k
    vz += (z * inv - vz) * k
    const speed = Math.min(9, Math.hypot(vx, vz))
    const walk = clamp(speed / 1.25, 0, 1)
    const run = clamp((speed - 2) / 4.4, 0, 1)
    stride += (walk - stride) * k
    const cadence = 7.6 + run * 7.2
    phase = (phase + dt * cadence * walk) % (pi * 2)
    time += dt
    tilt += (p.pitch - tilt) * k
    recoil = p.shots !== lastShot ? 1 : Math.max(0, recoil - dt * 12)
    lastShot = p.shots
    const reload = Math.sin(pi * clamp(p.reloading / reloadTime(game, p), 0, 1))
    const swing = Math.sin(phase),
      breath = Math.sin(time * 2.9)
    const contact = clamp(0.51 - speed * 0.047, 0.18, 0.5)
    const bob = -Math.cos(2 * phase - 2 * pi * contact) * stride
    hips.position.set(0.024 * swing * stride, 0.896 - 0.058 * run + 0.029 * bob - slump * 0.49, slump * 0.096)
    chest.rotation.set(
      -0.16 - run * 0.115 + 0.012 * breath + flinch * 0.16 - slump * 0.98,
      -0.24 + 0.048 * swing * stride + flinch * 0.045,
      -0.018 * vx - 0.048 + slump * 0.32,
      'YXZ',
    )
    head.rotation.set(0.078 + tilt * 0.63 + run * 0.14 - 0.44 * slump, 0.24, -0.116 - 0.069 * flinch)
    const { geo, end } = longarm(guns[p.gun].type)
    weapon.geometry = geo
    weapon.userData.muzzle = -end - 0.062
    weapon.position.set(
      0.056,
      0.51 + 0.006 * breath - 0.124 * reload - 0.129 * run,
      -0.307 + 0.033 * recoil + 0.035 * reload,
    )
    weapon.rotation.set(
      0.166 + tilt + 0.086 * recoil + 0.24 * reload - 0.136 * run - 0.61 * slump,
      0.24 + 0.34 * reload,
      -0.68 * reload,
      'YXZ',
    )
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1
      const support = i === 0
      const reach = end < 0.3 ? 0.072 : 0.14
      target.set(
        support ? -0.038 : 0.038,
        support ? -0.054 - 0.156 * reload : -0.077,
        support ? -reach + 0.102 * reload : 0.096,
      )
      target.applyQuaternion(weapon.quaternion).add(weapon.position)
      pole.set(sign * 0.91, -1, 0.48)
      rot
        .setFromEuler(euler.set(support ? 0.99 : 0.41, support ? -0.43 : 0.54, support ? -0.62 : 0.24, 'YXZ'))
        .premultiply(weapon.quaternion)
      arms[i](target, pole, rot)
      // Advance the planted boot at ground speed, then lift and cycle it forward.
      const t = (phase / (2 * pi) + i * 0.5) % 1
      const airborne = clamp((t - contact) / (1 - contact), 0, 1)
      const lift = Math.sin(airborne * pi)
      const progress = t < contact ? 0.5 - t / contact : airborne * airborne * (3 - 2 * airborne) - 0.5
      const scale = (progress * stride * 2 * pi * contact) / cadence
      target.set(
        sign * (0.178 + 0.015 * stride) + vx * scale - hips.position.x,
        0.11 + (0.114 + run * 0.095) * lift * stride - hips.position.y,
        0.027 + sign * 0.081 * (1 - stride) + vz * scale + slump * 0.32,
      )
      pole.set(sign * 0.26, 0, -1)
      rot.setFromEuler(euler.set(-lift * stride * 0.39 - slump * 0.96, -sign * 0.1, 0))
      legs[i](target, pole, rot)
    }
  }
  return {
    rig,
    skin,
    weapon,
    update,
    get fallen() {
      return fall >= 1
    },
  }
}
