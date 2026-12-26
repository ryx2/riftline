import { firstPersonBody } from '../src/first-person.mjs'
import { streetPlayers } from '../src/street-players.mjs'
import { footSpray } from '../src/foot-spray.mjs'
import { coat, kit as webbing } from '../src/uniform-shade.mjs'
import { firstPersonStride } from '../src/stride.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { contacts } from '../src/contact.mjs'
import { poseOperator, remoteWeapons } from '../src/operator.mjs'
import { ground } from '../src/elevation.mjs'
import { landingSpace } from '../src/collapse.mjs'
import { add, guns, newGame, reloadTime } from '../src/sim.mjs'

// Node lacks browser image decoding. Keep the embedded mesh and skeleton intact,
// stripping texture references in memory only. Playwright checks the WebGL path.
async function sourceRig() {
  const file = readFileSync('src/assets/operator.glb')
  const size = file.readUInt32LE(12)
  const doc = JSON.parse(file.toString('utf8', 20, 20 + size))
  doc.materials = [{}]
  delete doc.images
  delete doc.textures
  file.write(JSON.stringify(doc).padEnd(size, ' '), 20)
  const model = await new GLTFLoader().parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
    '',
  )
  return model.scene
}

test('the operator rig follows movement, pitch, weapon changes, reload, hit and respawn', async () => {
  const rig = await sourceRig()
  const root = new Group()
  const actor = poseOperator(root, rig, 0, false)
  const guest = poseOperator(new Group(), rig, 1, true)
  assert.equal(actor.skin.geometry, guest.skin.geometry)
  assert.notEqual(actor.skin.skeleton, guest.skin.skeleton)
  assert.equal(actor.skin.skeleton.bones.length, 15)
  assert.equal(actor.skin.castShadow, true)
  assert.equal(guest.skin.castShadow, false)
  const game = { mode: 0 }
  const p = { gun: 0, shots: 0, perk: 1, pitch: 0, hp: 100, reloading: 0 }
  const step = (x, z, reset = false) => {
    if (actor.update(game, p, 1 / 60, x, z, reset)) plants++
    root.updateMatrixWorld()
    for (const bone of actor.skin.skeleton.bones) {
      assert.ok(bone.matrixWorld.elements.every(Number.isFinite), bone.name)
      assert.ok(Math.abs(bone.quaternion.length() - 1) < 0.001)
    }
  }
  let plants = 0
  step(0, 0, true)
  const head = actor.rig.getObjectByName('head')
  const resting = new Vector3()
  head.getWorldPosition(resting)
  assert.ok(resting.y > 1.42 && resting.y < 1.6)
  const left = actor.rig.getObjectByName('bootL')
  const right = actor.rig.getObjectByName('bootR')
  const foot = new Vector3()
  let maxLift = 0
  const models = new Set()
  guns.forEach((gun, i) => {
    p.gun = i
    p.pitch = Math.sin(i * 2) * 1.34
    p.shots++
    const duration = reloadTime(game, p)
    for (let j = 0; j < 19; j++) {
      p.reloading = duration * (1 - j / 18)
      step(0.028, -0.091)
      const y = left.getWorldPosition(foot).y
      const other = right.getWorldPosition(foot).y
      maxLift = Math.max(maxLift, Math.abs(y - other))
      assert.ok(Math.min(y, other) > 0.06)
    }
    models.add(actor.weapon.geometry)
  })
  assert.ok(maxLift > 0.16)
  assert.ok(plants > 30 && plants < 45)
  plants = 0
  assert.equal(models.size, new Set(guns.map((g) => g.type)).size)
  p.hp = 0
  for (let i = 0; i < 39; i++) step(0, 0)
  assert.equal(plants, 0)
  assert.equal(actor.fallen, true)
  assert.ok(head.getWorldPosition(foot).y < 1)
  p.hp = 100
  step(0, 0, true)
  assert.equal(actor.fallen, false)
  assert.ok(head.getWorldPosition(foot).distanceTo(resting) < 0.02)
})

