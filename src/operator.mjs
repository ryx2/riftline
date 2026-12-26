import { floorAt } from './elevation.mjs'
import { fadeParts } from './clearance.mjs'
import { coat } from './uniform-shade.mjs'
import { remoteFinish, opticParts } from './remote-optics.mjs'
import { headGeometry, headMaterial, uniformBody, portraits, dye } from './headgear.mjs'
import { classes, validIndex } from './catalog.mjs'
import { bend, skid } from './stance.mjs'
import { footwork } from './stride.mjs'
import { outfit, applyShade } from './equipment.mjs'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { assetURL } from './materials.mjs'
import { maps } from './maps.mjs'
import { finishTile } from './finishes.mjs'
import { clamp, free, guns, reloadTime } from './sim.mjs'

const V = T.Vector3
const pi = Math.PI
const faces = new WeakMap()
const profiles = new Map()
const weaponMaterial = remoteFinish()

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
function uniform(base, index, fitted) {
  const m = base.clone()
  if (fitted) m.defines = { ...m.defines, FITTED: 1 }
  m.userData.friendly = { value: 0 }
  m.userData.lamps = { value: new T.Color(0) }
  m.userData.skyAccess = { value: 1 }
  m.userData.neon = { value: 0 }
  m.userData.dye = { value: new T.Color(dye(index)) }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.friendly = m.userData.friendly
    shader.uniforms.lamps = m.userData.lamps
    shader.uniforms.skyAccess = m.userData.skyAccess
    shader.uniforms.neon = m.userData.neon
    shader.uniforms.cloth = { value: finishTile() }
    shader.uniforms.dye = m.userData.dye
    const share = 'varying vec3 vRest; varying float vGlove; varying float vSky; varying float vArm;\n'
    shader.vertexShader =
      'attribute float skyVisibility;\n' +
      share +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vRest=position; vArm=step(5.5,skinIndex.x)*step(skinIndex.x,7.5)+step(11.5,skinIndex.x)*step(skinIndex.x,13.5); vGlove=uv.x < -7. ? uv.y : 0.;\n#ifdef FITTED\nvSky=skyVisibility;\n#else\nvSky=1.;\n#endif\n',
      )
    shader.fragmentShader =
      share +
      'uniform sampler2D cloth; uniform vec3 dye,lamps; uniform float friendly; uniform float neon,skyAccess;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float x=abs(vRest.x), h=vRest.y;
      vec2 uv=vec2(vRest.x+vRest.z*.69,vRest.y+vRest.z*.31);
      float cloud=texture2D(cloth,uv*1.54).b;
      float noise=texture2D(cloth,uv*3.8).r;
      float fleck=texture2D(cloth,floor(uv*136.)/136.*4.3).b;
      float px=length(fwidth(vRest));
      float closeUp=1.-smoothstep(.005,.022,px);
      float field=cloud*.55+mix(.5,fleck,closeUp)*.45+noise*.038;
      float camoPattern=.18+.36*smoothstep(.45,.464,field)+.34*smoothstep(.51,.52,field);
      camoPattern*=1.-.75*smoothstep(.576,.588,field);
      camoPattern*=.52+.81*noise;
      float sleeve=smoothstep(.22,.78,vArm)*step(.982,h);
      float trousers=step(.243,h)*step(h,.902)*step(x,.256);
      float helmet=step(1.761,h)*step(-.119,vRest.z);
      vec3 albedo=diffuseColor.rgb;
      float detail=clamp(albedo.r*12.+.42,.38,1.37);
      float vest=step(.979,h)*step(h,1.504)*(1.-sleeve);
      float boot=1.-step(.243,h);
      diffuseColor.rgb*=1.3;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.106,.088,.068)*(.43+1.28*noise),boot*.72);
      if(boot>.5){
        float ankle=h+.08*vRest.z;
        float welt=abs(h-.041+.02*vRest.z);
        float rib=abs(fract(55.*ankle)-.5);
        float counter=h-.45*vRest.z;
        float toe=vRest.z+.157+.23*h;
        float panel=step(counter,.081)+step(toe,0.);
        float stitch=min(abs(counter-.081),abs(toe));
        vec3 leather=diffuseColor.rgb*(.57+.65*noise);
        leather*=mix(1.,.49+.27*noise,clamp(panel,0.,1.));
        leather*=1.-.49*(1.-smoothstep(.001,.004,stitch))*closeUp;
        leather*=mix(1.,.46+.21*smoothstep(.17,.38,rib)*closeUp,smoothstep(.155,.163,ankle));
        leather*=.61+.39*smoothstep(.036,.046,h);
        diffuseColor.rgb=leather*(1.+.44*(1.-smoothstep(0.,.002,welt))*closeUp);
      }
      diffuseColor.rgb+=vec3(.032,.028,.02)*vest*(cloud+noise);
      diffuseColor.rgb+=dye*camoPattern*detail*(sleeve+trousers+helmet)*.82;
      float kneeWeb=abs(h-.439+.12*vRest.z);
      float edgeWidth=clamp(px,.001,.015);
      vec3 elastic=vec3(.037,.036,.026)*(.63+.69*noise+.29*smoothstep(.009,.012,kneeWeb));
      diffuseColor.rgb=mix(diffuseColor.rgb,elastic,1.-smoothstep(.013-edgeWidth,.014+edgeWidth,kneeWeb));
      diffuseColor.rgb*=.81+.39*noise;
      diffuseColor.rgb*=mix(.38,1.,smoothstep(0.,.14,h));
      if(vGlove>0.){
        vec4 suede=textureLod(cloth,uv*10.,2.);
        float panel=vGlove*(.31+.97*suede.r+.34*cloud+.22*suede.a);
        panel*=.87+.13*smoothstep(-.16,-.11,vRest.z);
        diffuseColor.rgb=vec3(.061,.052,.039)*panel;
      }
      // Compression folds curve around the arms and legs. A low-frequency
      // warp interrupts the ridges, with tighter ripples at the joints.
      float clothMask=max(sleeve,trousers)*closeUp;
      float joint=min(abs(h-1.18),min(abs(h-.49),abs(h-.285)));
      float crush=1.-smoothstep(.02,.18,joint);
      float seam=h+vRest.z*(.31-.6*crush)+x*.27;
      float wave=seam*104.+sin(vRest.z*33.+vRest.x*19.+h*16.)*1.79+cloud*4.;
      float furrow=.5+.5*sin(wave+1.3*cos(h*38.+vRest.x*28.));
      float fold=furrow*furrow*(.24+.76*crush);
      float band=abs(h-1.305+vRest.z*.11+vRest.x*.028);
      float tape=step(band,.022)*sleeve;
      float hem=step(.018,band)*step(band,.026)*sleeve;
      float relief=clothMask*(.0038*fold+.00042*noise+.0019*tape);
      diffuseColor.rgb*=1.-clothMask*.33*fold;
      diffuseColor.rgb*=mix(.27,1.08,vSky);
      diffuseColor.rgb*=1.-.54*hem*closeUp;
      vec3 bandColor=mix(vec3(.93,.154,.029),vec3(.03,.66,1.),friendly);
      diffuseColor.rgb=mix(diffuseColor.rgb,bandColor*detail*(.65+.51*noise)*(.57+.53*vSky)*(1.-hem*.56*closeUp),tape);
    `,
      )
    // Perturb in the deformed frame. The world-scale slope survives
    // skinning and zoom, and the pattern fades before hitting pixel size.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 u=cross(dy,normal),v=cross(normal,dx);
      float det=dot(dx,u);
      vec3 slope=u*dFdx(relief)+v*dFdy(relief);
      normal=normalize(normal+sign(det)*slope/max(1.e-8,abs(det)));
    `,
    )
    // Keep team colors, direct light and the silhouette rim legible in shelter.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <aomap_fragment>',
      `
      #include <aomap_fragment>
      reflectedLight.indirectDiffuse *= mix(.65,1.,skyAccess)*mix(.54,1.06,vSky);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*lamps*.83;
      reflectedLight.indirectSpecular *= mix(.58,1.,skyAccess)*vSky;
      `,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      // Cool skylight on the silhouette and warm bounce from the stalls.
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
      outgoingLight+=neon*(vec3(.052,.138,.19)*rim+diffuseColor.rgb*vec3(.44,.24,.145)+bandColor*.45*tape);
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

