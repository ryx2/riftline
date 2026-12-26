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
    if (index === 11 && i === 3) {
      rect(8, 9, 486, 4, '#59cedc')
      rect(8, 115, 486, 4, '#59cedc')
      rect(18, 24, 82, 80, '#008ea6')
      c.fillStyle = '#f8ffff'
      c.font = '900 46px Arial'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('E4', 59, 66)
      c.textAlign = 'left'
      c.font = 'bold 38px Arial'
      c.fillText('SKYLINE', 121, 51)
      c.font = 'bold 18px Arial'
      c.fillStyle = '#79dbea'
      c.fillText('EXPRESS   /   急行', 123, 88)
      rect(348, 23, 134, 82, '#050c15')
      for (let k = 0; k < 13; k++) {
        const x = (((k % 7) + 0.5) * 512) / 7,
          y = 160 + 64 * Math.floor(k / 7)
        c.fillStyle = k ? '#ffab40' : '#6efbaa'
        c.font = 'bold 31px monospace'
        c.textAlign = 'center'
        c.fillText(k ? k + 's' : 'NOW', x, y + 2, 63)
      }
      for (let j = 128; j < 256; j += 4) rect(0, j, 512, 1, '#040d16aa')
      rect(441, 193, 70, 62, '#fff')
    } else if (index === 14 && i === 3) drivers(c, rect, rand)
    else if (index === 14) {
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
      c.save()
      if (index === 13) c.scale(1, 0.5)
      const ramp = c.createLinearGradient(0, 0, 100, 265)
      ramp.addColorStop(0, rail ? (i ? '#ffcc8e' : '#fff4cc') : '#264151')
      ramp.addColorStop(0.36, rail ? (i ? '#c88447' : '#628399') : '#445264')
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
      c.restore()
      if (index === 13) {
        // The lower half of each window tile holds a passenger poster.
        c.save()
        c.translate(0, 128)
        c.beginPath()
        c.rect(0, 0, 512, 128)
        c.clip()
        if (i === 0) {
          rect(0, 0, 512, 128, '#ffb476')
          c.fillStyle = '#ffe9c0'
          c.beginPath()
          c.arc(401, 58, 44, 0, 7)
          c.fill()
          for (let k = 0; k < 3; k++) {
            c.fillStyle = ['#cf6248', '#8c4151', '#342543'][k]
            c.beginPath()
            c.moveTo(0, 128)
            for (let j = 0; j <= 8; j++) c.lineTo(j * 64, 48 + 23 * k + rand() * 33)
            c.lineTo(512, 128)
            c.fill()
          }
          c.fillStyle = '#342543'
          c.font = '900 italic 47px Arial'
          c.textAlign = 'left'
          c.fillText('SUMMIT', 28, 53)
          c.font = 'bold 17px Arial'
          c.fillText('C A B L E   C A R S', 33, 75)
          c.strokeStyle = '#342543'
          c.lineWidth = 3
          c.beginPath()
          c.moveTo(234, 65)
          c.lineTo(512, 8)
          c.stroke()
          for (const x of [319, 393]) {
            const y = 65 - (x - 234) * 0.205
            rect(x, y, 4, 18, '#342543')
            rect(x - 17, y + 14, 38, 28, '#342543')
            rect(x - 14, y + 17, 32, 11, '#ffdfad')
          }
        } else {
          rect(0, 0, 512, 128, '#180f30')
          for (let r = 94; r > 5; r -= 12) {
            c.strokeStyle = r % 8 === 2 ? '#ff4289' : '#37deff'
            c.lineWidth = 5
            c.beginPath()
            c.arc(72, 62, r, 0, 7)
            c.stroke()
          }
          rect(103, 15, 409, 99, '#180f30')
          c.translate(43, 0)
          label('AFTERGLOW', 52, 54, '#ff6997', 357)
          label('S T E R E O    C L U B', 94, 19, '#8ae6fb')
        }
        c.restore()
      }
    } else {
      const bus = index === 13
      label(
        index === 11 ? 'E4   SKYLINE' : i === 2 ? '13   CENTRAL' : 'N7   HARBOUR',
        bus ? 65 : 132,
        bus ? 76 : 108,
        '#ffaf46',
      )
      for (let y = 0; y < 256; y += 7) rect(0, y, 512, 1.7, '#07101dbe')
      for (let x = 0; x < 512; x += 7) rect(x, 0, 1.4, 256, '#07101dbe')
      if (bus) {
        // Below each destination board, a separate printed strip for
        // the inside of the vehicle. The same texture also serves the mirrors.
        const route = i === 2 ? '#008a98' : '#dc472d'
        rect(0, 128, 512, 128, '#d9e4d9')
        rect(0, 128, 512, 29, '#183747')
        label(i === 2 ? '13   •   CENTRAL LINE' : 'N7   •   HARBOUR LINE', 144, 19, '#f0f4ea')
        rect(30, 196, 452, 7, route)
        const names =
          i === 2
            ? ['PIER', 'MARKET', 'CROSSWALK', 'BANK', 'CENTRAL']
            : ['NORTH', 'PARK', 'CROSSWALK', 'QUAY', 'HARBOUR']
        names.forEach((name, k) => {
          const x = 46 + k * 105
          c.beginPath()
          c.arc(x, 199, k === 2 ? 14 : 9, 0, Math.PI * 2)
          c.fillStyle = k === 2 ? '#f9bc38' : '#f6f7fc'
          c.fill()
          c.strokeStyle = '#203b45'
          c.lineWidth = 4
          c.stroke()
          c.font = '900 14px Arial'
          c.fillStyle = '#132c35'
          c.fillText(name, x, k % 2 ? 175 : 231, 90)
        })
      }
    }
    c.restore()
    c.translate(0, 256)
  }
  c.restore()
}

