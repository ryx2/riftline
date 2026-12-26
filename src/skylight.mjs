import { ground } from './elevation.mjs'
import { forestAir } from './air.mjs'
import { fixtures, localLightShader } from './fixtures.mjs'
import * as T from 'three'
import { assetURL } from './materials.mjs'
import { width, depth, layers, columns, cell, atlasPixel } from './sky-grid.mjs'

// No color conversion on the GPU. Each byte records the fraction of the
// hemisphere still visible through the static scenery, including rooflines.
export function unpackSky(rgba, values = new Uint8Array(width * depth * layers)) {
  for (let y = 0; y < layers; y++)
    for (let z = 0; z < depth; z++) {
      let p = 4 * atlasPixel(0, z, y)
      const start = (y * depth + z) * width
      for (let x = 0; x < width; x++, p += 4) values[start + x] = rgba[p]
    }
  return values
}
async function readSky(index, volume) {
  const image = await new T.ImageLoader().loadAsync(assetURL('sky' + index + '.webp'))
  if (image.width !== width * columns || image.height !== (depth * layers) / columns)
    throw new Error('Wrong sky grid dimensions')
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d')
  context.drawImage(image, 0, 0)
  return unpackSky(context.getImageData(0, 0, image.width, image.height).data, volume.image.data)
}

// Shared prop materials may outlive a level. Keep their shader customizations
// but bind the volume only to this scene's copies, including late arrivals.
export function shadeArena(root, volume) {
  const lamps = root.userData.fixtures
  const samples = root.userData.airSamples
  const copies = new Map()
  function shade(source) {
    const m = source.clone()
    const key = source.customProgramCacheKey()
    m.customProgramCacheKey = () => key + (lamps ? '-sky-lamps' : '-sky') + (samples ? '-air' + samples : '')
    m.onBeforeCompile = (shader, renderer) => {
      source.onBeforeCompile(shader, renderer)
      if (samples) forestAir(shader, samples)
      shader.uniforms.skyLightGrid = { value: volume }
      if (lamps) shader.uniforms.fixtureField = { value: lamps }
      shader.fragmentShader =
        (lamps ? 'uniform highp sampler3D fixtureField;\n' : '') +
        'uniform highp sampler3D skyLightGrid;\n' +
        shader.fragmentShader.replace(
          '#include <aomap_fragment>',
          `
        #include <aomap_fragment>
        // Step just beyond the surface using its unperturbed normal so
        // scratches in a normal map cannot make a wall shadow itself.
        vec3 worldSite=cameraPosition-(vViewPosition*mat3(viewMatrix));
        vec3 outward=nonPerturbedNormal*mat3(viewMatrix);
        vec3 probe=(worldSite+outward*.225).xzy/vec3(${width * cell},${depth * cell},${layers * cell})+vec3(.5,.5,0.);
        float fade=1.-smoothstep(.86,.96,max(max(abs(probe.x-.5),abs(probe.y-.5))*2.,probe.z));
        float access=texture(skyLightGrid,probe).r;
        float exposure=mix(1.,access,fade);
        float enclosed=1.-exposure;
        vec3 fill=mix(vec3(1.06,1.08,1.105),vec3(.28,.24,.205),enclosed);
        reflectedLight.indirectDiffuse*=fill;
        // Keep dark fabrics and bark visible in deep shade on the direct path.
        reflectedLight.indirectDiffuse+=vec3(.0018,.0024,.0031)*enclosed;
        reflectedLight.indirectSpecular*=1.-enclosed*.89;
        ${lamps ? localLightShader : ''}
      `,
        )
    }
    return m
  }
  function apply() {
    root.traverse((node) => {
      const m = node.material
      if (!node.isMesh || m.transparent || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial)) return
      if (!copies.has(m)) {
        const lit = shade(m)
        copies.set(m, lit)
        copies.set(lit, lit)
      }
      node.material = copies.get(m)
    })
  }
  apply()
  return apply
}

export function skylight(root, index) {
  if (typeof Image === 'undefined') return
  const volume = new T.Data3DTexture(new Uint8Array(width * depth * layers).fill(255), width, depth, layers)
  volume.format = T.RedFormat
  volume.minFilter = volume.magFilter = T.LinearFilter
  volume.needsUpdate = true
  root.userData.skyLight = volume
  fixtures(root, index)
  const update = shadeArena(root, volume)
  const ready = Promise.resolve(root.userData.ready).then(() => {
    if (root.parent) update()
  })
  const sky = readSky(index, volume)
    .then(() => {
      if (!root.parent) return
      volume.userData.ready = true
      volume.needsUpdate = true
    })
    .catch(() => console.warn('Sky grid unavailable', index))
  root.userData.ready = Promise.all([ready, sky])
}

// The hands use a separate camera. Sample a horizontal slice at chest
// height with bilinear filtering to avoid stepping between cells.
export function directAt(volume, x, z) {
  if (!volume?.userData.ready || ground(x, z) > 0) return
  return skyAt(volume, x, z, layers - 1)
}
export function skyAt(volume, x, z, slice = 6) {
  if (!volume) return 1
  const u = x / cell + width * 0.5 - 0.5,
    v = z / cell + depth * 0.5 - 0.5
  if (u < 0 || u >= width - 1 || v < 0 || v >= depth - 1) return 1
  const i = Math.floor(u),
    j = Math.floor(v)
  const dx = u - i,
    dz = v - j
  const p = (slice * depth + j) * width + i
  const data = volume.image.data
  const a = data[p] * (1 - dx) + data[p + 1] * dx
  const b = data[p + width] * (1 - dx) + data[p + width + 1] * dx
  return (a * (1 - dz) + b * dz) / 255
}
