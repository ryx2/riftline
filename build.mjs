import { cpSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
const require = createRequire(import.meta.url)
const esbuild = require('esbuild')
const standalone = process.argv.includes('--standalone')
const assets = standalone
  ? Object.fromEntries(
      readdirSync('src/assets').map((file) => [
        file,
        (file.endsWith('.wav')
          ? 'data:audio/wav;base64,'
          : file.endsWith('.mp3')
            ? 'data:audio/mpeg;base64,'
            : file.endsWith('.glb')
              ? 'data:model/gltf-binary;base64,'
              : 'data:image/webp;base64,') + readFileSync('src/assets/' + file).toString('base64'),
      ]),
    )
  : {}
const bundle = esbuild.buildSync({
  entryPoints: ['src/main.mjs'],
  bundle: true,
  define: { INLINE_ART: JSON.stringify(assets) },
  format: 'iife',
  target: 'es2020',
  minify: true,
  write: false,
  nodePaths: process.env.NODE_PATH?.split(':') || [],
}).outputFiles[0].text
const cover = 'data:image/webp;base64,' + readFileSync('src/cover.webp').toString('base64')
const license = readFileSync(resolve(dirname(require.resolve('three')), '../LICENSE'), 'utf8')
// Include the networking client's notices in the standalone copy as well.
const networking = [
  'peerjs',
  'peerjs-js-binarypack',
  'eventemitter3',
  '@msgpack/msgpack',
  'webrtc-adapter',
  'sdp',
]
  .map((name) => {
    const file = name === 'webrtc-adapter' ? 'LICENSE.md' : 'LICENSE'
    return name + '\n' + readFileSync(resolve('node_modules', name, file), 'utf8')
  })
  .join('\n')
let html = readFileSync('src/index.html', 'utf8')
  .replace('/*HUD*/', readFileSync('src/hud.css', 'utf8'))
  .replace('/*MENU*/', readFileSync('src/menu.css', 'utf8'))
  .replaceAll('url(COVER)', 'var(--art)')
  .replace(':root{', ':root{--art:url(' + cover + ');')
html = html.replace(
  '/*GAME*/',
  () =>
    '/*! QR Code Generator for JavaScript, Copyright (c) 2009 Kazuhiko Arase\nmeshoptimizer decoder, Copyright (C) 2016-2022, by Arseny Kapoulkine\nThree.js\n' +
    license +
    networking +
    '*/\n' +
    bundle.replace(/<\/script/gi, '<\\/script'),
)
mkdirSync('dist', { recursive: true })
if (!standalone) cpSync('src/assets', 'dist/assets', { recursive: true })
writeFileSync(standalone ? 'Riftline.html' : 'dist/index.html', html)
console.log('Built', html.length, 'characters')
