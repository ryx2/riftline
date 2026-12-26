// Four horizontal insets share the right edge of the neon sign atlas.
// This portion is built only when loading one of the new districts.
export function cityArt(c, index) {
  c.save()
  c.translate(1024, 0)
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const label = (text, y, size, color, width = 471) => {
    c.fillStyle = color
    c.font = '900 ' + size + 'px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 256, y, width)
  }
  let seed = index
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 4; i++) {
    c.save()
    c.beginPath()
    c.rect(0, 0, 512, 256)
    c.clip()
    rect(0, 0, 512, 256, '#0a1421')
    if (index === 14) {
      const magenta = i % 2
      const color = magenta ? '#fe288a' : '#2bd3ec'
      const ramp = c.createLinearGradient(0, 0, 0, 256)
      ramp.addColorStop(0, '#120b20')
      ramp.addColorStop(1, magenta ? '#681029' : '#0d3846')
      rect(0, 0, 512, 256, ramp)
      for (let j = 0; j < 45; j++) {
        c.beginPath()
        c.moveTo(0, 42 + j * 4)
        c.bezierCurveTo(100, 500 - j * 10, 390, -130 + j * 5, 512, 190 - j * 3)
        c.strokeStyle = color + '80'
        c.lineWidth = 2
        c.stroke()
      }
      rect(25, 57, 462, 140, '#080911bf')
      label('N I G H T   /   0 4', 84, 24, color)
      label(i > 1 ? '残 光' : 'AFTERGLOW', 136, 69, '#ffefef', 424)
      label(i > 1 ? 'A F T E R G L O W' : 'S T E R E O    C L U B', 181, 16, color)
    } else if (index === 15) {
      // Cabinet faces, patch bays and status lamps.
      for (let k = 0; k < 6; k++) {
        const y = 8 + k * 41
        rect(4, y, 502, 38, k === 2 ? '#465261' : '#253544')
        rect(24, y + 3, 454, 30, '#070f16')
        for (let j = 0; j < 18; j++) {
          const x = 31 + j * 24
          rect(x, y + 6, 20, 16, '#47535b')
          rect(x + 3, y + 9, 14, 11, '#07121a')
          if (rand() > 0.35) rect(x + 13, y + 24, 7, 4, rand() > 0.35 ? '#5be7d9' : '#ffbc5a')
        }
        for (const x of [11, 491]) rect(x, y + 13, 8, 8, '#8b9ba0')
      }
      for (let j = 0; j < 11; j++) {
        const u = 220 * (j % 2) + 41 + 24 * Math.floor(rand() * 7)
        c.beginPath()
        c.moveTo(u, 19)
        c.bezierCurveTo(u - 59, 44 + 200 * rand(), u + 36, 246, u + 24, 224)
        c.strokeStyle = ['#203e6a', '#185d76', '#bb7429', '#769694'][j % 4]
        c.lineWidth = 4
        c.stroke()
      }
    } else if (i === 0 || i === 1) {
      const rail = index === 11
      const ramp = c.createLinearGradient(0, 0, 100, 265)
      ramp.addColorStop(0, rail ? '#fff4cc' : '#264151')
      ramp.addColorStop(0.36, rail ? '#aa7544' : '#445264')
      ramp.addColorStop(1, '#0d1a29')
      rect(0, 0, 512, 256, ramp)
      rect(12, 15, 485, 9, rail ? '#fffde4' : '#adac9b')
      for (let j = 0; j < 4; j++) {
        const x = j * 132 - 6
        rect(x, 72, 118, 112, '#122330')
        rect(x + 7, 79, 105, 36, '#274551')
        rect(x + 24, 160, 72, 95, '#152534')
        rect(x + 24, 159, 72, 12, '#384753')
        rect(x + 112, 0, 7, 256, rail ? '#69645f' : '#988151')
      }
      if (rail || i === 1) {
        for (let j = 0; j < 5; j++) {
          const x = 53 + 97 * j
          rect(x, 27, 5, 32, '#8e7c61')
          c.beginPath()
          c.arc(x + 2, 69, 12, 0, Math.PI * 2)
          c.lineWidth = 4
          c.strokeStyle = '#d5c396'
          c.stroke()
        }
      } else {
        rect(0, 217, 512, 42, '#080f1b')
        for (const x of [32, 291]) {
          c.beginPath()
          c.moveTo(x, 236)
          c.lineTo(x + 95, 189)
          c.lineTo(x + 170, 171)
          c.lineWidth = 7
          c.strokeStyle = '#0b0d14'
          c.stroke()
        }
      }
      for (let j = 0; j < 30; j++) rect(rand() * 510, 0, rand() * 24, 256, '#99d9ed13')
      for (let j = 0; j < 470; j++)
        rect(rand() * 510, rand() * 252, 1 + rand() * 3, 2 + rand() * 6, '#bce9ff36')
    } else {
      label(i === 2 ? '13   CENTRAL' : 'N7   HARBOUR', 132, 108, '#ffaf46')
      for (let y = 0; y < 256; y += 7) rect(0, y, 512, 1.7, '#07101dbe')
      for (let x = 0; x < 512; x += 7) rect(x, 0, 1.4, 256, '#07101dbe')
    }
    c.restore()
    c.translate(0, 256)
  }
  c.restore()
}
