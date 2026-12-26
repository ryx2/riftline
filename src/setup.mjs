import { stations } from './slipway.mjs'
import { RADIUS } from './relay.mjs'
import { assetURL } from './materials.mjs'
import { icon, modeIcon, perkIcon } from './insignia.mjs'
import { turntable } from './turntable.mjs'
import { guns, perks, modes, classes, validIndex } from './catalog.mjs'
import { maps, regions, layout, MAYDAY, REDOUBT } from './maps.mjs'

export const mapImage = (i) => 'url("' + assetURL('map' + String(i).padStart(2, '0') + '.webp') + '")'
const $ = (id) => document.getElementById(id)
const lists = {
  map: maps,
  mode: modes,
  gun: guns,
  perk: perks,
  count: Array.from({ length: 8 }),
}
export function selections() {
  return Object.fromEntries(
    Object.entries(lists).map(([id, list]) => [id, validIndex(list, Number($(id).value))]),
  )
}
export function setup(read, save, show) {
  for (const [id, list] of Object.entries(lists)) {
    const stored =
      id === 'map'
        ? read('arena', REDOUBT)
        : id === 'count'
          ? read('bots', Number(read('count', 3)) + 1)
          : read(id, 0)
    $(id).value = String(validIndex(list, Number(stored)))
  }
  const touch = matchMedia('(pointer:coarse)').matches
  let slot = validIndex(classes, Number(read('slot', 0)))
  const saved = classes.map(({ gun, perk }, i) => ({
    gun: validIndex(guns, Number(read('gun' + i, gun))),
    perk: validIndex(perks, Number(read('perk' + i, perk))),
  }))
  let display
  if (typeof Image !== 'undefined') {
    try {
      display = turntable($('turntable'))
    } catch (e) {
      console.warn('Preview unavailable', e)
    }
  }
  $('armory').style.setProperty('--operators', 'url("' + assetURL('operators.webp') + '")')
  const keys = '1234567890-='
  function tile(id, i, html, action) {
    const b = document.createElement('button')
    b.dataset.index = i
    b.innerHTML = html
    b.onclick = action
    $(id).appendChild(b)
    return b
  }
  const roster = classes.map(({ name }, i) =>
    tile(
      'classGrid',
      i,
      portrait(i) +
        '<span class="kitInfo"><strong>' +
        name +
        '</strong><small></small></span><kbd>' +
        keys[i] +
        '</kbd>',
      () => {
        activateSlot(i)
        tab('Gun')
      },
    ),
  )
  const strip = [-1, 0, 1].map((d) => tile('presets', d, '', () => activateSlot(slot + d)))
  function choose(id, i) {
    $(id).value = String(i)
    refresh()
  }
  $('botHeading').innerHTML = icon('bots') + ' Bots'
  const buttons = {
    map: maps.map(({ name }, i) => {
      const b = tile('mapGrid', i, '<span>' + name + '</span>', () => choose('map', i))
      b.style.backgroundImage = mapImage(i)
      return b
    }),
    perk: perks.map(({ name, detail }, i) =>
      tile('perkGrid', i, perkIcon(i) + '<strong>' + name + '</strong><small>' + detail + '</small>', () => {
        choose('perk', i)
        tab('Gun')
      }),
    ),
    mode: modes.map(({ name }, i) => tile('modeGrid', i, modeIcon(i) + name, () => choose('mode', i))),
    count: lists.count.map((_, i) => tile('botGrid', i, String(i), () => choose('count', i))),
  }
  // Feature the new map and a mix of regions. Keep the original indices for saves and invitations.
  for (const i of [19, 14, 24, 7, 17, 4, REDOUBT, MAYDAY]) $('mapGrid').prepend(buttons.map[i])
  const filters = ['All <span id="totalMaps">' + maps.length + '</span>', ...regions.map((r) => r.name)].map(
    (name, i) => tile('regions', i - 1, name, () => filter(i - 1)),
  )
  function filter(region) {
    filters.forEach((b, i) => b.setAttribute('aria-pressed', String(i - 1 === region)))
    buttons.map.forEach((b, i) => {
      b.hidden = region !== -1 && maps[i].region !== region
    })
    $('mapGrid').scrollTop = 0
  }
  filter(-1)
  function plan(floor) {
    $('preview').hidden = !floor
    $('planLabel').textContent = floor ? 'View photo' : 'Floor plan'
    $('planToggle').setAttribute('aria-pressed', String(floor))
    $('planToggle').style.backgroundImage = floor ? '' : mapImage(selections().map)
  }
  $('planToggle').onclick = () => plan($('preview').hidden)
  $('pickPerk').onclick = () => tab('Perks')
  function activateSlot(i) {
    slot = (i + saved.length) % saved.length
    $('armory').dataset.kit = String(slot)
    save('slot', slot)
    $('gun').value = String(saved[slot].gun)
    $('perk').value = String(saved[slot].perk)
    refresh()
  }
  function cycle(id, step) {
    const n = lists[id].length
    $(id).value = String((Number($(id).value) + step + n) % n)
    refresh()
  }
  function swipe(el, fn) {
    let start
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') && el.id !== 'presets' && !e.target.closest('#pickPerk')) return
      start = { x: e.clientX, y: e.clientY, id: e.pointerId }
      e.target.setPointerCapture?.(e.pointerId)
    })
    el.addEventListener('pointerup', (e) => {
      if (!start || e.pointerId !== start.id) return
      const x = e.clientX - start.x,
        y = e.clientY - start.y
      start = null
      if (Math.abs(x) < 32 || Math.abs(x) < Math.abs(y) * 1.15) return
      fn(x > 0 ? -1 : 1)
      const suppress = (event) => {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
      el.addEventListener('click', suppress, { once: true, capture: true })
      setTimeout(() => el.removeEventListener('click', suppress, true), 350)
    })
  }
  swipe($('showcase'), (d) => cycle('gun', d))
  swipe($('perks'), (d) => cycle('perk', d))
  swipe($('presets'), (d) => activateSlot(slot + d))
  for (const id of ['gun', 'perk']) {
    $(id + 'Next').onclick = () => cycle(id, 1)
    $(id + 'Prev').onclick = () => cycle(id, -1)
  }
  $('spin').onclick = () => {
    const play = display?.toggle()
    $('spin').textContent = play ? 'Ⅱ' : '▶'
    $('spin').setAttribute('aria-label', play ? 'Pause rotation' : 'Resume rotation')
    if (!play) display?.reset()
  }
  const panels = { Gun: 'weapons', Map: 'arenas', Classes: 'classGrid', Perks: 'perkGrid' }
  function tab(active) {
    for (const [name, id] of Object.entries(panels)) {
      $(id).hidden = name !== active
      $('tab' + name).classList.toggle('active', name === active)
      $('tab' + name).setAttribute('aria-pressed', String(name === active))
    }
    $('armory').scrollTop = 0
    $('done').textContent = active === 'Map' ? 'Save match' : 'Equip ' + classes[slot].name
    display?.play(active === 'Gun')
    if (active === 'Map') {
      const selected = buttons.map[selections().map]
      if (selected.hidden) filter(-1)
      selected.scrollIntoView?.({ block: 'nearest' })
    }
  }
  for (const name of Object.keys(panels)) $('tab' + name).onclick = () => tab(name)
  function open(name) {
    show('armory')
    $('platform').appendChild($('turntable'))
    display?.reset()
    tab(name)
  }
  $('edit').onclick = () => open('Gun')
  $('matchEdit').onclick = () => open('Map')
  function close() {
    display?.play(true)
    $('mini').appendChild($('turntable'))
    show()
  }
  $('done').onclick = close
  document.addEventListener('keydown', (e) => {
    if ($('menu').hidden || $('armory').hidden || e.ctrlKey || e.metaKey || e.altKey) return
    if (keys.includes(e.key) && (!$('weapons').hidden || !$('classGrid').hidden)) {
      activateSlot(keys.indexOf(e.key))
      e.preventDefault()
      return
    }
    if ($('weapons').hidden) return
    const arrows = {
      ArrowLeft: ['gun', -1],
      ArrowRight: ['gun', 1],
      ArrowUp: ['perk', -1],
      ArrowDown: ['perk', 1],
    }
    if (arrows[e.code]) cycle(...arrows[e.code])
    else return
    e.preventDefault()
  })
  $('browseHint').textContent = touch ? 'Swipe to change weapon' : '← → Weapon    ↑ ↓ Perk    1–9 0 − = Class'
  $('shuffle').onclick = () => {
    if (!$('arenas').hidden) {
      const candidates = buttons.map.filter((b) => !b.hidden && b.dataset.index !== $('map').value)
      const pick = candidates[Math.floor(Math.random() * candidates.length)]
      choose('map', Number(pick.dataset.index))
      pick.scrollIntoView?.({ block: 'nearest' })
      return
    }
    for (const id of ['gun', 'perk']) $(id).value = String(Math.floor(Math.random() * lists[id].length))
    refresh()
  }
  function refresh() {
    const values = selections()
    for (const [id, n] of Object.entries(values))
      save(id === 'map' ? 'arena' : id === 'count' ? 'bots' : id, n)
    const { map, mode, gun, perk } = values
    const arena = maps[map],
      region = regions[arena.region],
      rule = modes[mode],
      w = guns[gun]
    $('arenaName').textContent = arena.name
    $('modeName').textContent = rule.name
    saved[slot] = { gun, perk }
    save('gun' + slot, gun)
    save('perk' + slot, perk)
    for (const [id, group] of Object.entries(buttons))
      group.forEach((b, i) => b.setAttribute('aria-pressed', String(i === values[id])))
    roster.forEach((b, i) => {
      b.querySelector('small').textContent = guns[saved[i].gun].name + ' · ' + perks[saved[i].perk].name
      b.setAttribute('aria-pressed', String(i === slot))
    })
    strip.forEach((b, i) => {
      const j = (slot + i - 1 + classes.length) % classes.length
      b.innerHTML = portrait(j) + '<strong>' + classes[j].name + '</strong>'
      b.setAttribute('aria-pressed', String(i === 1))
    })
    $('practiceTitle').textContent = values.count ? 'Practice with bots' : 'Practice solo'
    $('perkBadge').innerHTML = perkIcon(perk)
    if ($('arenas').hidden) $('done').textContent = 'Equip ' + classes[slot].name
    plan(!$('preview').hidden)
    display?.select(gun)
    $('category').textContent = w.type
    $('modelName').textContent = w.name
    $('number').textContent = String(gun + 1).padStart(2, '0') + ' / ' + guns.length
    $('perkTitle').textContent = 'Perk   /   ' + perks[perk].name
    $('summary').textContent = mode === 1 ? 'Gun Game' : w.name
    $('edit').setAttribute('aria-label', 'Map and loadout, ' + w.name + ', ' + perks[perk].name)
    $('rules').textContent = 'First to ' + rule.limit + '　 /　 ' + rule.time / 60 + ' min'
    $('objective').textContent = rule.detail
    $('benefit').textContent = perks[perk].detail
    $('biome').textContent = arena.name + ' / ' + region.name
    $('specs').innerHTML = [
      ['Damage', w.dmg / 125, w.dmg + (w.pellets > 1 ? ' × ' + w.pellets : '')],
      ['Fire rate', 0.05 / w.rate, Math.round(60 / w.rate) + ' RPM'],
      ['Magazine', w.clip / 100, w.clip],
      ['Reload', w.reload / 4.1, w.reload + ' s'],
      ['Zoom', 17 / w.zoom, (73 / w.zoom).toFixed(1) + '×'],
    ]
      .map(
        ([name, ratio, value]) =>
          '<div class="stat">' +
          name +
          '<i><b style="width:' +
          100 * ratio +
          '%"></b></i><span>' +
          value +
          '</span></div>',
      )
      .join('')
    const ctx = $('preview').getContext('2d')
    ctx.clearRect(0, 0, 440, 340)
    ctx.save()
    ctx.translate(220, 170)
    ctx.scale(9, 9)
    floorPlan(ctx, map)
    ctx.restore()
  }
  activateSlot(slot)
  display?.play(true)
  return display
}