test('all 28 reduced weapons retain finite bounds and fit the remote draw budget', async () => {
  const file = readFileSync('src/assets/remote.glb')
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
  const models = remoteWeapons(gltf.scene)
  assert.equal(models.size, guns.length)
  for (const { name, type } of guns) {
    const { geo, end } = models.get(name)
    assert.ok(end > 0.09 && end < 1.15, name)
    assert.ok(geo.index.count / 3 < 2200, name)
    assert.equal(geo.groups.length, 0)
    const { uv, normal, position } = geo.attributes
    let front = 0,
      back = 0
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) > -2) continue
      assert.ok(position.getY(i) > 0.05)
      if (normal.getZ(i) < -0.9) front++
      if (normal.getZ(i) > 0.9) back++
    }
    if (type === 'Pistol') assert.equal(front + back, 0)
    else assert.ok(front >= 9 && back >= 9, name)
    for (const attribute of Object.values(geo.attributes)) {
      assert.ok(attribute.array.every(Number.isFinite), name)
    }
  }
})

test('gear shares skinning and seven mobile shadows clear when everyone leaves', async () => {
  const rig = await sourceRig()
  const scene = new Group()
  const pool = contacts(scene, true)
  const defaultTarget = {}
  let target = defaultTarget,
    draws = 0
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: (t) => (target = t),
    render: () => {
      draws++
    },
  }
  const camera = { position: new Vector3(0, 1.56, 6) }
  const sun = { position: new Vector3(28, 19, 3), intensity: 4 }
  let previous
  for (let i = 0; i < 7; i++) {
    const root = new Group()
    root.position.set(i, 0, i)
    scene.add(root)
    const actor = poseOperator(root, rig, i, true)
    actor.update(
      { mode: 0, map: 21 },
      { pitch: 0, hp: 100, perk: 0, reloading: 0, gun: 0, shots: 0 },
      1 / 60,
      0,
      0,
      true,
    )
    assert.equal(actor.gear.skeleton, actor.skin.skeleton)
    if (previous) assert.equal(previous.gear.geometry, actor.gear.geometry)
    assert.ok(actor.gear.geometry.index.count / 3 < 6000)
    assert.equal(actor.gear.castShadow, false)
    pool.add(actor, sun, i === 0 ? 0.5 : 1, camera)
    previous = actor
  }
  pool.finish(renderer)
  const { geometry } = pool.mesh
  assert.ok(pool.mesh.visible)
  assert.equal(geometry.drawRange.count, 7 * 3 * 6)
  const { mask, shade } = pool.shadows
  assert.equal(draws, 1)
  assert.equal(target, defaultTarget)
  assert.equal(mask.geometry.instanceCount, 7)
  assert.equal(shade.geometry.instanceCount, 7)
  assert.equal(mask.geometry.attributes.position.count, mask.geometry.attributes.links.count)
  assert.ok(mask.geometry.attributes.position.count < 1600)
  assert.ok(mask.geometry.index.count / 3 < 3800)
  const data = mask.material.uniforms.bones.value.image.data
  assert.ok(data.every(Number.isFinite))
  assert.ok(data.some((x) => x !== 0))
  for (const a of Object.values(mask.geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
  for (let i = 0; i < 7; i++) {
    const frames = mask.geometry.attributes.frame
    assert.ok(Math.abs(frames.getX(i) - (i - (0.9 * 28) / 19)) < 0.001)
    assert.ok(Math.abs(frames.getW(i) - (i === 0 ? 0.215 : 0.43)) < 1e-5)
  }
  pool.add(previous, sun, false, camera)
  pool.add(previous, sun, true, { position: new Vector3(0, 1.56, 36) })
  pool.finish(renderer)
  assert.equal(shade.visible, false)
  assert.equal(draws, 1)
  assert.ok(geometry.drawRange.count <= geometry.index.count)
  for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
  pool.finish(renderer)
  assert.equal(pool.mesh.visible, false)
  assert.equal(geometry.drawRange.count, 0)
})

test('the planted boot holds its world position through a steady walk', async () => {
  const root = new Group()
  const actor = poseOperator(root, await sourceRig(), 0, true)
  const game = { mode: 0, map: 21 },
    p = { hp: 100, pitch: 0, gun: 0, shots: 0, perk: 0, reloading: 0 }
  const foot = new Vector3(),
    last = new Vector3()
  let planted = 0
  for (let i = 0; i < 120; i++) {
    root.position.z -= 0.04
    actor.update(game, p, 1 / 60, 0, -0.04, !i)
    actor.contact.legs[0].boot.getWorldPosition(foot)
    if (i > 30 && Math.abs(last.y - 0.109) < 0.001 && Math.abs(foot.y - 0.109) < 0.001) {
      assert.ok(foot.distanceTo(last) < 0.002)
      planted++
    }
    last.copy(foot)
  }
  assert.ok(planted > 18)
  const head = actor.contact.head,
    base = head.getWorldPosition(new Vector3())
  actor.react(1, 0, false)
  p.hp -= 22
  actor.update(game, p, 1 / 60, 0, 0, false)
  assert.ok(head.getWorldPosition(foot).distanceTo(base) > 0.04)
})

test('class changes reuse the rig and fit every face within its portrait cell', async () => {
  const rig = await sourceRig()
  const actor = poseOperator(new Group(), rig, 0, true)
  const face = actor.rig.getObjectByName('Class head')
  const geometries = new Set()
  const p = { gun: 0, shots: 0, perk: 1, pitch: 0, hp: 100, reloading: 0 }
  const change = (kit) => actor.update({ mode: 0 }, { ...p, kit }, 1 / 60, 0, 0, true)
  const first = face.geometry
  assert.ok(actor.contact.shadowSource.index.count > actor.skin.geometry.index.count)
  for (let kit = 0; kit < 12; kit++) {
    change(kit)
    const { position, normal, uv } = face.geometry.attributes
    for (const a of [position, normal, uv]) assert.ok(a.array.every(Number.isFinite))
    assert.ok(face.geometry.index.count / 3 < 6000)
    let textured = 0
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) < 0) continue
      assert.equal(Math.floor(uv.getX(i) * 4), kit % 4)
      assert.equal(Math.floor((1 - uv.getY(i)) * 3), Math.floor(kit / 4))
      textured++
    }
    assert.ok(textured > 500)
    geometries.add(face.geometry)
  }
  assert.equal(geometries.size, 12)
  change(-1)
  assert.equal(face.geometry, first)
})

