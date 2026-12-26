import qrcode from 'qrcode-generator'

// Limit the invite to the game path and room code. Never forward query strings.
export function invitation(location, code) {
  return location.protocol === 'file:' ? code : location.origin + location.pathname + '#' + code
}

// Render locally. Include the four-module quiet zone on every side.
export function inviteCard(canvas, link) {
  if (canvas.dataset.link === link) return
  const qr = qrcode(0, 'M')
  qr.addData(link, 'Byte')
  qr.make()
  const count = qr.getModuleCount()
  const scale = 8
  canvas.height = canvas.width = (count + 8) * scale
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#08131e'
  for (let y = 0; y < count; y++)
    for (let x = 0; x < count; x++)
      if (qr.isDark(y, x)) ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale)
  canvas.dataset.link = link
}