// Convert the reduced armory to one shared draw per weapon, including
// the sight. The basic class shapes remain available if this file fails.
const detail = new WeakMap()
export function remoteWeapons(scene) {
  const arsenal = new Map()
  scene.updateMatrixWorld()
  for (const gun of guns) {
    const mesh = scene.getObjectByName(gun.name)
    if (!mesh?.isMesh) continue
    const g = mesh.geometry
    const point = new V(),
      normal = new V(),
      color = new T.Color()
    const n = new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
    const pos = [],
      normals = [],
      colors = []
    for (let i = 0; i < g.attributes.position.count; i++) {
      point.fromBufferAttribute(g.attributes.position, i).applyMatrix4(mesh.matrixWorld)
      pos.push(...point.toArray())
      normal.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(n)
      normals.push(...normal.toArray())
      color.fromBufferAttribute(g.attributes.color, i)
      colors.push(...color.toArray())
    }
    const geo = new T.BufferGeometry()
    for (const [key, data] of [
      ['position', pos],
      ['normal', normals],
      ['color', colors],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(data, 3))
    geo.setIndex(g.index)
    geo.computeBoundingBox()
    geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    const parts = [geo, ...opticParts(gun.type)]
    arsenal.set(gun.name, { geo: mergeGeometries(parts), end: -geo.boundingBox.min.z - 0.048 })
  }
  return arsenal
}
export function loadOperators() {
  if (typeof Image === 'undefined') return
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const rig = loader.loadAsync(assetURL('operator.glb'))
  const guns = loader
    .loadAsync(assetURL('remote.glb'))
    .then(({ scene }) => remoteWeapons(scene))
    .catch(() => console.warn('Using basic weapon profiles'))
  return Promise.all([rig, guns, portraits()]).then(([{ scene }, library, atlas]) => {
    faces.set(scene, atlas)
    if (library) detail.set(scene, library)
    return scene
  })
}

export function poseOperator(root, source, index, mobile, local = false) {
  const rig = clone(source)
  root.add(rig)
  const byName = (name) => rig.getObjectByName(name)
  const skin = byName('Uniform')
  const shadowSource = skin.geometry
  const atlas = faces.get(source)
  const fitted = !!atlas || typeof Image === 'undefined'
  skin.material = uniform(skin.material, index, fitted)
  if (fitted) {
    skin.geometry = uniformBody(skin.geometry, skin.skeleton)
    if (!skin.geometry.hasAttribute('skyVisibility')) applyShade(skin.geometry, coat)
  }
  skin.castShadow = !mobile
  skin.receiveShadow = true
  skin.boundingSphere = new T.Sphere(new V(0, 0.96, 0), 1.38)
  const gear = outfit(skin, mobile, local)
  const library = detail.get(source)
  const hips = byName('pelvis'),
    chest = byName('chest'),
    head = byName('head')
  const face = new T.Mesh(headGeometry(index), headMaterial(atlas ?? null, skin.material.userData.neon))
  face.name = 'Class head'
  face.receiveShadow = true
  face.castShadow = !mobile
  face.visible = !!atlas || typeof Image === 'undefined'
  head.add(face)
  let kit = index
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
  const rest = new V(),
    ankle = new T.Quaternion()
  const contactRig = {
    shadowSource,
    pelvis: hips,
    head,
    legs: ['L', 'R'].map((side) => ({
      boot: byName('boot' + side),
      knee: byName('shin' + side),
      hip: byName('thigh' + side),
      arm: byName('arm' + side),
      elbow: byName('forearm' + side),
      hand: byName('hand' + side),
    })),
  }
  const gait = footwork()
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
    downTime = 0,
    landing = 0,
    fall = 0
  let side = 0,
    front = 1,
    high = 0,
    braced = 0
  function react(dx, dz, headshot) {
    const angle = Math.atan2(dx, dz) - root.rotation.y
    side = Math.sin(angle)
    front = Math.cos(angle)
    high = headshot ? 1 : 0
    flinch = 1
  }
  function update(game, p, dt, dx, dz, reset, duck = bend(p), slide = skid(p), localPhase) {
    const next = validIndex(classes, p.kit ?? index)
    if (kit !== next) {
      kit = next
      face.geometry = headGeometry(kit)
      skin.material.userData.dye.value.setHex(dye(kit))
    }
    skin.material.userData.neon.value = maps[game.map]?.region === 2 ? 1 : 0
    const k = 1 - Math.exp(-14 * dt)
    if (reset) {
      vx = vz = stride = recoil = 0
      side = high = braced = 0
      front = 1
      health = p.hp
      fall = flinch = 0
      lastShot = p.shots
      tilt = p.pitch
    }
    flinch = p.hp < health ? 1 : Math.max(0, flinch - dt * 5.2)
    health = p.hp
    if (!p.hp && !downTime) {
      // Fold up against cover instead of extending legs through the wall.
      const { x, z } = root.position
      const sn = Math.sin(root.rotation.y),
        cs = Math.cos(root.rotation.y)
      const clear = (d) => free(x + sn * d, z + cs * d, 0.32)
      landing = clear(0.68) && clear(-0.68) ? (front >= 0 ? 1 : -1) : 0
    }
    downTime = p.hp ? 0 : downTime + dt
    fall = Math.min(1, downTime * 1.8)
    const slump = fall * fall * (3 - 2 * fall)
    slide *= 1 - slump
    const low = duck * (1 - slump)
    const turn = root.rotation.y
    const x = dx * Math.cos(turn) - dz * Math.sin(turn),
      z = dx * Math.sin(turn) + dz * Math.cos(turn)
    const inv = dt > 0 && !reset ? 1 / dt : 0
    vx += (x * inv - vx) * k
    vz += (z * inv - vz) * k
    const velocity = Math.hypot(vx, vz)
    const speed = Math.min(9, velocity)
    if (velocity > speed) {
      const scale = speed / velocity
      vx *= scale
      vz *= scale
    }
    const walk = clamp(speed / 1.25, 0, 1) * (1 - slide)
    const run = clamp((speed - 2) / 4.4, 0, 1) * (1 - low)
    stride += (walk - stride) * k
    const heading = gait.orient(turn, vx, vz, dt, reset)
    const cadence = 7.6 + run * 6.8 + Math.max(0, speed - 6.4) * 0.68
    const previousFoot = phase < pi
    phase = localPhase ?? (phase + dt * cadence * walk) % (pi * 2)
    time += dt
    tilt += (p.pitch - tilt) * k
    recoil = p.shots !== lastShot ? 1 : Math.max(0, recoil - dt * 12)
    lastShot = p.shots
    const reload = Math.sin(pi * clamp(p.reloading / reloadTime(game, p), 0, 1))
    const swing = Math.sin(phase),
      breath = Math.sin(time * 2.9)
    const contact = clamp(0.51 - speed * 0.047, 0.18, 0.5)
    braced = recoil > 0 ? 0.28 : Math.max(0, braced - dt)
    const hurry = run * (1 - clamp(braced * 9, 0, 1)) * (1 - reload)
    const kickback = flinch * flinch * (1 - slump)
    const bob = -Math.cos(2 * phase - 2 * pi * contact) * stride
    // Opposite shoulder leads the planted leg. Counter-rotate the head
    // and gun so the aim stays steady while firing through a stride.
    const drive = stride * (1 - slump) * (1 - slide)
    const lead = drive * Math.cos(phase + 0.28)
    const twist = lead * (0.049 + 0.092 * hurry)
    const lean = run * 0.115 + hurry * (0.113 - bob * 0.034)
    hips.rotation.y = heading - lead * (0.043 + 0.108 * run)
    hips.position.set(
      -0.021 * drive * Math.cos(phase - pi * contact),
      0.882 - 0.492 * low - 0.165 * slide - 0.042 * run + (0.022 + 0.022 * run) * bob - slump * 0.515,
      slump * 0.096 + 0.097 * low + 0.054 * slide,
    )
    chest.rotation.set(
      -0.16 - 0.23 * low + 0.39 * slide - lean + 0.012 * breath + kickback * front * 0.18 - slump * 1.05,
      -0.24 + twist + kickback * side * 0.12 - hips.rotation.y + heading * 0.14,
      -0.21 * slide +
        0.046 * lead * hurry -
        0.018 * vx -
        0.048 -
        kickback * side * 0.24 +
        slump * (side * 0.6 + 0.14),
      'YXZ',
    )
    head.rotation.set(
      0.034 +
        0.23 * low -
        0.39 * slide +
        kickback * front * high * 0.21 +
        tilt * 0.63 +
        lean +
        run * 0.021 -
        0.44 * slump,
      0.24 - heading * 0.14 - twist,
      -0.159 - (0.075 + high * 0.12) * kickback * side,
    )
    const gun = guns[p.gun]
    const pistol = gun.type === 'Pistol'
    const { geo, end } = library?.get(gun.name) ?? longarm(gun.type)
    weapon.geometry = geo
    weapon.userData.muzzle = -end - 0.062
    weapon.position.set(
      0.065 + 0.037 * swing * hurry,
      0.529 + 0.005 * breath - 0.124 * reload - 0.078 * hurry - 0.019 * bob * run,
      (pistol ? -0.427 : -0.293) + 0.036 * recoil + 0.035 * reload + 0.023 * lead * hurry,
    )
    weapon.rotation.set(
      0.166 +
        0.23 * low -
        0.39 * slide +
        tilt +
        0.086 * recoil +
        0.24 * reload +
        lean -
        (0.301 + 0.047 * swing) * hurry -
        0.61 * slump,
      0.24 + 0.34 * reload - heading * 0.14 + (0.324 + 0.072 * swing) * hurry - twist * (1 - hurry),
      -0.68 * reload + (0.31 + 0.102 * lead) * hurry,
      'YXZ',
    )
    // Rotate the local ground gradient into the operator's frame for foot IK.
    const floor = floorAt(root.position.x, root.position.z)
    const gradeX = floor ? floor.gx * Math.cos(turn) - floor.gz * Math.sin(turn) : 0
    const gradeZ = floor ? floor.gx * Math.sin(turn) + floor.gz * Math.cos(turn) : 0
    // Let the knees give way first, then roll the shoulders over the
    // pelvis. Keep the hands attached to the receiver throughout the fall.
    const settle = landing ? T.MathUtils.smoothstep(fall, 0.12, 1) : 0
    if (settle) {
      const mix = (a, b) => a + (b - a) * settle
      const back = landing > 0
      hips.position.y = mix(hips.position.y, 0.18)
      hips.position.z = mix(hips.position.z, 0.048 * landing)
      hips.rotation.y *= 1 - settle
      chest.rotation.set(
        mix(chest.rotation.x, landing * 1.78 - Math.atan(gradeZ)),
        mix(chest.rotation.y, side * 0.26),
        mix(chest.rotation.z, side * 0.27 + 0.085),
        'YXZ',
      )
      head.rotation.set(
        mix(head.rotation.x, -0.22 * landing),
        mix(head.rotation.y, 0.42 + side * 0.32),
        mix(head.rotation.z, 0.19),
      )
      weapon.position.set(
        mix(weapon.position.x, 0.09),
        mix(weapon.position.y, back ? 0.28 : 0.39),
        mix(weapon.position.z, back ? -0.29 : -0.14),
      )
      weapon.rotation.set(
        mix(weapon.rotation.x, 0),
        mix(weapon.rotation.y, 1.39),
        mix(weapon.rotation.z, -0.64),
        'YXZ',
      )
    }
    const step = {
      gradeX,
      gradeZ,
      phase,
      stride,
      run,
      cadence,
      contact,
      vx,
      vz,
      dx: x,
      dz: z,
      slump,
      low,
      slide,
    }
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1
      const support = i === 0
      if (fitted) {
        if (!support) target.set(0.038, -0.082, 0.096)
        else if (pistol) target.set(-0.051, -0.154 - 0.094 * reload, -0.029 + 0.043 * reload)
        else target.set(-0.056, -0.039 - 0.154 * reload, -0.14 + 0.102 * reload)
        rot.setFromEuler(
          euler.set(
            support ? (pistol ? 1.3 - 0.75 * reload : reload * 0.55) : 0,
            0,
            support ? reload * 0.44 : 0,
            'YXZ',
          ),
        )
      } else {
        // The original rig still works if the portrait sheet is unavailable.
        const reach = pistol ? 0.072 : 0.14
        target.set(
          support ? -0.038 : 0.038,
          support ? -0.031 - 0.146 * reload : -0.082,
          support ? -reach + 0.102 * reload : 0.096,
        )
        rot.setFromEuler(
          euler.set(support ? 0.99 : 0.41, support ? -0.43 : 0.54, support ? -0.62 : 0.24, 'YXZ'),
        )
      }
      target.applyQuaternion(weapon.quaternion).add(weapon.position)
      pole.set(sign * 0.91, -1, 0.48)
      rot.premultiply(weapon.quaternion)
      arms[i](target, pole, rot)
      gait.solve(i, target, pole, rot, euler, hips, step)
      if (settle) {
        const x = sign * (i ? 0.24 : 0.29)
        const z = -landing * (i ? 0.55 : 0.78)
        target.lerp(rest.set(x, 0.14 - hips.position.y + gradeX * x + gradeZ * z, z), settle)
        pole.lerp(rest.set(sign * 0.56, landing > 0 ? 1 : -0.08, -0.18), settle)
        rot.slerp(
          ankle.setFromEuler(euler.set(landing > 0 ? (i ? 0.42 : 1.1) : -0.28, -sign * 0.32, sign * 0.24)),
          settle,
        )
      }
      legs[i](target, pole, rot)
    }
    // Foot IK enters its planted phase at each half cycle.
    contactRig.planted = phase < pi ? 0 : 1
    return p.hp && !reset && speed > 0.7 && phase < pi !== previousFoot ? speed : 0
  }
  return {
    rig,
    fade: fadeParts(skin, face, gear, weapon),
    skin,
    gear,
    contact: contactRig,
    react,
    weapon,
    update,
    get fadeOut() {
      return T.MathUtils.smoothstep(downTime, 0.96, 1.32)
    },
    get fallen() {
      return fall >= 1
    },
  }
}
