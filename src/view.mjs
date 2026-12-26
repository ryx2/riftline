import { glazing } from './glazing.mjs'
import { windows } from './windows.mjs'
import { scopeSurround } from './surround.mjs'
import { windborne } from './windborne.mjs'
import { mayday } from './mayday.mjs'
import { firstPersonBody } from './first-person.mjs'
import { markProfile } from './patina.mjs'
import { below, ground } from './elevation.mjs'
import { screenSize } from './phone.mjs'
import { clearance } from './clearance.mjs'
import { trails, stopAtCover } from './trails.mjs'
import { firstPersonStride } from './stride.mjs'
import { handLight } from './hand-light.mjs'
import { fixtureAt } from './fixtures.mjs'
import { sunPosition } from './sky-grid.mjs'
import { skylight, skyAt, directAt } from './skylight.mjs'
import { eyeDistance, opticLight } from './optics.mjs'
import { impacts } from './impacts.mjs'
import { recoil, applyRecoil } from './recoil.mjs'
import { plume, muzzleFlash } from './plume.mjs'
import { woodlands } from './woodlands.mjs'
import { badlands } from './badlands.mjs'
import { beacon } from './beacon.mjs'
import { allies } from './relay.mjs'
import { contacts } from './contact.mjs'
import { apron, harbor } from './harbor.mjs'
import { metro } from './metro.mjs'
import { casings, poseWeapon, progress, shoulder, viewmodelFov } from './handling.mjs'
import { lighting, sunlight, scopeShade } from './light.mjs'
import { loadOperators, poseOperator } from './operator.mjs'
import { alpine } from './alpine.mjs'
import { weapon } from './weapon.mjs'
import { landscape, unload, panorama } from './materials.mjs'
import { redoubt } from './redoubt.mjs'
import { maps, MAYDAY, REDOUBT } from './maps.mjs'
import * as T from 'three'
import { bend, eye, skid, lowering } from './stance.mjs'
import { blocks, guns, dist, sight, clamp, angle } from './sim.mjs'
const ink = 0x111a28,
  ash = 0x526477,
  red = 0xe3491c
const cube = new T.BoxGeometry(),
  rod = new T.CylinderGeometry(0.5, 0.5, 1, 24),
  orb = new T.IcosahedronGeometry(0.56, 1)
const matte = new T.MeshLambertMaterial({ flatShading: true }),
  bright = new T.MeshBasicMaterial()
function group(root) {
  let g = new T.Group()
  root.add(g)
  return g
}
// Group repeated geometry into instanced draws to reduce work on mobile GPUs.
export function pack(root, shadow = true, material = matte) {
  let sets = new Map()
  function draw(x, y, z, w, h, d, c, geo = cube, rx = 0, ry = 0, rz = 0, lit = true, onPack) {
    let key = geo.id * 2 + Number(lit)
    if (!sets.has(key)) sets.set(key, { geo, lit, list: [] })
    let mat = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))
    mat.scale(new T.Vector3(w, h, d)).setPosition(x, y, z)
    sets.get(key).list.push([mat, new T.Color(c), onPack])
  }
  draw.end = () => {
    for (let { geo, lit, list } of sets.values()) {
      if (lit && material.userData.siteWear) markProfile(geo)
      const mesh = new T.InstancedMesh(geo, lit ? material : bright, list.length)
      list.forEach(([m, c, onPack], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
        onPack?.(mesh, i)
      })
      mesh.castShadow = shadow && lit
      mesh.receiveShadow = shadow && lit
      root.add(mesh)
    }
    sets.clear()
  }
  return draw
}
function light(scene, shadow) {
  scene.add(new T.HemisphereLight(0xc1dcff, 0x9daebe, 1.22))
  const sun = new T.DirectionalLight(0xffe1bf, 3.15)
  sun.position.set(28, 25, 14)
  scene.add(sun)
  if (shadow) {
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 0.1, far: 100 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.015
    sun.shadow.bias = -0.00025
  }
  return sun
}
export function texture(w, h, paint) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'))
  let t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