test('footfalls use travel at high and low refresh rates and ignore pushing walls, respawns and corrections', () => {
  const p = { x: 0, z: 0, hp: 100 }
  for (const [speed, expected] of [
    [3.3, 8],
    [5.9, 12],
    [8.5, 16],
  ]) {
    const i = { a: 0, f: 1, ads: speed === 3.3, run: speed === 8.5 }
    for (const hz of [24, 30, 45, 60, 90, 120, 144]) {
      const stride = firstPersonStride()
      const dt = 1 / hz
      let count = 0
      p.z = 0
      stride(p, i, dt, true)
      for (let frame = 1; frame <= 4 * hz; frame++) {
        p.z = (-Math.floor((frame * 60) / hz) * speed) / 60
        if (stride(p, i, dt, false).plant) count++
      }
      assert.equal(count, expected, speed + ' m/s at ' + hz + ' Hz')
      for (let frame = 0; frame < hz; frame++) assert.equal(stride(p, i, dt, false).plant, 0)
      p.x += 9
      assert.equal(stride(p, i, dt, false).plant, 0)
      assert.equal(stride(p, i, dt, true).phase, 0)
    }
  }
})

test('the crouched pose lowers the head and weapon while keeping the boots planted', async () => {
  const root = new Group()
  const actor = poseOperator(root, await sourceRig(), 0, false)
  const p = { hp: 100, gun: 0, kit: 0, perk: 0, shots: 0, reloading: 0, pitch: 0 }
  const height = (node) => node.getWorldPosition(new Vector3()).y
  const head = actor.rig.getObjectByName('head')
  let prev = Infinity,
    gun
  for (let i = 0; i <= 12; i++) {
    p.duck = i / 12
    actor.update({ map: 26, mode: 0 }, p, 1 / 60, 0, 0, i === 0)
    root.updateMatrixWorld(true)
    if (!i) gun = height(actor.weapon)
    assert.ok(height(head) < prev)
    prev = height(head)
    for (const leg of actor.contact.legs) {
      assert.ok(Math.abs(height(leg.boot) - 0.109) < 0.012)
      assert.ok(height(leg.knee) > 0.07)
    }
  }
  assert.ok(prev > 0.9 && prev < 1.01)
  assert.ok(gun - height(actor.weapon) > 0.46)
})

