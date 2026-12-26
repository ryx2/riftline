import { turntable } from './turntable.mjs'
import { guns, perks, modes, validIndex } from './catalog.mjs'
import { maps, regions, layout, REDOUBT } from './maps.mjs'

const $ = (id) => document.getElementById(id)
const lists = {
  map: maps,
  mode: modes,
  gun: guns,
  perk: perks,
  count: Array.from({ length: 7 }, (_, i) => ({ name: String(i + 1) })),
}
export function selections() {
  return Object.fromEntries(
    Object.entries(lists).map(([id, list]) => [id, validIndex(list, Number($(id).value))]),
  )
}
export function setup(read, save, show) {
  for (const [id, list] of Object.entries(lists)) {
    list.forEach((item, i) => {
      const option = document.createElement('option')
      option.value = String(i)
      option.textContent = item.name + (item.type ? ' · ' + item.type : '')
      if (id === 'map' && i === REDOUBT) $(id).prepend(option)
      else $(id).appendChild(option)
    })
    $(id).value = String(
      validIndex(list, Number(id === 'map' ? read('arena', REDOUBT) : read(id, id === 'count' ? '3' : '0'))),
    )
    $(id).onchange = refresh
  }
  const touch = matchMedia('(pointer:coarse)').matches
  let slot = validIndex([0, 1, 2], Number(read('slot', 0)))
  const saved = [
    [0, 0],
    [1, 1],
    [6, 3],
  ].map(([gun, perk], i) => ({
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
  const buttons = saved.map((_, i) => {
    const b = document.createElement('button')
    b.onclick = () => activateSlot(i)
    $('presets').appendChild(b)
    return b
  })
  function activateSlot(i) {
    slot = (i + saved.length) % saved.length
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
      if (e.target.closest('button') && el.id !== 'presets') return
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
  function tab(loadout) {
    $('arenas').hidden = loadout
    $('weapons').hidden = !loadout
    $('tabGun').classList.toggle('active', loadout)
    $('tabMap').classList.toggle('active', !loadout)
    $('armory').scrollTop = 0
    $('done').textContent = loadout ? 'Equip loadout' : 'Done'
    display?.play(loadout)
  }
  $('tabGun').onclick = () => tab(true)
  $('tabMap').onclick = () => tab(false)
  $('edit').onclick = () => {
    show('armory')
    $('platform').appendChild($('turntable'))
    display?.reset()
    tab(true)
  }
  function close() {
    display?.play(true)
    $('mini').appendChild($('turntable'))
    show()
  }
  $('done').onclick = close
  document.addEventListener('keydown', (e) => {
    if ($('menu').hidden || $('armory').hidden || $('weapons').hidden) return
    const keys = {
      ArrowLeft: ['gun', -1],
      ArrowRight: ['gun', 1],
      ArrowUp: ['perk', -1],
      ArrowDown: ['perk', 1],
    }
    if (keys[e.code]) cycle(...keys[e.code])
    else if (/^Digit[123]$/.test(e.code)) activateSlot(Number(e.key) - 1)
    else return
    e.preventDefault()
  })
  $('browseHint').textContent = touch ? 'Swipe to change weapon' : '← → Weapon    ↑ ↓ Perk    1–3 Preset'
  $('shuffle').onclick = () => {
    for (const id of ['map', 'gun', 'perk'])
      $(id).value = String(Math.floor(Math.random() * lists[id].length))
    refresh()
  }
  function refresh() {
    const values = selections()
    for (const [id, n] of Object.entries(values)) save(id === 'map' ? 'arena' : id, n)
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
    buttons.forEach((b, i) => {
      b.innerHTML = '<b>0' + (i + 1) + '</b>' + guns[saved[i].gun].name
      b.classList.toggle('active', i === slot)
      b.setAttribute('aria-pressed', String(i === slot))
    })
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
    $('biome').textContent = region.name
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
    for (const b of layout(map)) {
      if (b.base) continue
      ctx.fillStyle =
        b.type === 'wall'
          ? '#627d93'
          : b.type === 'crate'
            ? '#8093a2'
            : b.type === 'station' || b.type === 'relay'
              ? '#' + region.trim.toString(16).padStart(6, '0')
              : '#bfd7e5'
      if (b.type === 'tower') {
        ctx.beginPath()
        ctx.arc(220 + b.x * 9, 170 + b.z * 9, b.w * 4.5, 0, Math.PI * 2)
        ctx.fill()
      } else ctx.fillRect(220 + b.l * 9, 170 + b.t * 9, b.w * 9, b.d * 9)
    }
  }
  activateSlot(slot)
  display?.play(true)
  return display
}
