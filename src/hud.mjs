import { ground } from './elevation.mjs'
import { dist, sight, wall, reloadTime, clamp } from './sim.mjs'
import { eye } from './stance.mjs'
import { allies, target, RADIUS, squads, zoneColor } from './relay.mjs'
import { guns, modes } from './catalog.mjs'
import { portrait, floorPlan } from './setup.mjs'
import { assetURL } from './materials.mjs'
import { icon } from './insignia.mjs'
import { clean } from './room.mjs'

export function scores({ relay, players }, me) {
  if (relay) return [squads[me.team], relay.score[me.team], squads[1 - me.team], relay.score[1 - me.team]]
  const best = players.reduce((k, p) => (p.id === me.id ? k : Math.max(k, p.k)), 0)
  return ['You', me.k, 'Rival', best]
}

export function visibleOnRadar(me, p) {
  if (p.id === me.id || p.away || !p.hp) return false
  return (
    allies(me, p) ||
    me.scan > 0 ||
    (me.perk === 7 && dist(me, p) <= 9) ||
    (p.cool > 0 && p.perk !== 5) ||
    sight(me, p)
  )
}

function chart(map) {
  const layer = document.createElement('canvas')
  layer.width = 420
  layer.height = 330
  const c = layer.getContext('2d')
  const ink = c.createRadialGradient(210, 165, 15, 210, 165, 250)
  ink.addColorStop(0, '#203547')
  ink.addColorStop(1, '#071019')
  c.fillStyle = ink
  c.fillRect(0, 0, 420, 330)
  c.translate(210, 165)
  c.scale(9, 9)
  c.fillStyle = '#b6e6ff20'
  for (let i = -20; i <= 20; i += 5) {
    c.fillRect(i, -19, 0.12, 38)
    c.fillRect(-24, i, 48, 0.12)
  }
  c.globalAlpha = 0.65
  floorPlan(c, map)
  return layer
}