export function world(scene, index, mobile) {
  const region = maps[index].region
  const surfaces = landscape(scene, region, mobile, index === REDOUBT)
  if (region === 0) return alpine(scene, index, blocks, surfaces, pack, mobile, undefined, texture)
  if (region === 3) return woodlands(scene, index, blocks, surfaces, pack, mobile, undefined, texture)
  if (region === 2) return metro(scene, index, blocks, surfaces, pack, texture, mobile)
  if (index === MAYDAY) return mayday(scene, blocks, surfaces, pack, mobile)
  if (index === REDOUBT) return redoubt(scene, blocks, surfaces, pack, texture, mobile)
  if (region === 1) return badlands(scene, index, blocks, surfaces, pack, mobile)
  const batches = Object.fromEntries(
    Object.entries(surfaces).map(([key, material]) => [key, pack(scene, true, material)]),
  )
  const b = batches.steel,
    far = pack(scene, false)
  batches.floor(0, -0.26, 0, 70, 0.5, 65, 0xffffff)
  let seed = 147 + index
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Bake soft contact shading into a single transparent layer above the ground.
  const shade = texture(1024, 800, (ctx) => {
    ctx.translate(512, 400)
    ctx.scale(22, 22)
    ctx.fillStyle = '#131718'
    apron(ctx, random)
    // Worn service markings and wheel tracks.
    ctx.save()
    ctx.strokeStyle = '#b89052'
    ctx.globalAlpha = 0.46
    ctx.lineWidth = 0.086
    for (let s of [-1, 1]) {
      ctx.strokeRect(-18, s * 9, 36, s * 4.3)
      for (let j = -16; j <= 16; j += 4) ctx.strokeRect(j, s * 9, 0.02, 3.2 * s)
    }
    ctx.fillStyle = '#312b21'
    for (let n = 0; n < 2; n++) {
      ctx.save()
      ctx.translate(n * 16 - 8, 0)
      ctx.rotate(n ? 0.72 : -0.37)
      for (let i = -120; i < 120; i++)
        for (let s of [-1, 1]) {
          ctx.globalAlpha = 0.035 + random() * 0.135
          ctx.fillRect(s * 0.82, -i * 0.154, 0.23, 0.129)
        }
      ctx.restore()
    }
    ctx.restore()
    for (const o of blocks) {
      if (o.base || o.type === 'deck') continue
      for (let i = 1; i <= 8; i++) {
        ctx.globalAlpha = 0.1 - i * 0.008
        let pad = i * 0.083
        ctx.fillRect(o.l - pad, o.t - pad, o.w + 2 * pad, o.d + 2 * pad)
      }
    }
  })
  const contact = new T.Mesh(
    new T.PlaneGeometry(1024 / 22, 800 / 22),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.position.y = -0.004
  scene.add(contact)
  // Connect two buildings across a playable alley. Beams stay above head height.
  const bridge = (x, z, w, d, y) => {
    b(x, y, z, w, 0.21, d, 0x91968d)
    // Fluted deck, paired service pipes and saddle clamps under the catwalk.
    for (let i = -12; i <= 12; i++) b(x + i * 0.345, y - 0.117, z, 0.078, 0.046, d, 0x586062)
    for (const side of [-1, 1]) {
      const px = x + side * 2.42
      for (const t of [-1, 1]) {
        b(px + t * 0.127, y - 0.417, z, 0.165, d, 0.165, t > 0 ? 0xbd6636 : 0x899295, rod, Math.PI / 2)
        for (const end of [-1, 1])
          b(
            px + t * 0.127,
            y - 0.417,
            z + end * (d * 0.5 - 0.13),
            0.21,
            0.09,
            0.21,
            0x363d41,
            rod,
            Math.PI / 2,
          )
      }
      for (const j of [-2.45, 0.95]) {
        b(px, y - 0.52, z + j, 0.57, 0.042, 0.082, 0xc0b899)
        for (const t of [-1, 1]) b(px + t * 0.258, y - 0.32, z + j, 0.032, 0.4, 0.075, 0x939996)
      }
    }
    for (const side of [-1, 1]) {
      const px = x + side * (w / 2 - 0.1)
      b(px, y + 0.24, z, 0.16, 0.49, d, 0x6d5340)
      for (let j = -d / 2; j < d / 2; j += 0.72)
        b(px, y + 0.18, z + j, 0.18, 0.61, 0.069, 0xada09a, cube, 0.7)
    }
    for (let j = -d / 2 + 0.2; j < d / 2; j += 1.7) {
      b(x, y - 0.2, z + j, w, 0.19, 0.065, 0x68493a)
      b(x, y - 0.29, z + j, w, 0.045, 0.225, 0x818884)
      b(x, y - 0.34, z + j, 3.54, 0.085, 0.28, 0xc1c3b2)
      for (const side of [-1, 1]) {
        b(x + side * 1.733, y - 0.39, z + j, 0.078, 0.088, 0.265, 0x3c4544)
        b(x, y - 0.398, z + j + side * 0.067, 3.39, 0.041, 0.053, 0xfff6db, cube, 0, 0, 0, false)
      }
      for (const offset of [-1.15, 0, 1.15])
        scene.userData.lamps?.push([x + offset, y - 0.52, z + j, 0xfff2d6, 0.81, 5.7])
    }
  }
  for (const o of blocks) {
    if (o.type === 'catwalk') bridge(o.x, o.z, o.w, o.d, (o.h + o.base) * 0.5)
  }
  harbor(scene, index, blocks, batches, far, mobile)
  for (const batch of Object.values(batches)) batch.end()
  far.end()
}
// Lightweight fallback when an asset request fails.
function fallbackOperator(root) {
  let g = group(root),
    b = pack(g),
    legs = []
  const cloth = 0x585b50,
    armor = 0x333632
  b(0, 1.08, 0, 0.54, 0.81, 0.39, cloth, orb)
  b(0, 1.17, -0.075, 0.44, 0.49, 0.29, armor)
  b(0, 1.45, -0.02, 0.21, 0.23, 0.22, ink, rod)
  b(0, 1.633, -0.045, 0.307, 0.39, 0.322, ink, orb)
  b(0, 1.722, -0.008, 0.354, 0.266, 0.388, cloth, orb)
  b(0, 1.705, -0.026, 0.354, 0.058, 0.389, armor, rod)
  b(0, 1.65, -0.182, 0.28, 0.09, 0.088, 0xb24b24, orb)
  b(0, 1.54, -0.179, 0.177, 0.146, 0.113, armor, orb)
  b(0, 1.13, 0.19, 0.41, 0.56, 0.239, armor)
  b(0, 1.18, 0.309, 0.28, 0.082, 0.018, red)
  b(-0.181, 1.433, 0.23, 0.014, 0.45, 0.014, ink)
  b(0, 0.888, 0, 0.519, 0.097, 0.374, ink)
  for (let j = -1; j <= 1; j++) {
    b(j * 0.133, 1.087, -0.24, 0.115, 0.201, 0.09, cloth)
    b(j * 0.133, 1.127, -0.29, 0.111, 0.046, 0.018, armor)
  }
  for (let s of [-1, 1]) {
    b(s * 0.157, 1.628, 0, 0.075, 0.162, 0.126, armor, orb)
    b(s * 0.236, 1.32, -0.042, 0.217, 0.244, 0.241, cloth, orb)
    b(s * 0.286, 1.195, -0.107, 0.177, 0.39, 0.197, cloth, orb, 0.43)
    b(s * 0.286, 1.238, -0.1, 0.192, 0.07, 0.192, red, rod, 0.43)
    b(s * 0.222 + 0.04, 1.185, -0.329, 0.142, 0.175, 0.502, armor, orb, 0.49, -s * 0.53)
    b(s * 0.112 + 0.073, 1.28, -0.494, 0.133, 0.13, 0.186, ink, orb)
    const leg = group(g),
      l = pack(leg)
    leg.position.set(0.132 * s, 0.848, 0)
    l(0, -0.19, 0, 0.228, 0.527, 0.25, cloth, orb, 0.12)
    l(0.095 * s, -0.207, 0.01, 0.074, 0.189, 0.181, armor)
    l(0, -0.539, 0, 0.196, 0.443, 0.202, cloth, orb, -0.15)
    l(0, -0.401, -0.085, 0.165, 0.208, 0.127, armor, orb)
    l(0, -0.692, 0, 0.163, 0.21, 0.179, ink, rod)
    l(0, -0.769, -0.043, 0.179, 0.137, 0.294, ink, orb)
    l(0, -0.822, -0.043, 0.156, 0.046, 0.269, ink)
    l.end()
    legs.push(leg)
  }
  b(0.095, 1.31, -0.63, 0.16, 0.19, 0.85, ink)
  b(0.095, 1.3, -1.08, 0.068, 0.07, 0.44, ash)
  b(0.095, 1.45, -0.64, 0.1, 0.13, 0.14, ink)
  b(0.095, 1.12, -0.55, 0.12, 0.26, 0.14, ink)
  b.end()
  return { g, legs }
}

function markerMap(friendly) {
  return texture(64, 64, (c) => {
    c.beginPath()
    c.moveTo(32, 56)
    if (friendly) {
      c.lineTo(5, 15)
      c.lineTo(32, 26)
      c.lineTo(59, 15)
    } else {
      c.lineTo(8, 32)
      c.lineTo(32, 8)
      c.lineTo(56, 32)
    }
    c.closePath()
    c.lineJoin = 'round'
    c.lineWidth = 8
    c.strokeStyle = '#07121d'
    c.stroke()
    c.fillStyle = 'white'
    c.fill()
  })
}

function opponents(scene, mobile, puffMap) {
  const shadowMat = new T.MeshBasicMaterial({
    color: 0x1b100b,
    map: puffMap,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  })
  const shadowGeo = new T.PlaneGeometry(1.43, 0.97).rotateX(-Math.PI / 2)
  const marker = new T.PlaneGeometry()
  const arrow = markerMap(true),
    diamond = markerMap(false)
  const slots = Array.from({ length: 7 }, () => {
    const g = group(scene)
    g.visible = false
    const tag = new T.Mesh(
      marker,
      new T.MeshBasicMaterial({ map: diamond, alphaTest: 0.43, toneMapped: false }),
    )
    tag.userData = { arrow, diamond }
    tag.position.y = 2.075
    const contact = new T.Mesh(shadowGeo, shadowMat)
    contact.position.y = 0.013
    const glow = muzzleFlash()
    glow.visible = false
    g.add(tag, contact)
    return { g, tag, glow, contact }
  })
  const fallback = () => {
    for (const slot of slots) {
      slot.simple = fallbackOperator(slot.g)
      if (mobile)
        slot.simple.g.traverse((node) => {
          node.castShadow = false
        })
      slot.g.add(slot.glow)
      slot.glow.position.set(0.095, 1.3, -1.33)
    }
  }
  const loading = loadOperators()
  if (!loading) fallback()
  else
    slots.ready = loading.then(
      (source) => {
        slots.body = firstPersonBody(scene, source, mobile)
        slots.forEach((slot, i) => {
          slot.contact.visible = false
          slot.actor = poseOperator(slot.g, source, i, mobile)
          slot.actor.weapon.add(slot.glow)
        })
      },
      (error) => {
        console.warn('Using backup character geometry', error)
        fallback()
      },
    )
  return slots
}
// On high-density phones with frame time to spare, add samples gradually.
// Keep the initial ceiling for startup and revert under sustained pressure.
export function resolution(width, height, dpr, mobile) {
  const budget = mobile ? 1100000 : 2400000
  const base = Math.min(dpr, mobile ? 1.45 : 1.65, Math.sqrt(budget / (width * height)))
  const limit = mobile ? Math.min(1.24, dpr / base) : 1
  return { base, limit }
}

export function adjustQuality(current, fps, limit) {
  if (fps < 31) return Math.max(0.63, current - 0.12)
  if (current > 1 && fps < 46) return Math.max(1, current - 0.06)
  if (fps > 55) return Math.min(limit, current + 0.06)
  return current
}

export function createView(canvas, mobile, onStep) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, alpha: false })
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  // Phones refresh the static shadow atlas once per map and after the models arrive.
  renderer.shadowMap.autoUpdate = !mobile
  renderer.shadowMap.type = T.PCFSoftShadowMap
  let scene = new T.Scene(),
    hands = new T.Scene(),
    camera = new T.PerspectiveCamera(72, 1, 0.035, 160),
    cam2 = new T.PerspectiveCamera(60, 1, 0.02, 5)
  const setSky = panorama(scene)
  const strikes = impacts(scene, mobile)
  const updateZone = beacon(scene)
  const compose = lighting(renderer, mobile, camera)
  const shade = scopeShade(hands)
  const surround = scopeSurround(hands, mobile)
  const glass = opticLight()
  const sun = light(scene, true)
  if (mobile) sun.shadow.mapSize.set(1024, 1024)
  const key = light(hands, false)
  const handSky = hands.children.find((o) => o.isHemisphereLight)
  const lampColor = new T.Color(),
    baseSky = handSky.color.clone()
  let environment = 1.4
  const handSun = handLight(key, mobile)
  let arena,
    loading = false
  function prepare(index, gun) {
    if (!weapons[gun]) {
      const model = weapon(hands, gun, pack, texture, false, muzzleFlash(), glass)
      weapons[gun] = model
      handSun.bind(model.g)
      model.ready.then(() => handSun.bind(model.g))
    }
    setMap(index, weapons[gun].ready)
    return !loading
  }
  function setMap(index, weaponReady) {
    if (arena?.name === String(index)) return
    if (arena) {
      scene.remove(arena)
      unload(arena)
    }
    arena = group(scene)
    arena.name = String(index)
    // The same player IDs and life counters can appear in the next arena.
    // Do not interpolate their first poses from the previous spawn points.
    for (const { g } of models) g.userData.id = undefined
    crossfire.clear()
    strikes.bind(null)
    world(arena, index, mobile)
    arena.userData.panes = glazing(arena, windows(blocks), mobile)
    windborne(arena, sun, maps[index].region, mobile)
    skylight(arena, index)
    const loaded = arena
    // Rendering placeholder geometry before the probe arrives used to
    // compile an entire second set of shaders behind the loading screen.
    loading = typeof Image !== 'undefined'
    if (loading) {
      const reveal = () => {
        if (loaded !== arena) return
        loading = false
      }
      const timeout = setTimeout(reveal, 7000)
      Promise.allSettled([
        arena.userData.ready,
        arena.userData.texturesReady,
        models.ready,
        weaponReady,
      ]).then(() => {
        clearTimeout(timeout)
        reveal()
      })
    }
    if (mobile) {
      renderer.shadowMap.needsUpdate = true
      loaded.userData.ready?.then(() => {
        if (loaded === arena) renderer.shadowMap.needsUpdate = true
      })
    }
    const region = maps[index].region
    Promise.resolve(arena.userData.ready).then(() => {
      if (loaded === arena) strikes.bind(loaded, region)
    })
    sun.position.set(...sunPosition(index))
    sun.intensity = [3.6, 3.2, 1.15, 2.45, 3.5][region]
    sun.color.setHex([0xffebd2, 0xffd49c, 0xffbb8e, 0xffedbd, 0xffedd5][region])
    if (index === REDOUBT) {
      sun.intensity = 4.25
      sun.color.setHex(0xffe2b6)
    }
    scene.environment = hands.environment = null
    environment = 1.4
    scene.environmentIntensity = 0.43
    // Match the direction of the photographed sun to the shadow cast by the key.
    scene.backgroundRotation.y = index === REDOUBT ? -1.89 : 0.6
    scene.environmentRotation.y = scene.backgroundRotation.y
    scene.backgroundIntensity = index === REDOUBT ? 1.38 : 1
    if (region === 0) {
      sun.color.setHex([0xffeed6, 0xffcd93, 0xe8f3ff, 0xffdbb4, 0xffebd6, 0xc9e2ff][index])
      sun.intensity = [3.8, 4.25, 2.5, 4.25, 3.3, 1.54][index]
      scene.environmentIntensity = 0.72
      scene.backgroundIntensity = index === 5 ? 1.15 : 1.27
      if (index === 5 || index === 2) {
        // A translucent layer of wind-blown haze softens the distant sky
        // without lowering contrast across the combat lanes.
        const veil = new T.Mesh(
          new T.SphereGeometry(106, 24, 14),
          new T.MeshBasicMaterial({
            color: 0xd2e3f1,
            transparent: true,
            opacity: index === 5 ? 0.91 : 0.38,
            fog: false,
            side: T.BackSide,
            depthWrite: false,
          }),
        )
        veil.renderOrder = -10
        arena.add(veil)
      }
      arena.fog = new T.FogExp2(
        index === 1 ? 0xe8d6cb : 0xd2e3f1,
        [0.016, 0.021, 0.032, 0.018, 0.026, 0.044][index],
      )
    }
    if (region === 1 && index !== REDOUBT) {
      sun.color.setHex(0xffe4c3)
      sun.intensity = 4.6
      scene.backgroundIntensity = 1.14
      scene.environmentIntensity = 0.59
    }
    if (region === 3) {
      sun.color.setHex([0xffebc4, 0xffc484, 0xffedd0, 0xffe7bc, 0xffd194][index - 16])
      sun.intensity = [4.35, 5, 3.55, 4.2, 4.8][index - 16]
      scene.environmentIntensity = 0.56
      scene.backgroundIntensity = 0.82
      arena.fog = new T.FogExp2(0x9ba49a, 0.025)
    }
    if (region === 4) {
      sun.intensity = 4.25
      scene.environmentIntensity = 0.74
      scene.backgroundIntensity = 1.25
    }
    if (region === 2) {
      sun.color.setHex(0x91c9ff)
      sun.intensity = 1.28
      scene.backgroundIntensity = 0.085
      scene.environmentIntensity = 0.21
      environment = 0.68
    }
    scene.fog = arena.fog
    setSky(arena.background, region === 2)
  }
  const bounce = new T.PointLight(0xff7f42, 0, 3)
  bounce.position.set(-0.51, 0.48, -0.94)
  hands.add(bounce)
  const muzzle = new T.PointLight(0xffac49, 0, 3)
  muzzle.position.set(0, 0.18, -1.36)
  hands.add(muzzle)
  const weapons = []
  // Ground contact for fallback models.
  const puffMap = texture(64, 64, (c) => {
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,.8)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = grad
    c.fillRect(0, 0, 64, 64)
  })
  const models = opponents(scene, mobile, puffMap)
  const feet = contacts(scene, mobile)
  const crossfire = trails(scene)
  // A single warm light handles the strongest nearby muzzle flash. Keep
  // the count fixed so a burst never recompiles the arena shaders.
  const spill = new T.PointLight(0xff9348, 0, 3.45)
  scene.add(spill)
  const tip = new T.Vector3(),
    landing = new T.Vector3()
  let lightRank = 0
  function pulse(power) {
    const rank = power / (1 + tip.distanceToSquared(camera.position))
    if (rank <= lightRank) return
    lightRank = rank
    spill.position.copy(tip)
    spill.intensity = power
  }
  let quality = 1,
    frames = 0,
    seconds = 0
  let qualityLimit = 1
  let viewport
  function resize() {
    viewport = screenSize(mobile)
    const { width, height } = viewport
    const { base, limit } = resolution(width, height, devicePixelRatio, mobile)
    qualityLimit = limit
    quality = Math.min(quality, limit)
    renderer.setPixelRatio(quality * base)
    renderer.setSize(width, height, false)
    cam2.aspect = camera.aspect = width / height
    cam2.updateProjectionMatrix()
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const brass = casings(hands)
  const gas = plume(hands, mobile)
  const impulse = recoil()
  const gait = firstPersonStride()
  let pending
  let aimTime = 0,
    life,
    lastGun,
    motionSpeed = 0,
    sliding = false,
    sprint = 0,
    sway = 0,
    previousYaw = 0,
    downTime = 0,
    previousPitch = 0
  function fire(gun, n) {
    pending = { gun, n }
  }
  function shot(p, e, mine, listener = p) {
    if (e.hit) {
      const victim = models.find((slot) => slot.g.userData.id === e.hit)
      if (victim?.g.visible && strikes.fabric(p, e, victim.g.position))
        victim.actor?.react(e.x - p.x, e.z - p.z, e.head)
    }
    if (mine && !e.extra && !e.previewed) fire(e.gun, e.n)
    if (!e.hit) strikes.hit(p, e, mine)
    if (!mine) crossfire.queue(p, e)
    if (e.glass) return arena?.userData.panes?.hit(e.glass, listener)
  }
  let round,
    replaying = false
  function draw(g, me, i, dt, poses, remaining = g.time) {
    if (!prepare(g.map, me.gun)) return false
    if (!scene.environment && arena.userData.reflection.image)
      scene.environment = hands.environment = arena.userData.reflection
    const panes = arena.userData.panes
    if (replaying !== !!g.replay || round !== g.round) panes?.clear()
    panes?.advance(g.broken || 0, dt, scene)
    const spray = arena.userData.spray
    if (spray && (replaying !== !!g.replay || round !== g.round)) spray.advance(0, true)
    if (replaying !== !!g.replay) {
      replaying = !!g.replay
      life = pending = undefined
      for (const { g } of models) g.userData.id = undefined
      crossfire.clear()
      strikes.clear()
    }
    if (round !== g.round) {
      strikes.clear()
      if (round != null) crossfire.clear()
      round = g.round
    }
    updateZone(g.relay, me)
    arena.userData.stage?.update(-g.time, g.relay, me.team)
    arena.userData.lift?.(-g.time)
    arena.userData.express?.(remaining)
    arena.userData.consoleUpdate?.(g)
    arena.userData.cutter?.(-remaining, g.relay, me.team)
    arena.userData.airborne?.(-g.time)
    if (arena.userData.sceneryTime) arena.userData.sceneryTime.value = -g.time
    arena.userData.snow?.(g, !!models.body, dt)
    if (arena.userData.flags) for (const flag of arena.userData.flags) flag.value += dt
    if (arena.userData.dish)
      arena.userData.dish.rotation.y = 2.48 + Math.sin(performance.now() * 0.00028) * 0.61
    // Slow-motion animation time would inflate the frame rate estimate.
    if (!replaying && dt > 0) {
      frames++
      seconds += dt
      if (seconds > 2.5) {
        const fps = frames / seconds
        const adjusted = adjustQuality(quality, fps, qualityLimit)
        if (adjusted !== quality) {
          quality = adjusted
          resize()
        }
        frames = seconds = 0
      }
    }
    const accel = 1 - Math.exp(-dt * 17)
    // Only drop from a live camera. Returning from replay goes straight
    // to the resting view, even if the player skipped after a single frame.
    downTime = me.hp ? 0 : life !== me.life ? 1 : downTime + dt
    const descent = T.MathUtils.smoothstep(downTime, 0, 0.34)
    const dip = T.MathUtils.smoothstep(downTime, 0, 0.16)
    const reset = life !== me.life || lastGun !== me.gun || dip === 1
    if (reset) {
      impulse.clear()
      previousYaw = me.yaw
      previousPitch = me.pitch
      sway = sprint = 0
      brass.step(0, false)
      aimTime = 0
      life = me.life
      lastGun = me.gun
    }
    const stride = gait(me, i, dt, reset)
    if (reset) motionSpeed = 0
    else if (stride.speed || (!i.f && !i.a)) motionSpeed += (stride.speed - motionSpeed) * accel
    else motionSpeed *= Math.exp(-dt * 5)
    const drift = skid(me)
    const speed = motionSpeed * (1 - drift),
      phase = stride.phase
    const footsteps = onStep && !g.over && !g.warmup && me.hp
    if (footsteps && me.slide && !sliding) onStep(maps[g.map].region, me, me, 8, true, g.map)
    if (spray && me.hp && !reset && ((stride.plant && !me.slide) || (me.slide && !sliding))) {
      const width = phase < Math.PI ? -0.14 : 0.14
      const reach = me.slide ? 0.71 : 0.31
      const sn = Math.sin(me.yaw),
        cs = Math.cos(me.yaw)
      spray.emit(
        me.x + sn * reach + cs * width,
        me.z - cs * reach + sn * width,
        sn,
        -cs,
        me.slide ? 8 : stride.plant,
      )
    }
    sliding = !!me.slide
    if (footsteps && stride.plant && !sliding) onStep(maps[g.map].region, me, me, stride.plant, false, g.map)
    const gun = guns[me.gun]
    const fired = me.hp && pending?.gun === me.gun
    const serial = pending?.n
    if (fired) impulse.fire(gun, pending.n)
    pending = undefined
    const motion = impulse.step(gun, dt)
    const {
      time,
      blend: zoom,
      focus,
      arc,
      settle,
    } = shoulder(aimTime, guns[me.gun], i.ads && !me.reloading && me.hp, dt)
    aimTime = time
    sprint += ((i.run && !i.crouch && !i.ads && !i.fire && !me.reloading ? speed : 0) - sprint) * accel
    const turn = angle(me.yaw - previousYaw),
      tilt = me.pitch - previousPitch
    sway += (clamp(turn, -0.1, 0.1) - sway) * accel
    previousPitch = me.pitch
    previousYaw = me.yaw
    const baseFov = viewport.width < viewport.height ? 88 : 73
    const eyeFov = viewmodelFov(guns[me.gun], focus, camera.aspect)
    if (cam2.fov !== eyeFov) {
      cam2.fov = eyeFov
      cam2.updateProjectionMatrix()
    }
    camera.fov = baseFov + (guns[me.gun].zoom - 73) * focus + (4 * sprint + drift * 2.4) * (1 - zoom)
    camera.updateProjectionMatrix()
    camera.position.set(
      me.x,
      T.MathUtils.lerp(
        eye(me) + Math.sin(phase * 2) * speed * 0.02 * (1 - zoom),
        ground(me.x, me.z, me.under) + 0.54,
        descent,
      ),
      me.z,
    )
    camera.rotation.set(
      me.pitch * (1 - descent * 0.72) + 0.095 * Math.sin(Math.PI * descent),
      -me.yaw,
      motion.roll * 0.15 - drift * 0.052 * (1 - zoom) + descent * 0.16,
      'YXZ',
    )
    camera.updateMatrixWorld()
    lightRank = spill.intensity = 0
    let j = 0
    for (let p of g.players) {
      if (p === me) continue
      const { g: m, actor, simple, glow, tag } = models[j++]
      const jump = m.userData.id !== p.id || m.userData.life !== p.life
      const pose = poses?.get(p.id) ?? p
      const low = bend(pose),
        slide = skid(pose)
      const blend = jump || poses || replaying ? 1 : accel
      const dx = (pose.x - m.position.x) * blend
      const dz = (pose.z - m.position.z) * blend
      m.position.x += dx
      m.position.z += dz
      const under = below(pose.z, pose.under, pose.x)
      m.position.y = ground(m.position.x, m.position.z, under)
      let dragging = false
      if (pose.slide && p.hp && !jump) {
        if (!m.userData.sliding && footsteps)
          onStep(maps[g.map].region, m.position, me, 8, true, g.map, under)
        m.userData.drag = (m.userData.drag || 0) + Math.hypot(dx, dz)
        if (m.userData.drag > 0.29 && slide > 0.2) {
          if (spray) dragging = true
          else strikes.dust(m.position, pose.yaw, under)
          m.userData.drag = 0
        }
      } else m.userData.drag = 0
      m.userData.sliding = !!pose.slide
      m.rotation.y += angle(-pose.yaw - m.rotation.y) * blend
      m.visible = p.hp > 0 || (!!actor && m.visible && actor.fadeOut < 1 && !jump)
      const friendly = allies(me, p)
      const separation = dist(me, m.position)
      const fade = clearance(friendly && me.hp > 0 && !replaying, separation, focus)
      if (actor && m.visible) {
        actor.skin.material.userData.friendly.value = Number(friendly)
        actor.skin.material.userData.skyAccess.value = skyAt(
          arena.userData.skyLight,
          m.position.x,
          m.position.z,
          6 + Math.round(m.position.y * 5),
        )
        fixtureAt(
          arena.userData.fixtures,
          m.position.x,
          m.position.z,
          actor.skin.material.userData.lamps.value,
          m.position.y + 1.4 - lowering(pose),
        )
        arena.userData.stage?.spill(m.position, eye(pose), actor.skin.material.userData.lamps.value)
        const plant = actor.update(g, p, dt, dx, dz, jump, low, slide, undefined, under)
        actor.fade.value = Math.max(fade, actor.fadeOut)
        if (footsteps && plant && !pose.slide)
          onStep(maps[g.map].region, m.position, me, plant, false, g.map, under)
        // Skip small equipment on distant mobile silhouettes. Magnified
        // views and close-range fights always get the full mesh.
        actor.gear.visible = !mobile || focus > 0.25 || separation < (actor.gear.visible ? 15 : 13)
        const beam = mobile
          ? (directAt(arena.userData.skyLight, m.position.x, m.position.z) ??
            sunlight(m.position.x, m.position.z, sun, under))
          : 1
        feet.add(actor, sun, beam, camera, under)
        if (actor.landed) {
          // The contact pass has already updated the skeleton for this frame.
          landing.setFromMatrixPosition(actor.contact.pelvis.matrixWorld)
          const vx = landing.x - m.position.x,
            vz = landing.z - m.position.z
          if (spray) spray.emit(landing.x, landing.z, vx, vz, 8)
          else strikes.dust(landing, Math.atan2(-vx, vz), under)
          if (footsteps) onStep(maps[g.map].region, m.position, me, 8, false, g.map, under, true)
        }
        arena.userData.track?.(actor, p, plant, slide > 0.2, jump)
        // Test the displayed pose so a peer behind cover cannot be
        // located by a reflection leaking through the coarse mirror.
        if (arena.userData.reflectPlayer && sight(me, pose)) {
          arena.userData.reflectPlayer(actor, camera)
          if (separation < 12) {
            if (plant && !pose.slide) spray.land(actor, dx, dz, plant)
            if (dragging) spray.emit(m.position.x, m.position.z, dx, dz, 7)
          }
        }
        glow.position.set(0, 0.012, actor.weapon.userData.muzzle)
      } else if (simple) {
        simple.g.visible = fade < 0.5
        simple.g.position.y = -lowering(pose)
        for (const leg of simple.legs) leg.scale.y = 1 - low * 0.625
        const moving = Math.hypot(dx, dz) > 0.008
        simple.legs[0].rotation.x = moving ? Math.sin(performance.now() * 0.014) * 0.6 : 0
        simple.legs[1].rotation.x = -simple.legs[0].rotation.x
      }
      if (!jump && m.userData.shots !== p.shots) {
        m.userData.flash = 0.047
        glow.material.rotation = Math.random() * Math.PI
        glow.scale.setScalar(0.46 + Math.random() * 0.32)
      }
      glow.visible = fade < 0.5 && p.hp > 0 && !jump && m.userData.flash > 0
      if (glow.visible) {
        glow.material.opacity = m.userData.flash / 0.047
        glow.getWorldPosition(tip)
        stopAtCover(pose, tip)
        crossfire.launch(p, tip)
        pulse(5.6 * glow.material.opacity ** 2)
      }
      m.userData.flash = glow.visible ? m.userData.flash - dt : 0
      m.userData.shots = p.shots
      tag.position.y = 2.075 - lowering(pose)
      tag.visible = fade < 0.5 && !replaying && p.hp > 0 && sight(me, p)
      tag.material.color.setHex(friendly ? 0x52e3ff : p.shield ? (g.relay ? 0xffc044 : 0x50edff) : 0xff4516)
      // Remove the parent's yaw before billboarding so the marker stays legible.
      tag.quaternion.copy(m.quaternion).invert().multiply(camera.quaternion)
      tag.material.map = friendly ? tag.userData.arrow : tag.userData.diamond
      // Constrain screen size across both scope zoom and distance. Keep
      // depth testing so the marker never floats in front of cover.
      const pixel = (2 * separation) / (viewport.height * camera.projectionMatrix.elements[5])
      tag.scale.setScalar(clamp(0.145, pixel * 10, pixel * 18))
      m.userData.id = p.id
      m.userData.life = p.life
    }
    models.body?.update(g, me, dt, reset, stride.phase, arena, feet, camera, sun)
    feet.finish(renderer)
    while (j < models.length) models[j++].g.visible = false
    crossfire.step(camera, dt, canvas.height)
    weapons.forEach(({ g }, j) => (g.visible = j === me.gun))
    const { g: w, flash, pistol, optic } = weapons[me.gun],
      bob = speed * (1 - zoom)
    // Shoulder inertia while changing levels. Keep the aimed optic centered.
    const drop = me.duck ?? 0
    const settleLow = 4 * drop * (1 - drop) * (1 - zoom) * (i.crouch ? 1 : -1)
    w.position.set(
      (1 - zoom) * Math.min(0.203, 0.255 * camera.aspect) +
        Math.cos(phase) * bob * 0.011 +
        sway * 0.3 * (1 - zoom) -
        0.027 * arc,
      -0.272 +
        0.107 * zoom +
        0.016 * settleLow -
        drift * 0.038 * (1 - zoom) +
        0.023 * arc +
        0.004 * settle +
        Math.sin(phase * 2) * bob * 0.01 -
        0.085 * sprint * (1 - zoom) +
        0.003 * Math.sin(performance.now() * 0.002) * (1 - zoom),
      -0.408 + (0.408 - eyeDistance) * zoom - 0.04 * arc,
    )
    if (pistol) {
      // Present a sidearm at arm's length, then line up its lower reflex sight.
      w.position.z -= 0.206 * (1 - zoom)
      w.position.y += 0.165 - (0.165 * optic.scale.y + optic.position.y)
    }
    w.rotation.set(
      0.081 * (1 - zoom) + 0.019 * arc - 0.008 * settle,
      0.107 * (1 - zoom) + 0.38 * sprint * (1 - zoom) - 0.023 * arc,
      (-0.045 - drift * 0.265) * (1 - zoom) -
        0.065 * settleLow +
        0.25 * sprint * (1 - zoom) -
        0.151 * arc +
        0.021 * settle,
    )
    applyRecoil(weapons[me.gun], motion, zoom)
    w.position.y -= dip * 0.52
    w.rotation.z += dip * 0.42
    poseWeapon(weapons[me.gun], progress(g, me), motion.trigger, me.ammo, motion)
    muzzle.intensity = motion.light * motion.flash * 2.35
    flash.visible = motion.light > 0.04
    if (flash.visible) {
      muzzle.position.copy(flash.position).applyQuaternion(w.quaternion).add(w.position)
      tip.copy(muzzle.position).multiplyScalar(0.78).applyMatrix4(camera.matrixWorld)
      stopAtCover(me, tip)
      pulse(11 * motion.flash * motion.light ** 2)
      if (fired) {
        flash.material.rotation = Math.random() * Math.PI
        gas.emit(muzzle.position, serial, motion.flash)
        brass.eject(w, gun.type)
      }
      flash.material.opacity = motion.light * (1 - 0.66 * zoom)
      flash.scale.setScalar(motion.flash * (1.9 - motion.light * 0.36))
      muzzle.position.y += 0.091
      muzzle.position.x -= 0.042
    }
    gas.step(dt, turn, tilt, zoom, reset && !fired)
    brass.step(dt, me.hp > 0)
    arena.userData.reflect?.(renderer, camera, dt)
    bounce.intensity = arena.userData.reflect ? 1.7 + 0.72 * Math.cos(me.x * 0.57 + me.z * 0.41) : 0
    const { scope, scopeRatio } = weapons[me.gun]
    const dim = scope && me.hp ? T.MathUtils.smoothstep(zoom, 0.79, 1) : 0
    const radius = cam2.projectionMatrix.elements[5] * scopeRatio
    arena.userData.air?.update(renderer, camera, sun)
    const post = compose && quality > 0.72
    const wide = quality >= 0.86 && renderer.setRenderTarget ? dim : 0
    surround.align(weapons[me.gun], cam2, wide)
    shade(radius, post || wide ? 0 : dim)
    if (post) {
      compose(scene, sun, radius, wide ? 0 : dim)
    } else {
      surround.primary(renderer, scene, camera, viewport)
    }
    surround.update(renderer, scene, camera, arena, dt)
    strikes.advance(dt)
    // Keep light direction consistent between the two render passes.
    handSun.sync(sun, camera)
    const cover = skyAt(arena.userData.skyLight, me.x, me.z, 6 + Math.round(ground(me.x, me.z, me.under) * 5))
    glass.update(camera, arena.background, scene.backgroundRotation.y, scene.backgroundIntensity, cover)
    hands.environmentIntensity = environment * (0.43 + 0.57 * cover)
    handSky.intensity = 1.22 * (0.53 + 0.47 * cover)
    fixtureAt(arena.userData.fixtures, me.x, me.z, lampColor, eye(me) - 0.16)
    arena.userData.stage?.spill(me, eye(me), lampColor)
    handSky.color.copy(baseSky).add(lampColor.multiplyScalar(2.7 / handSky.intensity))
    // Three negates the environment angles before sampling the cube.
    hands.environmentRotation.set(
      -camera.rotation.x,
      scene.environmentRotation.y + me.yaw,
      -camera.rotation.z,
      'YXZ',
    )

    if (dip < 1) {
      renderer.clearDepth()
      renderer.render(hands, cam2)
    }
    return true
  }
  return {
    prepare,
    draw,
    shot,
    fire,
    clearImpacts() {
      strikes.clear()
      arena?.userData.panes?.clear()
    },
    viewport: () => viewport,
    halfAngle: () => Math.atan(camera.aspect * Math.tan((camera.fov * Math.PI) / 360)),
  }
}
