import * as T from 'three'
import { assetURL, panoramas, wrapRange } from '../src/materials.mjs'

// Pre-filter one 128px-per-face reflection probe per panorama, in the
// same CubeUV layout that MeshStandardMaterial already samples at runtime.
let renderer, generator
export async function bakeProbe(region) {
  renderer ??= new T.WebGLRenderer()
  generator ??= new T.PMREMGenerator(renderer)
  const sky = await new T.ImageLoader().loadAsync(assetURL(panoramas[region] + '_sky.webp'))
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.drawImage(region === 0 ? wrapRange(sky) : sky, 0, 0, 512, 256)
  const source = new T.CanvasTexture(canvas)
  source.colorSpace = T.SRGBColorSpace
  const target = generator.fromEquirectangular(source)
  const { width, height } = target
  const half = new Uint16Array(width * height * 4)
  await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height, half)
  source.dispose()
  target.dispose()
  canvas.width = width
  canvas.height = height
  const image = ctx.createImageData(width, height)
  // WebGL reads bottom-up. Input panoramas are SDR so sRGB preserves the
  // dimmest reflection bands without a runtime HDR decoder.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dst = 4 * ((height - 1 - y) * width + x)
      const src = 4 * (y * width + x)
      for (let c = 0; c < 3; c++) {
        const linear = T.DataUtils.fromHalfFloat(half[src + c])
        image.data[dst + c] =
          255 * (linear <= 0.0031308 ? linear * 12.92 : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055)
      }
      image.data[dst + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas.toDataURL('image/webp', 0.96).split(',')[1]
}
