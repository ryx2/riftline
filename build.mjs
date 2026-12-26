import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
const require = createRequire(import.meta.url)
const esbuild = require('esbuild')
const bundle = esbuild.buildSync({
  entryPoints: ['src/main.mjs'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
  nodePaths: process.env.NODE_PATH?.split(':') || [],
}).outputFiles[0].text
const cover = 'data:image/webp;base64,' + readFileSync('src/cover.webp').toString('base64')
const license = readFileSync(resolve(dirname(require.resolve('three')), '../LICENSE'), 'utf8')
let html = readFileSync('src/index.html', 'utf8')
  .replaceAll('url(COVER)', 'var(--art)')
  .replace(':root{', ':root{--art:url(' + cover + ');')
html = html.replace(
  '/*GAME*/',
  () => '/*! Three.js\n' + license + '*/\n' + bundle.replace(/<\/script/gi, '<\\/script'),
)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', html)
console.log('Built', html.length, 'characters')