// Two vented cabinets fill the fourth Afterglow sign tile. Restrict the
// perforated steel grille to the fronts and leave the rim screws exposed.
function drivers(c, rect, rand) {
  const circle = (x, y, r, color) => {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  for (let side = 0; side < 2; side++) {
    c.save()
    c.translate(256 * side, 0)
    const face = c.createLinearGradient(0, 0, 0, 256)
    face.addColorStop(0, '#56606d')
    face.addColorStop(0.38, '#2e303a')
    face.addColorStop(1, '#16191f')
    rect(6, 6, 244, 244, face)
    rect(11, 10, 234, 235, '#151821')
    for (const [cx, cy, r] of [
      [128, 144, 93],
      [128, 41, 27],
    ]) {
      c.save()
      c.translate(cx, cy)
      c.scale(1, 0.985)
      const g = c.createLinearGradient(0, -r, 0, r)
      g.addColorStop(0, '#b2bdd0')
      g.addColorStop(0.25, '#636b7c')
      g.addColorStop(0.85, '#23232d')
      g.addColorStop(1, '#575663')
      circle(0, 0, r, g)
      circle(0, 0, r * 0.967, '#070911')
      const cone = c.createRadialGradient(0, -r * 0.1, 0, 0, 0, r * 0.96)
      for (const [k, col] of [
        [0, '#8c96ab'],
        [0.23, '#424757'],
        [0.32, '#1a1d27'],
        [0.36, '#090914'],
        [0.67, '#525563'],
        [0.77, '#686579'],
        [0.79, '#1c1b21'],
        [0.87, '#3d4053'],
        [0.98, '#060812'],
      ])
        cone.addColorStop(k, col)
      circle(0, 0, 0.946 * r, cone)
      for (let k = 0; k < 10; k++) {
        c.rotate(Math.PI / 5)
        circle(0.934 * r, 0, 2.3, '#a9b6c6')
        circle(0.934 * r, 0, 1.6, '#1a1819')
      }
      c.restore()
    }
    for (const x of [46, 210]) {
      rect(x - 26, 27, 52, 27, '#070b14')
      for (let k = 0; k < 5; k++) rect(x - 24, 27 + k * 6, 48, 2, '#3b4759')
    }
    for (let j = 0; j < 47; j++)
      for (let i = 0; i < 46; i++) {
        circle(14 + i * 5 + (j % 2) * 2.5, 14 + j * 5, 1.6, rand() < 0.5 ? '#05060aa1' : '#00000096')
      }
    rect(95, 218, 66, 18, '#060912')
    c.fillStyle = '#cfcbcc'
    c.font = 'bold 12px sans-serif'
    c.textAlign = 'center'
    c.fillText('AG  /  12', 128, 231)
    c.restore()
  }
}