test('a sliding operator extends one boot while the other knee folds up', async () => {
  const root = new Group()
  const actor = poseOperator(root, await sourceRig(), 0, false)
  const p = { hp: 100, gun: 0, kit: 0, perk: 0, shots: 0, reloading: 0, pitch: 0, duck: 1, slide: 0.3 }
  actor.update({ map: 26, mode: 0 }, p, 1 / 60, 0, 0, true)
  root.updateMatrixWorld(true)
  const pos = (node) => node.getWorldPosition(new Vector3())
  const [lead, support] = actor.contact.legs
  assert.ok(pos(lead.boot).z < pos(support.boot).z - 0.3)
  assert.ok(pos(lead.knee).y < pos(support.knee).y)
  for (const { boot } of actor.contact.legs) assert.ok(Math.abs(pos(boot).y - 0.112) < 0.035)
})

test('headgear triangles stay on a single material, with lined hoods and separate lenses', async () => {
  const rig = await sourceRig()
  const actor = poseOperator(new Group(), rig, 0, true)
  const head = actor.rig.getObjectByName('Class head')
  for (let kit = 0; kit < 12; kit++) {
    actor.update(
      { mode: 0 },
      { kit, gun: 0, shots: 0, perk: 1, pitch: 0, hp: 100, reloading: 0 },
      1 / 60,
      0,
      0,
      true,
    )
    const {
      attributes: { uv, normal, position },
      index,
    } = head.geometry
    const part = (i) => Math.min(0, uv.getX(index.getX(i)))
    let inner = 0,
      outer = 0,
      lens = 0
    for (let i = 0; i < index.count; i += 3) {
      assert.equal(part(i), part(i + 1))
      assert.equal(part(i), part(i + 2))
      if (part(i) === -5) lens++
      if (part(i) !== -2) continue
      const k = index.getX(i)
      if (position.getY(k) > 0.16) continue
      const radial = position.getX(k) * normal.getX(k) + position.getZ(k) * normal.getZ(k)
      if (radial < -0.04) inner++
      if (radial > 0.04) outer++
    }
    assert.equal(lens > 0, [3, 9, 11].includes(kit))
    if ([2, 6, 11].includes(kit)) assert.ok(inner > 100 && outer > 100)
  }
})

test('skinned fingers follow all weapon families through recoil and reloading without separate meshes', async () => {
  const root = new Group()
  const actor = poseOperator(root, await sourceRig(), 0, true)
  const body = actor.skin.geometry
  const { position, skinIndex, skinWeight, uv } = body.attributes
  const bones = actor.skin.skeleton.bones
  const ids = ['handL', 'handR'].map((n) => bones.findIndex((b) => b.name === n))
  const gloves = ids.map((id) => {
    const vertices = []
    for (let j = 0; j < uv.count; j++) {
      if (uv.getX(j) !== -8 || skinIndex.getX(j) !== id) continue
      assert.equal(skinWeight.getX(j), 1)
      assert.ok(uv.getY(j) > 0)
      vertices.push(j)
    }
    assert.ok(vertices.length > 200)
    return vertices
  })
  assert.ok(body.index.count / 3 < 12000)
  assert.equal(body.groups.length, 0)
  const game = { mode: 0, map: 15 }
  const pt = new Vector3()
  for (const [gun, { type }] of guns.entries()) {
    const p = { gun, kit: 0, shots: 0, perk: 1, pitch: 0, hp: 100, reloading: 0 }
    const sample = (reset) => {
      actor.update(game, p, 1 / 60, 0, 0, reset)
      root.updateMatrixWorld()
      return gloves.map((fingers) => {
        const pts = []
        for (const i of fingers) {
          actor.skin.applyBoneTransform(i, pt.fromBufferAttribute(position, i))
          actor.weapon.worldToLocal(actor.skin.localToWorld(pt))
          assert.ok(pt.toArray().every(Number.isFinite))
          pts.push(pt.clone())
        }
        return pts
      })
    }
    const [support, grip] = sample(true)
    const highest = Math.max(...support.map((a) => a.y))
    if (type === 'Pistol') assert.ok(highest < -0.035)
    else assert.ok(highest > 0 && Math.min(...support.map((a) => a.z)) < -0.21)
    p.shots++
    const [fired, trigger] = sample(false)
    assert.ok(trigger[0].distanceTo(grip[0]) < 0.001)
    assert.ok(fired[0].distanceTo(support[0]) < 0.001)
    p.reloading = reloadTime(game, p) * 0.5
    const [moved] = sample(false)
    assert.ok(support[0].distanceTo(moved[0]) > 0.06)
    p.reloading = 0
    const [restored] = sample(true)
    assert.ok(restored[0].distanceTo(support[0]) < 0.001)
  }
})