// Use the actual camera projection as the lens settles. Clip at eye height
// so low walls and arches follow the same rules as visibility checks.
export function viewFan(c, me, halfAngle) {
  const height = eye(me)
  c.beginPath()
  c.moveTo(me.x, me.z)
  for (let n = -32; n <= 32; n++) {
    const a = me.yaw + (n * halfAngle) / 32
    const x = Math.sin(a),
      z = -Math.cos(a)
    const d = Math.min(20, wall(me.x, height, me.z, x, 0, z))
    c.lineTo(me.x + d * x, me.z + d * z)
  }
  c.closePath()
  const light = c.createRadialGradient(me.x, me.z, 0, me.x, me.z, 20)
  light.addColorStop(0, '#ffda79ad')
  light.addColorStop(1, '#ffda7922')
  c.fillStyle = light
  c.fill()
}
function ring(c, p, r, color, width) {
  c.beginPath()
  c.arc(p.x, p.z, r, 0, Math.PI * 2)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
function marker(c, p, color, enemy = false) {
  c.save()
  c.translate(p.x, p.z)
  if (!enemy) c.rotate(p.yaw)
  c.beginPath()
  c.moveTo(0, enemy ? -1.45 : -2.12)
  c.lineTo(1.35, enemy ? 0 : 1.5)
  c.lineTo(0, enemy ? 1.45 : 0.88)
  c.lineTo(-1.35, enemy ? 0 : 1.5)
  c.closePath()
  c.strokeStyle = '#030c15'
  c.lineWidth = 0.8
  c.stroke()
  c.fillStyle = color
  c.fill()
  c.restore()
}
// Only annotate contacts already revealed by normal radar rules. Use
// floor height so ducking, sliding and recoil never flip a chevron.
export function radarLevel(me, p) {
  const rise = ground(p.x, p.z, p.under) - ground(me.x, me.z, me.under)
  return Math.abs(rise) > 1.8 ? Math.sign(rise) : 0
}
function contacts(c, game, me, angle, now) {
  if (me.hp) {
    viewFan(c, me, angle)
    if (me.scan) ring(c, me, (now % 1550) / 42, '#80edff99', 0.25)
    else if (me.perk === 7) ring(c, me, 9, '#80edff77', 0.2)
  }
  const r = game.relay
  if (r) {
    const zone = target(r),
      color = zoneColor(r.owner, me.team)
    ring(c, zone, RADIUS, color, 0.5)
    c.fillStyle = color + '38'
    c.fill()
    c.fillStyle = color
    c.font = 'bold 3.3px Arial'
    c.textAlign = 'center'
    c.fillText(String.fromCharCode(65 + r.index), zone.x, zone.z + 1.1)
  }
  for (const p of game.players) {
    if (!visibleOnRadar(me, p)) continue
    const friendly = allies(me, p),
      color = friendly ? '#66ecff' : '#ff643e'
    marker(c, p, color, !friendly)
    const level = radarLevel(me, p)
    if (level) {
      c.beginPath()
      c.moveTo(p.x - 1.3, p.z - 2.27 * level)
      c.lineTo(p.x, p.z - 3.33 * level)
      c.lineTo(p.x + 1.3, p.z - 2.27 * level)
      c.lineWidth = 1.31
      c.strokeStyle = '#051221'
      c.stroke()
      c.lineWidth = 0.73
      c.strokeStyle = color
      c.stroke()
    }
  }
  if (me.hp) marker(c, me, '#ffdf80')
}

export function weaponMark(i) {
  const x = ((i % 4) * 100) / 3,
    y = (Math.floor(i / 4) * 100) / 6
  return (
    '<i role="img" aria-label="' +
    guns[i].name +
    '" class="weaponMark" style="background-position:' +
    x +
    '% ' +
    y +
    '%"></i>'
  )
}
export function feedEntry(me, p, q, e) {
  const name = (r) =>
    '<span class="' +
    (r.id === me.id ? 'self' : allies(me, r) ? 'ally' : 'hostile') +
    '">' +
    clean(r.name) +
    '</span>'
  return '<div>' + name(p) + weaponMark(e.gun) + (e.head ? icon('single') : '') + name(q) + '</div>'
}
export function elimination(q, e) {
  return (
    portrait(q.kit) +
    '<span><small>' +
    (e.head ? 'Headshot' : 'Eliminated') +
    '</small>' +
    clean(q.name) +
    '</span>' +
    (e.streak > 1 ? '<strong>' + icon('bolt') + Number(e.streak) + '</strong>' : '')
  )
}
export function updateMarkup(node, html) {
  if (node.dataset.last === html) return
  node.dataset.last = html
  node.innerHTML = html
}

export function fieldHUD($) {
  $('hud').style.setProperty('--weapons', 'url("' + assetURL('hud-weapons.webp') + '")')
  $('hud').style.setProperty('--operators', 'url("' + assetURL('operators.webp') + '")')
  let map, layer, kit, gunIndex, ammoCount
  function radar(game, me, halfAngle, now) {
    if (map !== game.map) {
      map = game.map
      layer = chart(map)
    }
    const c = $('radar').getContext('2d')
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(layer, 0, 0)
    c.translate(210, 165)
    c.scale(9, 9)
    contacts(c, game, me, halfAngle, now)
  }
  function score(game, me, clock) {
    const [left, a, right, b] = scores(game, me)
    const target = modes[game.mode].limit
    const side = (label, n) =>
      '<span style="--progress:' +
      Math.min(100, (n * 100) / target) +
      '%">' +
      label +
      '<strong>' +
      Number(n) +
      '</strong></span>'
    updateMarkup(
      $('scorebar'),
      side(left, a) + '<span>' + clock + '<small>To ' + target + '</small></span>' + side(right, b),
    )
  }
  function equipment(game, me, rounds) {
    if (kit !== me.kit) {
      kit = me.kit
      $('idPhoto').innerHTML = portrait(kit)
    }
    const gun = guns[me.gun]
    if (me.gun !== gunIndex) {
      gunIndex = me.gun
      $('ammo').innerHTML =
        weaponMark(me.gun) +
        '<span>' +
        gun.name +
        '<span class="category"> ' +
        gun.type +
        '</span></span><span><b></b> / <em></em></span>'
      ammoCount = null
    }
    if (rounds !== ammoCount) {
      ammoCount = rounds
      const node = $('ammo')
      const capacity = Math.max(rounds, gun.clip)
      node.querySelector('b').textContent = Number(rounds)
      node.querySelector('em').textContent = capacity
      node.classList.toggle('low', rounds <= gun.clip * 0.2)
      node.style.setProperty('--progress', (rounds * 100) / capacity + '%')
    }
    $('reload').classList.toggle('busy', !!(me.hp && me.reloading))
    if (me.reloading)
      $('reload').style.setProperty(
        '--progress',
        100 * clamp(1 - me.reloading / reloadTime(game, me), 0, 1) + '%',
      )
  }
  return { radar, score, equipment }
}
