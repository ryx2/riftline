import { opticLight } from './optics.mjs'
import * as T from 'three'
import { weapon } from './weapon.mjs'
import { pack, texture } from './view.mjs'

// A small studio panorama gives the turning model broad moving reflections.
// Three prefilters this once. The panels never enter the gameplay scene.
function studio() {
  const w = 256,
    h = 128
  const data = new Uint16Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = (y + 0.5) / h - 0.5,
        u = (x + 0.5) / w
      const panel = (cx, cy, sx, sy) => {
        const d = Math.max(Math.abs(u - cx) / sx, Math.abs(v - cy) / sy)
        return 1 - T.MathUtils.smoothstep(d, 0.8, 1.04)
      }
      const key = panel(0.68, 0.19, 0.12, 0.096) * 4.8
      const rim = panel(0.26, 0.11, 0.16, 0.038) * 6.8 + panel(0.48, 0.03, 0.02, 0.195) * 4.1
      const fill = panel(0.86, 0.02, 0.042, 0.14) * 2 + panel(0.14, -0.21, 0.09, 0.056) * 0.9
      const base = 0.018 + Math.max(0, v) * 0.58
      const j = (y * w + x) * 4
      data[j] = T.DataUtils.toHalfFloat(base + key + rim * 0.42 + fill)
      data[j + 1] = T.DataUtils.toHalfFloat(base + key * 0.95 + rim * 0.72 + fill * 0.75)
      data[j + 2] = T.DataUtils.toHalfFloat(base + key * 0.9 + rim + fill * 0.47)
      data[j + 3] = T.DataUtils.toHalfFloat(1)
    }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Use one transparent canvas in the home button and the full inspection view.
export function turntable(canvas) {
  const scene = new T.Scene(),
    pivot = new T.Group(),
    camera = new T.PerspectiveCamera(27, 1, 0.02, 15)
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  const cache = new Map()
  const glass = opticLight()
  const hdr =
    renderer.extensions?.has('EXT_color_buffer_float') ||
    renderer.extensions?.has('EXT_color_buffer_half_float')
  if (hdr) scene.environment = studio()
  scene.add(pivot, new T.HemisphereLight(0xe9f5ff, 0x9bacc7, hdr ? 0.76 : 1.68))
  function lamp(x, y, z, color, power) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  lamp(1, 3, 2, 0xfff3e3, hdr ? 2.55 : 3.4)
  lamp(-1, 1, -2, 0x8ad8ff, hdr ? 3.5 : 6.4)
  lamp(-2, -0.4, 2, 0xffdbc4, 0.6)
  lamp(-3, 1, 0.5, 0xafdfff, 1.4)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  let prev,
    selected,
    rotation = 0,
    spin = true,
    anim = false,
    last = 0
  const compact = () => canvas.parentElement.id === 'mini'
  function frame(now) {
    if (!anim) return
    requestAnimationFrame(frame)
    if (document.hidden || !canvas.clientWidth || now - last < (compact() ? 60 : 30)) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!h) return
    const ratio = Math.min(devicePixelRatio, 1.75)
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
    }
    camera.aspect = w / h
    camera.position.set(0, 0.28, Math.max(2.28, 4.65 / camera.aspect))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    const dt = Math.min(0.09, (now - last) / 1000)
    last = now
    if (spin) rotation += dt * (compact() ? 0.42 : 0.56)
    pivot.rotation.y = Math.PI / 2 + (compact() ? 0.48 * Math.sin(rotation) : rotation)
    pivot.rotation.z = 0.14
    pivot.rotation.x = 0.06
    camera.updateMatrixWorld()
    glass.update(camera, scene.environment)
    renderer.render(scene, camera)
  }
  return {
    select(index) {
      if (index === selected) return
      if (prev) prev.visible = false
      if (!cache.has(index)) {
        const { g, ready } = weapon(pivot, index, pack, texture, true, undefined, glass)
        const fit = () => {
          // Fit in local space even while the turntable is rotating.
          g.scale.setScalar(1)
          g.position.set(0, 0, 0)
          g.removeFromParent()
          const box = new T.Box3().setFromObject(g, true)
          const center = box.getCenter(new T.Vector3()),
            size = box.getSize(new T.Vector3())
          const k = Math.min(1.85 / size.z, 0.92 / size.y)
          g.scale.setScalar(k)
          g.position.copy(center).multiplyScalar(-k)
          pivot.add(g)
          if (selected === index) canvas.dataset.model = g.userData.detailed ? String(index) : 'fallback'
        }
        fit()
        ready.then(fit)
        cache.set(index, g)
      }
      selected = index
      prev = cache.get(index)
      prev.visible = true
      canvas.dataset.model = prev.userData.detailed ? String(index) : 'loading'
      rotation = -0.39
    },
    play(run) {
      if (anim === run) return
      anim = run
      if (run) requestAnimationFrame(frame)
    },
    toggle() {
      spin = !spin
      return spin
    },
    reset() {
      rotation = -0.38
    },
  }
}