test('the fitted uniform and webbing share complete normalized occlusion samples', async () => {
  const source = await sourceRig()
  const actor = poseOperator(new Group(), source, 0, true)
  const other = poseOperator(new Group(), source, 11, false)
  for (const [part, encoded] of [
    ['skin', coat],
    ['gear', webbing],
  ]) {
    const { position, skyVisibility } = actor[part].geometry.attributes
    assert.equal(other[part].geometry.attributes.skyVisibility, skyVisibility)
    assert.equal(skyVisibility.count, position.count)
    assert.equal(skyVisibility.normalized, true)
    assert.ok(Buffer.from(encoded, 'base64').equals(skyVisibility.array))
    assert.ok(Math.min(...skyVisibility.array) < 100 && Math.max(...skyVisibility.array) > 220)
  }
  assert.equal(actor.contact.shadowSource.hasAttribute('skyVisibility'), false)
  const {
    index,
    attributes: { position },
  } = actor.skin.geometry
  const collar = new Set()
  for (const i of index.array) {
    if (Math.abs(position.getY(i) - 1.569) < 0.00001) collar.add(i)
  }
  assert.ok(collar.size > 30)
})

test('sprinting lifts the trailing heel, transfers weight and holds ground contact across refresh rates', async () => {
  const source = await sourceRig()
  const p = { gun: 0, shots: 0, perk: 0, pitch: 0, hp: 100, reloading: 0 }
  for (const hz of [24, 30, 60, 90, 144]) {
    const root = new Group()
    const actor = poseOperator(root, source, 0, true)
    const { boot, arm } = actor.contact.legs[0]
    const foot = new Vector3(),
      last = new Vector3(),
      point = new Vector3()
    let contacts = 0,
      trailing = false,
      minZ = Infinity,
      maxZ = -Infinity
    for (let i = 0; i < hz * 3; i++) {
      root.position.z -= 8.5 / hz
      actor.update({ mode: 0, map: 15 }, p, 1 / hz, 0, -8.5 / hz, !i)
      if (i < hz) continue
      boot.getWorldPosition(foot)
      if (foot.y > 0.36 && foot.z - root.position.z > 0.39) trailing = true
      if (Math.abs(foot.y - 0.109) < 0.001 && Math.abs(last.y - 0.109) < 0.001) {
        assert.ok(foot.distanceTo(last) < 0.002, hz + ' Hz')
        contacts++
      }
      last.copy(foot)
      assert.ok(boot.localToWorld(point.set(0, -0.108, -0.215)).y >= -0.001)
      const shoulder = arm.getWorldPosition(point).z - root.position.z
      minZ = Math.min(minZ, shoulder)
      maxZ = Math.max(maxZ, shoulder)
    }
    assert.ok(contacts > 1 && trailing && maxZ - minZ > 0.05, hz + ' Hz')
  }
})

test('both knee pads blend the shin and thigh without changing the total weight', async () => {
  const actor = poseOperator(new Group(), await sourceRig(), 0, true)
  const { skinIndex, skinWeight } = actor.gear.geometry.attributes
  const bones = actor.gear.skeleton.bones
  const pairs = new Set()
  for (let i = 0; i < skinWeight.count; i++) {
    assert.equal(skinWeight.getX(i) + skinWeight.getY(i), 1)
    if (skinWeight.getY(i) <= 0.2 || skinWeight.getY(i) >= 0.8) continue
    pairs.add([bones[skinIndex.getX(i)].name, bones[skinIndex.getY(i)].name].join('/'))
  }
  assert.deepEqual(pairs, new Set(['shinL/thighL', 'shinR/thighR']))
})

