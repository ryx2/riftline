import * as T from 'three'
import { poseOperator } from './operator.mjs'
import { below, ground } from './elevation.mjs'
import { fixtureAt } from './fixtures.mjs'
import { directAt, skyAt } from './skylight.mjs'
import { sunlight } from './light.mjs'
import { lowering, skid } from './stance.mjs'

// The near gun and gloves have a separate field of view. Retain only the
// uniform below the belt in the world pass, sharing skinned attributes and
// animation with the full operator that casts the shadow.
function lowerBody(mesh, top) {
  const { geometry, skeleton } = mesh
  const { position, skinIndex } = geometry.attributes
  const keep = skeleton.bones.map((b) => /^(pelvis|thigh|shin|boot)/.test(b.name))
  const body = new T.BufferGeometry()
  for (const [name, array] of Object.entries(geometry.attributes)) body.setAttribute(name, array)
  const index = [],
    src = geometry.index.array
  const valid = (i) => position.getY(i) < top && keep[skinIndex.getX(i)]
  for (let i = 0; i < src.length; i += 3)
    if (valid(src[i]) && valid(src[i + 1]) && valid(src[i + 2])) index.push(src[i], src[i + 1], src[i + 2])
  body.setIndex(index)
  mesh.geometry = body
  mesh.castShadow = false
}

// Three uses its own depth material in the shadow pass. Clip the full
// caster in the color pass so it never obscures the first-person camera.
const shadowOnly = new T.ShaderMaterial({
  vertexShader: 'void main(){gl_Position=vec4(2.,2.,2.,1.);}',
  fragmentShader: 'void main(){discard;}',
  depthWrite: false,
  colorWrite: false,
})

export function firstPersonBody(scene, source, mobile) {
  const root = new T.Group()
  root.name = 'First-person body'
  root.visible = false
  scene.add(root)
  const actor = poseOperator(root, source, 0, mobile, true)
  const { skin, gear, weapon } = actor
  actor.contact.head.getObjectByName('Class head').visible = false
  if (mobile) weapon.visible = false
  else {
    const caster = new T.SkinnedMesh(actor.contact.shadowSource, shadowOnly)
    caster.bind(skin.skeleton, skin.bindMatrix)
    caster.boundingSphere = skin.boundingSphere
    caster.castShadow = true
    skin.parent.add(caster)
    weapon.material = shadowOnly
  }
  lowerBody(skin, 0.95)
  lowerBody(gear, 1.2)
  let previousX = 0,
    previousZ = 0,
    previousArena,
    previousPlayer
  function update(game, p, dt, reset, phase, arena, feet, camera, sun) {
    const jump =
      reset ||
      !root.visible ||
      previousArena !== arena ||
      previousPlayer !== p.id ||
      Math.hypot(p.x - previousX, p.z - previousZ) > 1.35
    previousArena = arena
    previousPlayer = p.id
    root.visible = p.hp > 0
    if (!root.visible) return
    // As the head inclines, the eyes move in front of the belt. Move the
    // rig rearward so the camera and authoritative aim origin stay fixed.
    // Drive the gait only from travel, not from turning in place.
    const back = 0.075 + 0.188 * T.MathUtils.smoothstep(-p.pitch, 0.33, 1.35)
    const x = p.x - Math.sin(p.yaw) * back,
      z = p.z + Math.cos(p.yaw) * back
    const dx = p.x - previousX,
      dz = p.z - previousZ
    previousX = p.x
    previousZ = p.z
    root.position.set(x, ground(x, z, below(p.z, p.under, p.x)), z)
    root.rotation.y = -p.yaw
    const uniforms = skin.material.userData
    uniforms.friendly.value = Number(p.team != null)
    uniforms.skyAccess.value = skyAt(arena.userData.skyLight, p.x, p.z, 6 + Math.round(root.position.y * 5))
    fixtureAt(
      arena.userData.fixtures,
      p.x,
      p.z,
      uniforms.lamps.value,
      root.position.y + 0.58 - 0.31 * lowering(p),
    )
    arena.userData.stage?.spill(p, 0.58, uniforms.lamps.value)
    const slide = skid(p)
    const plant = actor.update(game, p, dt, dx, dz, jump, undefined, slide, phase)
    // Don't submit geometry below the bottom edge of the view.
    skin.visible = gear.visible = slide > 0 || p.pitch - (camera.fov * Math.PI) / 360 < -0.7
    const beam = mobile
      ? (directAt(arena.userData.skyLight, p.x, p.z) ?? sunlight(p.x, p.z, sun, p.under))
      : 1
    feet.add(actor, sun, beam, camera, below(p.z, p.under, p.x))
    arena.userData.track?.(actor, p, plant, slide > 0.2, jump)
    arena.userData.reflectPlayer?.(actor, camera)
  }
  return { root, actor, update }
}
