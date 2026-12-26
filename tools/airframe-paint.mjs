// Bake once offline. Four regions cover the long cargo flank, short sections,
// plain aircraft skin and tail. Keep the generated sheet with the game.
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
try {
  const page = await browser.newPage()
  const src = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    const n = (canvas.width = canvas.height = 1024),
      g = canvas.getContext('2d')
    let seed = 4192
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const white = '#eeeae0',
      navy = '#192e3c',
      oxide = '#d5491a',
      amber = '#ef9023'
    const rect = (c, ...p) => {
      g.fillStyle = c
      g.fillRect(...p)
    }
    function type(c, str, px, x, y, w) {
      g.fillStyle = c
      g.font = 'italic 900 ' + px + 'px Arial,sans-serif'
      g.fillText(str, x, y, w)
    }
    const fin = (x, y, k) => {
      g.save()
      g.translate(x, y)
      g.transform(k, 0, -0.44 * k, k, 0, 0)
      for (let i = 0; i < 3; i++) rect([oxide, amber, navy][i], i * 34, 0, 27, 72)
      g.restore()
    }
    rect('#dfded7', 0, 0, n, n)
    rect('#f7f4ee', 0, 512, 512, 512)
    for (const y of [0, 256]) {
      rect(oxide, 0, y + 123, n, 12)
      rect(navy, 0, y + 139, n, 32)
      rect(amber, 0, y + 175, n, 4)
      rect('#9e9e97', 0, y + 213, n, 43)
      for (let i = 0; i < 12; i++) {
        const x = 33 + 85 * i
        rect('#8e8d88', x, y + 193, 27, 12)
        rect('#e6d8c3', x + 1, y + 194, 25, 10)
        rect('#973a23', x + 2, y + 195, 23, 4)
        for (let k = 0; k < 5; k++) rect(navy, x + 2 + 5 * k, y + 201, 3, 1)
      }
    }
    fin(187, 31, 1)
    type(navy, 'AIRLIFT', 89, 284, 102, 392)
    type(oxide, '07', 93, 710, 102, 122)
    type(white, 'F R E I G H T    /    S E R V I C E', 19, 300, 162, 300)
    for (let x of [25, 893]) {
      rect('#605f5d', x, 24, 103, 74)
      rect('#878986', x + 3, 27, 97, 68)
      for (let j = 0; j < 7; j++) rect(navy, x + 8, 32 + j * 9, 86, 5)
    }
    for (let i = 0; i < 6; i++) {
      const x = 76 + 155 * i
      for (const [r, col] of [
        [0, '#766f68'],
        [4, '#d2cabc'],
        [9, '#303b3f'],
      ]) {
        g.beginPath()
        g.roundRect(x + r, 278 + r, 63 - r * 2, 77 - r * 2, 20 - r)
        g.fillStyle = col
        g.fill()
      }
      rect('#505a5b', x + 11, 296, 41, 21)
    }
    type(white, 'AL - 907', 25, 680, 419, 141)
    rect(navy, 512, 512, 512, 512)
    rect(oxide, 512, 516, 512, 77)
    rect(amber, 512, 598, 512, 12)
    type(white, '07', 243, 623, 837, 258)
    type(white, 'A I R L I F T', 39, 664, 892, 210)
    rect(oxide, 512, 958, 512, 18)
    // Riveted seams, oxidised streaks, stripped enamel and sand abrasion.
    for (let i = 0; i <= n; i += 128) {
      for (const y of [false, true]) {
        g.save()
        if (y) g.transform(0, 1, 1, 0, 0, 0)
        rect('#15131264', i - 1, 0, 2, n)
        rect('#fffbe270', i + 1, 0, 1, n)
        for (let j = 5; j < n; j += 10)
          for (const side of [-1, 1]) {
            rect('#281d1390', i + side * 4, j, 2, 2)
            rect('#f9ebcb9e', i + side * 4, j + 2, 2, 1)
          }
        g.restore()
      }
    }
    for (let i = 0; i < 340; i++) {
      const x = rand() * n,
        y = Math.floor(rand() * 9) * 128 - 3,
        len = rand() * 122
      for (let j = 0; j < 13; j++) rect('#4021110b', x + rand() * 12, y, rand() * 4, len * rand())
    }
    const a = g.getImageData(0, 0, n, n)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let t = 4 * (x + n * y)
        let dirt = 1 - 0.1 * rand() - 0.24 * Math.exp(-Math.min((x + 2) % 128, (y + 2) % 128) / 7)
        dirt -= 0.14 * Math.max(0, Math.sin(x * 0.022 + y * 0.031) * Math.cos(y * 0.009 - x * 0.035))
        if (rand() < 0.012) dirt *= 0.39
        for (let c = 0; c < 3; c++) a.data[t + c] = a.data[t + c] * dirt + rand() * 12
      }
    g.putImageData(a, 0, 0)
    return canvas.toDataURL('image/webp', 0.87).split(',')[1]
  })
  writeFileSync('src/assets/airlift.webp', Buffer.from(src, 'base64'))
} finally {
  await browser.close()
}
