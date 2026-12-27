import * as T from 'three'
import { assetURL } from './materials.mjs'
import { width, depth, cell } from './sky-grid.mjs'
import { maps, MAYDAY, REDOUBT } from './maps.mjs'

// A 4 by 4 atlas of 40cm slices. Its channels store square roots of
// linear irradiance so dim pools keep their color in an 8-bit texture.
export const w = width / 2,
  d = depth / 2,
  h = 16,
  spacing = cell * 2
export const hasLights = (index) =>
  [0, 1, 2, 4, 5].includes(index) ||
  maps[index].region === 2 ||
  [21, 22, 24].includes(index) ||
  [6, 7, 8, 10, 16, 17, 18].includes(index) ||
  index === MAYDAY ||
  index === REDOUBT
export const pixel = (x, z, y) => (Math.floor(y / 4) * d + z) * 4 * w + (y % 4) * w + x

export function fixtures(root, index) {
  if (!hasLights(index)) return
  const tex = new T.Data3DTexture(new Uint8Array(4 * w * d * h), w, d, h)
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  root.userData.fixtures = tex
  const ready = new T.ImageLoader()
    .loadAsync(assetURL('lights' + index + '.webp'))
    .then((image) => {
      if (!root.parent) return
      const c = document.createElement('canvas')
      if (image.width !== 4 * w || image.height !== 4 * d) throw Error('Wrong light field dimensions')
      c.width = image.width
      c.height = image.height
      const ctx = c.getContext('2d')
      ctx.drawImage(image, 0, 0)
      const bytes = ctx.getImageData(0, 0, c.width, c.height).data
      for (let y = 0; y < h; y++)
        for (let z = 0; z < d; z++) {
          const start = pixel(0, z, y) * 4
          tex.image.data.set(bytes.subarray(start, start + 4 * w), 4 * w * (y * d + z))
        }
      tex.needsUpdate = true
    })
    .catch(() => console.warn('Fixture lighting unavailable', index))
  root.userData.ready = Promise.all([root.userData.ready, ready])
  return tex
}

export const localLightShader = `
  vec3 fixtureUV=(worldSite+outward*.19).xzy/vec3(${w * spacing},${d * spacing},${h * spacing})+vec3(.5,.5,0.);
  float fixtureEdge=max(max(abs(fixtureUV.x-.5),abs(fixtureUV.y-.5))*2.,fixtureUV.z);
  vec3 power=texture(fixtureField,fixtureUV).rgb;
  vec3 lamps=power*power*(1.-smoothstep(.9,1.,fixtureEdge));
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*lamps*(.65+.35*outward.y);
`

// Hands and other players move in separate scenes or use skinned materials.
// Filter the light samples in all three dimensions just as the
// GPU does. Ramps raise the sampling point, crouching brings it back down.
export function fixtureAt(tex, x, z, color, height = 1.4) {
  color.setRGB(0, 0, 0)
  if (!tex) return color
  const u = x / spacing + w * 0.5 - 0.5,
    v = z / spacing + d * 0.5 - 0.5
  if (u < 0 || u >= w - 1 || v < 0 || v >= d - 1) return color
  const i = Math.floor(u),
    j = Math.floor(v)
  const dx = u - i,
    dz = v - j
  const data = tex.image.data
  const y = Math.max(0, Math.min(h - 1, height / spacing - 0.5))
  const slice = Math.min(h - 2, Math.floor(y))
  const dy = y - slice
  const layer = w * d * 4
  const start = 4 * ((slice * d + j) * w + i)
  for (let k = 0; k < 3; k++) {
    const n = start + k
    const a = data[n] * (1 - dx) + data[n + 4] * dx
    const b = data[n + 4 * w] * (1 - dx) + data[n + 4 * w + 4] * dx
    const c = data[n + layer] * (1 - dx) + data[n + layer + 4] * dx
    const e = data[n + layer + 4 * w] * (1 - dx) + data[n + layer + 4 * w + 4] * dx
    const flux = (((a * (1 - dz) + b * dz) * (1 - dy) + (c * (1 - dz) + e * dz) * dy) / 255) ** 2
    if (k === 0) color.r = flux
    if (k === 1) color.g = flux
    if (k === 2) color.b = flux
  }
  return color
}