test('one street reflection batch follows seven poses and clears distant or departed operators', async () => {
  const mirror = new Group()
  const batch = streetPlayers(mirror)
  const source = await sourceRig()
  const camera = { position: new Vector3(0, 1.56, 4) }
  const { geometry, material } = batch.mesh
  const { bones } = material.uniforms
  const p = { hp: 100, gun: 0, shots: 0, reloading: 0, pitch: 0, perk: 0 }
  const roots = []
  for (let i = 0; i < 7; i++) {
    const root = new Group()
    root.position.x = i - 3
    const actor = poseOperator(root, source, i, true)
    roots.push(actor)
    actor.update({ map: 15, mode: 0 }, { ...p, duck: i % 2 }, 1 / 60, 0, 0, true)
    root.updateMatrixWorld(true)
    actor.skin.material.userData.friendly.value = i % 2
    batch.add(actor, camera)
  }
  batch.flush()
  assert.equal(mirror.children.length, 1)
  assert.equal(geometry.instanceCount, 7)
  assert.equal(batch.mesh.visible, true)
  assert.ok(geometry.index.count / 3 < 3800)
  const data = bones.value.image.data
  assert.ok(data.every(Number.isFinite))
  for (let i = 0; i < 7; i++) {
    assert.equal(geometry.attributes.cloth.getW(i), i % 2)
    const gun = roots[i].weapon.matrixWorld.elements
    for (let j = 0; j < 16; j++) assert.ok(Math.abs(data[(16 * i + 15) * 16 + j] - gun[j]) < 0.0001)
  }
  batch.add(roots[1], { position: new Vector3(0, 1, 20) })
  batch.flush()
  assert.equal(geometry.instanceCount, 0)
  assert.equal(batch.mesh.visible, false)
  batch.add(roots[2], camera)
  batch.flush()
  assert.equal(geometry.instanceCount, 1)
  batch.flush()
  assert.equal(geometry.instanceCount, 0)
  let released = 0
  for (const o of [material, geometry, bones.value]) o.addEventListener('dispose', () => released++)
  batch.dispose()
  assert.equal(mirror.children.length, 0)
  assert.equal(released, 3)
})

test('spray starts at the planted boot and expires in place even during a sprint', async () => {
  const root = new Group()
  const actor = poseOperator(root, await sourceRig(), 0, true)
  const pool = footSpray(new Group(), true)
  const geo = pool.mesh.geometry
  const p = { hp: 100, gun: 0, shots: 0, reloading: 0, pitch: 0, perk: 0 }
  const sides = new Set()
  for (let i = 0; i < 72; i++) {
    root.position.z -= 0.14
    const speed = actor.update({ map: 12, mode: 0 }, p, 1 / 60, 0, -0.14, !i)
    root.updateMatrixWorld(true)
    if (!speed) continue
    const { legs, planted } = actor.contact
    sides.add(planted)
    const sole = new Vector3(0, -0.09, -0.068).applyMatrix4(legs[planted].boot.matrixWorld)
    assert.ok(sole.y < 0.05)
    pool.land(actor, 0, -0.14, speed)
    pool.advance(0.1)
    assert.ok(pool.mesh.visible)
    const { landing } = geo.attributes
    const row = geo.instanceCount - 1
    assert.ok(Math.abs(landing.getZ(row)) < 0.001)
    assert.ok(Math.abs(landing.getX(row) - sole.x) < 0.001)
    assert.ok(Math.abs(landing.getY(row) - sole.z) < 0.001)
  }
  assert.equal(sides.size, 2)
  for (let j = 0; j < 7; j++) pool.advance(0.1)
  assert.equal(pool.mesh.visible, false)
  for (let i = 0; i < 100; i++) pool.emit(i, 0, 0, 0, 8)
  pool.advance(0.01)
  assert.equal(geo.instanceCount, 20)
  assert.ok(geo.attributes.motion.array.every(Number.isFinite))
  assert.ok((geo.instanceCount * geo.index.count) / 3 <= 800)
  pool.advance(0, true)
  assert.equal(geo.instanceCount, 0)
})

test('ally clearance shares one mask across the outfit without fading another slot', async () => {
  const { clearance } = await import('../src/clearance.mjs')
  const source = await sourceRig()
  const a = poseOperator(new Group(), source, 0, true)
  const b = poseOperator(new Group(), source, 1, true)
  assert.equal(clearance(false, 0.1, 1), 0)
  assert.equal(clearance(true, 0.4, 0), 1)
  assert.equal(clearance(true, 2.5, 1), 0)
  assert.ok(clearance(true, 1.2, 1) > clearance(true, 1.2, 0))
  a.fade.value = 1
  assert.equal(b.fade.value, 0)
  const keys = new Set()
  for (const actor of [a, b])
    for (const part of [actor.skin, actor.gear, actor.weapon, actor.rig.getObjectByName('Class head')]) {
      const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <clipping_planes_fragment>' }
      part.material.onBeforeCompile(shader)
      keys.add(part.material.customProgramCacheKey())
      assert.equal(shader.uniforms.allyFade, actor.fade)
      assert.match(shader.fragmentShader, /discard/)
    }
  assert.equal(keys.size, 4)
})

