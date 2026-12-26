// Validate actual packed shadow reads with a synthetic occluder at 12 m.
// A second capture moves the camera past it, then back to a narrow aspect.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { buildSync } from 'esbuild'
const bundle = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from 'three'
import {lightField} from './src/air.mjs'
window.check=mobile=>{
 const renderer=new T.WebGLRenderer()
 const camera=new T.PerspectiveCamera(65,2,.035,160)
 const lamp=new T.DirectionalLight()
 const tex=new T.DataTexture(new Uint8Array([128,0,0,0]),1,1)
 tex.needsUpdate=true
 lamp.shadow.map={texture:tex}
 lamp.shadow.matrix.makeScale(.001,.001,-1/24).setPosition(.5,.5,0)
 const air=lightField(mobile,true)
 const shader={fragmentShader:'#include <opaque_fragment>',uniforms:{}}
 air.shade(shader)
 const field=shader.uniforms.sunlitAir
 const captures=[]
 air.update(renderer,camera,lamp)
 if(field.value!==null)throw Error('borrowed a stale shadow')
 for(const [width,height,z] of [[800,400,0],[800,400,-12],[400,800,0]]){
   camera.aspect=width/height
   camera.updateProjectionMatrix()
   camera.position.z=z
   camera.updateMatrixWorld()
   renderer.setSize(width,height,false)
   air.update(renderer,camera,lamp)
   if(renderer.getRenderTarget()!==null)throw Error('leaked render target')
   const target=field.value.renderTarget
   const sample=y=>{
     const bytes=new Uint8Array(4)
     renderer.readRenderTargetPixels(target,Math.floor(target.width/2),y,1,1,bytes)
     return Array.from(bytes)
   }
   captures.push({near:sample(target.height/4),far:sample(3*target.height/4),bytes:target.width*target.height*4})
 }
 air.dispose()
 tex.dispose()
 renderer.dispose()
 return captures
}`,
  },
  bundle: true,
  write: false,
}).outputFiles[0].text
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addScriptTag({ content: bundle })
  for (const touch of [false, true]) {
    const captures = await page.evaluate((touch) => window.check(touch), touch)
    assert.deepEqual(errors, [])
    for (const [i, shot] of captures.entries()) {
      assert.ok(shot.bytes <= (touch ? 75000 : 201000))
      assert.deepEqual(shot.near, i === 1 ? [0, 0, 0, 0] : [255, 255, 255, 255])
      assert.deepEqual(shot.far, i === 1 ? [0, 0, 0, 0] : [255, 0, 0, 0])
    }
  }
  console.log(
    'Sunlit distances agree with the shadow depth before and after moving and rotating the viewport',
  )
} finally {
  await browser.close()
}