export function floorPlan(ctx, map) {
  const region = regions[maps[map].region]
  for (const b of layout(map)) {
    if (b.railing || b.type === 'abutment') continue
    if (b.type === 'wheelhouse') continue
    if (b.type === 'rescueHull') {
      ctx.save()
      ctx.beginPath()
      for (const [x, z] of stations) ctx.lineTo(x, -z)
      for (let i = stations.length - 1; i >= 0; i--) ctx.lineTo(stations[i][0], stations[i][1])
      ctx.closePath()
      ctx.fillStyle = '#163640'
      ctx.fill()
      ctx.strokeStyle = '#abeafa'
      ctx.setLineDash([0.52, 0.29])
      ctx.lineWidth = 0.14
      ctx.stroke()
      ctx.restore()
      continue
    }
    if (b.vault) {
      ctx.fillStyle = '#163640'
      ctx.fillRect(b.l, b.t, b.w, b.d)
      ctx.strokeStyle = '#ffcd71'
      ctx.setLineDash([0.56, 0.32])
      ctx.lineWidth = 0.17
      for (const x of [b.l, b.r]) {
        ctx.beginPath()
        ctx.moveTo(x, b.t - 0.43)
        ctx.lineTo(x, b.b + 0.43)
        ctx.stroke()
      }
      ctx.setLineDash([])
      continue
    }
    if (b.type === 'deck') {
      ctx.fillStyle = '#3d8194'
      ctx.fillRect(b.l, b.t, b.w, b.d)
      if ((b.gx || b.gz) && Math.max(b.w, b.d) > 2) {
        ctx.save()
        ctx.translate(b.x, b.z)
        ctx.rotate(Math.atan2(b.gz, b.gx))
        ctx.strokeStyle = '#abeafa'
        ctx.lineWidth = 0.23
        for (const i of [-1, 0, 1]) {
          ctx.beginPath()
          ctx.moveTo(i - 0.33, -0.8)
          ctx.lineTo(i + 0.25, 0)
          ctx.lineTo(i - 0.33, 0.8)
          ctx.stroke()
        }
        ctx.restore()
      }
      continue
    }
    if (b.base) {
      // A covered passage keeps its open floor. Outline the canopy to
      // distinguish a roof from cover at eye height.
      if (b.type !== 'arch') {
        ctx.setLineDash([0.45, 0.25])
        ctx.lineWidth = 0.11
        ctx.strokeStyle = '#9accdfa6'
        ctx.strokeRect(b.l, b.t, b.w, b.d)
        ctx.setLineDash([])
      }
      continue
    }
    const accent = b.type === 'station' || b.type === 'relay'
    ctx.fillStyle = b.type === 'wall' ? '#496077' : b.h < 1.6 ? '#6e8b9e' : accent ? '#eef0e7' : '#acc4d5'
    if (b.type === 'tower') {
      ctx.beginPath()
      ctx.arc(b.x, b.z, b.w / 2, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(b.x, b.z, b.w / 2 - 0.47, 0, Math.PI * 2)
      ctx.lineWidth = 0.13
      ctx.strokeStyle = '#577487'
      ctx.stroke()
    } else {
      ctx.fillRect(b.l, b.t, b.w, b.d)
      if (b.type !== 'wall' && Math.min(b.w, b.d) > 1.15) {
        ctx.strokeStyle = '#27455e99'
        ctx.lineWidth = 0.1
        ctx.strokeRect(b.l + 0.22, b.t + 0.22, b.w - 0.44, b.d - 0.44)
        if (accent) {
          ctx.fillStyle = '#' + region.trim.toString(16).padStart(6, '0')
          ctx.fillRect(b.l, b.t, 0.33, b.d)
        }
      }
    }
  }
}

export function briefing(game, me) {
  const { map, mode, relay } = game
  $('loading').style.setProperty('--briefImage', mapImage(map))
  $('briefMode').innerHTML = modeIcon(mode) + regions[maps[map].region].name + '<i></i>' + modes[mode].name
  $('briefTitle').textContent = maps[map].name
  $('briefGoal').textContent = modes[mode].detail
  $('briefKey').innerHTML = '<span>Your position</span>' + (relay ? '<span>Capture zone</span>' : '')
  const ctx = $('briefChart').getContext('2d')
  ctx.clearRect(0, 0, 624, 504)
  ctx.save()
  ctx.translate(312, 252)
  ctx.scale(12, 12)
  ctx.strokeStyle = '#c8eeff22'
  ctx.lineWidth = 0.08
  ctx.beginPath()
  for (let i = -24; i <= 24; i += 4) {
    ctx.moveTo(i, -20)
    ctx.lineTo(i, 20)
    if (Math.abs(i) <= 20) {
      ctx.moveTo(-25, i)
      ctx.lineTo(25, i)
    }
  }
  ctx.stroke()
  floorPlan(ctx, map)
  if (relay) {
    const zone = relay.zones[relay.index]
    ctx.beginPath()
    ctx.arc(zone.x, zone.z, RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = '#ff842766'
    ctx.fill()
    ctx.strokeStyle = '#ffad4f'
    ctx.lineWidth = 0.37
    ctx.stroke()
  }
  ctx.translate(me.x, me.z)
  ctx.rotate(me.yaw)
  ctx.beginPath()
  ctx.moveTo(0, -2)
  ctx.lineTo(1.5, 1.4)
  ctx.lineTo(0, 0.9)
  ctx.lineTo(-1.5, 1.4)
  ctx.closePath()
  ctx.strokeStyle = '#061922'
  ctx.lineWidth = 0.46
  ctx.stroke()
  ctx.fillStyle = '#61f0fa'
  ctx.fill()
  ctx.restore()
}

export function portrait(i) {
  return (
    '<span class="portrait" style="background-position:' +
    ((i % 4) * 100) / 3 +
    '% ' +
    Math.floor(i / 4) * 50 +
    '%"></span>'
  )
}