test('impacts settle in the shot direction, linger, fade and clear on the next life', async () => {
  const root = new Group()
  root.position.x = 4
  const actor = poseOperator(root, await sourceRig(), 0, false)
  const game = { mode: 0 }
  const p = { gun: 0, shots: 0, perk: 1, pitch: 0, hp: 100, reloading: 0 }
  const point = new Vector3()
  const step = (dt, reset = false) => actor.update(game, p, dt, 0, 0, reset)
  for (const direction of [-1, 1]) {
    p.hp = 100
    step(0.016, true)
    assert.equal(actor.fadeOut, 0)
    assert.equal(actor.fallen, false)
    actor.react(0, direction, true)
    p.hp = 0
    for (let j = 0; j < 40; j++) step(1 / 60)
    root.updateMatrixWorld()
    assert.equal(actor.fallen, true)
    assert.equal(actor.fadeOut, 0)
    actor.contact.head.getWorldPosition(point)
    assert.ok(point.y > 0.12 && point.y < 0.34 && point.z * direction > 0.38, point.toArray().join())
    for (const { boot, knee } of actor.contact.legs) {
      boot.getWorldPosition(point)
      assert.ok(point.y > 0.08 && point.z * direction < -0.4, point.toArray().join())
      assert.ok(knee.getWorldPosition(point).y > 0.035, point.y)
    }
    step(0.48)
    assert.ok(actor.fadeOut > 0 && actor.fadeOut < 1)
    step(0.3)
    assert.equal(actor.fadeOut, 1)
  }
})

test('the local pose fills the last mobile shadow and reflection tile alongside seven opponents', async () => {
  const source = await sourceRig()
  const scene = new Group(),
    pool = contacts(scene, true),
    street = streetPlayers(new Group())
  const sun = { position: new Vector3(0, 100, 0), intensity: 4 }
  const camera = { position: new Vector3(0, 1.56, 0), fov: 73 }
  const game = { map: 13, mode: 0 }
  const p = {
    id: 'local',
    x: 0,
    z: 0,
    yaw: 0,
    pitch: -1.23,
    gun: 0,
    hp: 100,
    shots: 0,
    perk: 0,
    reloading: 0,
    kit: 2,
  }
  const arena = { userData: { reflectPlayer: street.add } }
  const renderer = { getRenderTarget() {}, setRenderTarget() {}, render() {} }
  for (let i = 0; i < 7; i++) {
    const root = new Group()
    root.position.x = i + 1
    const remote = poseOperator(root, source, i, true)
    remote.update(game, p, 0.016, 0, 0, true)
    pool.add(remote, sun, 1, camera)
    street.add(remote, camera)
  }
  const local = firstPersonBody(scene, source, true)
  const tick = (phase) => {
    local.update(game, p, 0.016, false, phase, arena, pool, camera, sun)
    pool.finish(renderer)
    street.flush()
  }
  tick(0)
  const { skin, gear, weapon, contact } = local.actor
  assert.equal(skin.visible, true)
  assert.equal(gear.visible, true)
  assert.equal(weapon.visible, false)
  assert.equal(contact.head.getObjectByName('Class head').visible, false)
  assert.equal(pool.mesh.geometry.drawRange.count, 8 * 3 * 6)
  assert.equal(pool.shadows.mask.geometry.instanceCount, 8)
  assert.equal(street.mesh.geometry.instanceCount, 8)
  assert.equal(street.mesh.geometry.attributes.frame.getZ(7), Math.fround(-weapon.userData.muzzle - 0.062))
  assert.equal(contact.planted, 0)
  for (const mesh of [skin, gear]) {
    const { skinIndex } = mesh.geometry.attributes
    assert.ok(mesh.geometry.index.count > 900)
    for (const i of mesh.geometry.index.array)
      assert.match(mesh.skeleton.bones[skinIndex.getX(i)].name, /^(boot|shin|thigh|pelvis)/)
  }
  p.pitch = 0
  tick(Math.PI)
  assert.equal(contact.planted, 1)
  assert.equal(skin.visible, false)
  assert.equal(pool.shadows.mask.geometry.instanceCount, 1)
  p.duck = 0.5
  p.slide = 0.26
  tick(0.1)
  assert.ok(skin.visible && gear.visible)
  assert.ok(contact.legs[0].boot.getWorldPosition(new Vector3()).z < -0.55)
  p.hp = 0
  tick(0.1)
  assert.equal(local.root.visible, false)
  assert.equal(pool.shadows.shade.visible, false)
  assert.equal(street.mesh.visible, false)
  street.dispose()
})

