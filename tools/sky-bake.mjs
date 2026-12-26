// Run from repo root with Chrome installed. Optional arguments select
// specific map numbers. No graphics context, capture or pointer needed.
import { chromium } from 'playwright-core'
import { buildSync } from 'esbuild'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { maps } from '../src/maps.mjs'

const code = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
 import * as T from 'three'
 import {world} from './src/view.mjs'
 import {sunPosition} from './src/sky-grid.mjs'
 import {newGame} from './src/sim.mjs'
 import {occupancy,bake,encode} from './tools/sky-field.mjs'
 window.generate=async index=>{
   newGame(index)
   const root=new T.Group()
   new T.Scene().add(root)
   world(root,index,false)
   await root.userData.ready
   return encode(bake(occupancy(root,sunPosition(index))))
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
  for (const i of process.argv.length > 2 ? process.argv.slice(2).map(Number) : maps.keys()) {
    const start = Date.now()
    const output = await page.evaluate((i) => window.generate(i), i)
    if (warnings.length) throw new Error(warnings.join('\n'))
    const data = Buffer.from(output, 'base64')
    if (data.toString('ascii', 8, 12) !== 'WEBP') throw new Error('WebP encoding unavailable')
    writeFileSync('src/assets/sky' + i + '.webp', data)
    console.log(i, maps[i].name, data.length, Date.now() - start + 'ms')
  }
} finally {
  await browser.close()
}
