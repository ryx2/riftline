// Run from repo root with Chrome installed. Optional arguments select
// specific map numbers. Use --probes to build regional reflection maps.
import { chromium } from 'playwright-core'
import { buildSync } from 'esbuild'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { panoramas } from '../src/materials.mjs'
import { maps } from '../src/maps.mjs'
import { hasLights } from '../src/fixtures.mjs'
const probes = process.argv.includes('--probes')
const fixtures = process.argv.includes('--fixtures')
const code = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
 import * as T from 'three'
 import {bakeProbe} from './tools/bake-probe.mjs'
 import {world} from './src/view.mjs'
 import {sunPosition} from './src/sky-grid.mjs'
 import {newGame} from './src/sim.mjs'
 import {occupancy,bake,encode} from './tools/sky-field.mjs'
 import {illuminate,encodeLights} from './tools/bake-fixtures.mjs'
 window.generate=async index=>{
   if(${probes})return bakeProbe(index)
   newGame(index)
   const root=new T.Group()
   root.userData.lamps=[]
   new T.Scene().add(root)
   world(root,index,false)
   await root.userData.ready
   const field=occupancy(root,sunPosition(index))
   if(${fixtures})return encodeLights(illuminate(field.grid,root.userData.lamps))
   return encode(bake(field))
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
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = async () => {}
  })
  const warnings = []
  page.on('pageerror', (err) => warnings.push(err.message))
  page.on('console', (msg) => {
    // A readback is required to ship the filtered pixels with the build.
    if (probes && msg.type() === 'warning' && msg.text().includes('GPU stall due to ReadPixels')) return
    if (['error', 'warning'].includes(msg.type())) warnings.push(msg.text())
  })
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({ contentType: 'text/html', body: '<script src="/bake.js"></script>' })
    if (path === '/bake.js') return route.fulfill({ contentType: 'text/javascript', body: code })
    if (/^\/assets\/[\w.-]+\.(glb|webp)$/.test(path)) return route.fulfill({ path: resolve('src' + path) })
    return route.abort()
  })
  await page.goto('https://bake.test/')
  const requested = process.argv
    .slice(2)
    .filter((a) => a !== '--fixtures' && a !== '--probes')
    .map(Number)
  const items = probes ? panoramas : maps
  for (const i of requested.length ? requested : items.keys()) {
    if (fixtures && !hasLights(i)) continue
    const start = Date.now()
    const output = await page.evaluate((i) => window.generate(i), i)
    if (warnings.length) throw new Error(warnings.join('\n'))
    const data = Buffer.from(output, 'base64')
    if (data.toString('ascii', 8, 12) !== 'WEBP') throw new Error('WebP encoding unavailable')
    const name = probes ? panoramas[i] + '_probe' : (fixtures ? 'lights' : 'sky') + i
    writeFileSync('src/assets/' + name + '.webp', data)
    console.log(i, name, data.length, Date.now() - start + 'ms')
  }
} finally {
  await browser.close()
}