test('desktop retains a full shadow caster while looking down through the clipped uniform', async () => {
  const local = firstPersonBody(new Group(), await sourceRig(), false)
  const casters = []
  local.root.traverse((node) => {
    if (node.castShadow && node.visible) casters.push(node)
  })
  assert.equal(casters.length, 2)
  const body = casters.find((mesh) => mesh.isSkinnedMesh)
  assert.equal(body.skeleton, local.actor.skin.skeleton)
  assert.equal(body.geometry, local.actor.contact.shadowSource)
  assert.ok(body.geometry.index.count > local.actor.skin.geometry.index.count)
  for (const mesh of casters) assert.equal(mesh.material.colorWrite, false)
})

test('a landing turns away from the cases on Canopy but stays straight under the trestle', () => {
  newGame(18)
  const root = new Group()
  root.position.z = -1.41
  const above = landingSpace(root, false, 0, 1)
  const below = landingSpace(root, true, 0, 1)
  assert.ok(Math.abs(above.yaw) > 0.5)
  assert.equal(below.yaw, 0)
  assert.equal(below.length, 1)
})

test('side hits and sprint momentum carry the pose in world space and release the rifle once', async () => {
  const rig = await sourceRig(),
    game = newGame(26),
    p = add(game, 'a', 'Runner')
  const root = new Group(),
    actor = poseOperator(root, rig, 0, true)
  const position = (node) => node.getWorldPosition(new Vector3())
  for (const hz of [30, 60, 120])
    for (const side of [-1, 1])
      for (const run of [false, true]) {
        const dt = 1 / hz
        root.position.set(0, 0, 9)
        root.rotation.y = side * 0.87
        Object.assign(p, { hp: 100, x: 0, z: 9, yaw: -root.rotation.y, pitch: 0 })
        actor.update(game, p, dt, 0, 0, true)
        assert.equal(actor.falling, false)
        assert.ok(position(actor.weapon).y > 1)
        if (run) for (let i = 0; i < hz / 2; i++) actor.update(game, p, dt, side * 6 * dt, 0, false)
        actor.react(run ? 0 : side, run ? 1 : 0, false)
        p.hp = 0
        let impacts = 0
        for (let i = 0; i < hz * 0.8; i++) {
          actor.update(game, p, dt, 0, 0, false)
          if (actor.landed) impacts++
        }
        assert.equal(impacts, 1)
        assert.equal(actor.fallen, true)
        assert.equal(actor.fadeOut, 0)
        const head = position(actor.contact.head),
          gun = position(actor.weapon)
        assert.ok(head.x * side > (run ? 0.35 : 0.58))
        assert.ok(head.y < 0.28)
        assert.ok(gun.y > 0.04 && gun.y < 0.1)
        for (const { hand } of actor.contact.legs) assert.ok(position(hand).distanceTo(gun) > 0.1)
      }
})

test('knees, boots, elbows and hands stay above the Canopy ramp without snapping', async () => {
  const game = newGame(18),
    p = add(game, 'a', 'Climber')
  const root = new Group(),
    actor = poseOperator(root, await sourceRig(), 0, false)
  const parts = actor.contact.legs.flatMap(({ boot, knee, elbow, hand }) => [boot, knee, elbow, hand])
  root.position.set(-13, ground(-13, -1), -1)
  assert.ok(root.position.y > 0)
  for (const duck of [0, 1])
    for (let i = 0; i < 8; i++) {
      root.rotation.y = (i * Math.PI) / 4
      Object.assign(p, { hp: 100, x: -13, z: -1, yaw: -root.rotation.y, pitch: 0, duck })
      actor.update(game, p, 1 / 60, 0, 0, true)
      actor.react(i % 2 ? 1 : -1, 0, true)
      p.hp = 0
      const last = new Map()
      for (let j = 0; j < 48; j++) {
        actor.update(game, p, 1 / 60, 0, 0, false)
        root.updateMatrixWorld()
        for (const node of parts) {
          const v = new Vector3().setFromMatrixPosition(node.matrixWorld)
          assert.ok(v.y - ground(v.x, v.z) > 0.05, node.name)
          if (last.has(node)) assert.ok(v.distanceTo(last.get(node)) < 0.2, node.name)
          last.set(node, v)
        }
      }
    }
})
