import test from 'node:test'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import { invitation, inviteCard } from '../src/invites.mjs'

// Capture the pixels produced by the invite renderer without a DOM.
function surface() {
  const canvas = {
    dataset: {},
    getContext() {
      const width = canvas.width
      const pixels = (canvas.pixels = new Uint8ClampedArray(width * canvas.height * 4))
      return {
        fillRect(x, y, w, h) {
          const color = parseInt(this.fillStyle.slice(1), 16)
          for (let i = y; i < y + h; i++)
            for (let j = x; j < x + w; j++) {
              const offset = 4 * (i * width + j)
              pixels[offset] = (color >> 16) & 255
              pixels[offset + 1] = (color >> 8) & 255
              pixels[offset + 2] = color & 255
              pixels[offset + 3] = 255
            }
        },
      }
    },
  }
  return canvas
}

test('a second room replaces the first QR and carries only the game path and room code', () => {
  const canvas = surface()
  const location = new URL('https://example.org/game/?tracking=private#STALE1')
  for (const code of ['HM8Q6P', '6MHY33']) {
    const target = invitation(location, code)
    inviteCard(canvas, target)
    const result = jsQR(canvas.pixels, canvas.width, canvas.height)
    assert.equal(result.data, 'https://example.org/game/#' + code)
    const previous = canvas.pixels
    inviteCard(canvas, target)
    assert.equal(canvas.pixels, previous)
  }
})

test('offline invites use just the room code', () => {
  assert.equal(invitation(new URL('file:///home/user/Riftline.html'), 'ABC234'), 'ABC234')
})
