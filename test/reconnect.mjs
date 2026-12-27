// Opt-in test. Real PeerJS signaling and WebRTC with two headless browsers.
// A host observes only the public state sent to the guest. Never log tickets.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
const origin = process.argv[2] || 'https://riftline.test/'
const arena = Number(process.env.RIFT_ARENA ?? 21)
const scoped = process.env.RIFT_SCOPE === '1'
const glass = arena === 18 && process.env.RIFT_GLASS === '1'
const trestle = glass && process.env.RIFT_TRESTLE === '1'
const panes = trestle ? 8 : 48
const keel = arena === 21 && process.env.RIFT_KEEL === '1'
const vault = arena === 10 && process.env.RIFT_VAULT === '1'
const launch = () =>
  chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--mute-audio',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  })
// Separate GPU processes keep the software-rendered host from starving
// shader compilation in the other browser during a full reload.
const browser = await launch()
let phone
const errors = []
async function client(touch) {
  const page = await (touch ? phone : browser).newPage({
    viewport: { width: 844, height: 390 },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: touch ? 0.75 : 0.5,
  })
  page.setDefaultTimeout(60000)
  page.on('request', (req) => {
    if (req.resourceType() === 'script' && new URL(req.url()).origin !== new URL(origin).origin)
      errors.push('Unexpected third-party script request')
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (
      /GL_INVALID|shader error|Sky grid unavailable|Fixture lighting unavailable|Rain recording unavailable|Train sound unavailable/.test(
        m.text(),
      )
    )
      errors.push(m.text())
  })
  if (!process.argv[2]) {
    await page.route('https://riftline.test/**', (route) => {
      const p = new URL(route.request().url()).pathname
      if (p === '/') return route.fulfill({ path: resolve('dist/index.html') })
      if (/^\/assets\/[\w.-]+\.(webp|glb|wav|mp3)$/.test(p))
        return route.fulfill({ path: resolve('dist' + p) })
      return route.abort()
    })
  }
  await page.addInitScript(
    ({ touch, arena, scoped }) => {
      Element.prototype.requestPointerLock = async () => {}
      for (const [key, value] of Object.entries({
        name: touch ? 'Guest' : 'Host',
        arena,
        mode: 4,
        bots: 0,
        slot: touch ? 3 : 0,
        gun3: scoped ? 6 : 0,
        perk3: 0,
      }))
        localStorage.setItem('rift-' + key, value)
      if (arena === 18) {
        const gl = WebGL2RenderingContext.prototype
        const find = gl.getUniformLocation,
          upload = gl.uniform1f
        const masks = new WeakSet()
        gl.getUniformLocation = function (program, name) {
          const location = find.call(this, program, name)
          if (location && name === 'broken') masks.add(location)
          return location
        }
        gl.uniform1f = function (location, value) {
          if (masks.has(location)) window.paneMask = value
          return upload.call(this, location, value)
        }
        const play = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (args[1] === 21.25) window.shatters = (window.shatters || 0) + 1
          return play.apply(this, args)
        }
      }
      if (arena === 0) {
        // Observe the actual site plan shader on each device, including the
        // guest that reconstructs Relay state from network frames.
        const gl = WebGL2RenderingContext.prototype
        const find = gl.getUniformLocation,
          upload = gl.uniform4f
        const signals = new WeakSet()
        gl.getUniformLocation = function (program, name) {
          const location = find.call(this, program, name)
          if (location && name === 'signal') signals.add(location)
          return location
        }
        gl.uniform4f = function (location, time, x, z, remaining) {
          if (signals.has(location) && remaining > 0 && remaining <= 1) {
            const previous = window.sitePlan
            if (previous && previous.x === x && previous.z === z && remaining < previous.remaining)
              window.tracked = { x, z }
            window.sitePlan = { x, z, remaining }
          }
          return upload.call(this, location, time, x, z, remaining)
        }
      }
      if (arena === 11) {
        // Observe the actual GPU clock and decoded train cue on both pages.
        const gl = WebGL2RenderingContext.prototype
        const find = gl.getUniformLocation,
          upload = gl.uniform1f
        const locations = new WeakMap()
        const rail = (window.rail = { entered: false, passed: false, board: false, sound: false })
        gl.getUniformLocation = function (program, name) {
          const location = find.call(this, program, name)
          if (location && (name === 'trainX' || name === 'trainETA')) locations.set(location, name)
          return location
        }
        gl.uniform1f = function (location, value) {
          const name = locations.get(location)
          if (name === 'trainX') {
            if (value < 0) rail.entered = true
            if (value > 0 && rail.entered) rail.passed = true
          }
          if (name === 'trainETA' && value === 0) rail.board = true
          return upload.call(this, location, value)
        }
        const play = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          const result = play.apply(this, args)
          if (this.buffer?.duration > 7.9 && this.buffer.duration < 8.2 && this.context.state === 'running')
            rail.sound = true
          return result
        }
      }
      const send = RTCDataChannel.prototype.send
      window.joins = 0
      window.readyFrames = 0
      RTCDataChannel.prototype.send = function (data) {
        const text = typeof data === 'string' ? data : new TextDecoder().decode(data)
        let msg
        try {
          msg = JSON.parse(text)
        } catch {
          return send.call(this, data)
        }
        if (msg.type === 'input' && msg.fire) window.lastTrigger = msg.command
        if ((arena === 10 || arena === 21 || arena === 18) && msg.type === 'input') {
          const last = window.pose
          if (last) window.maxStep = Math.max(window.maxStep || 0, Math.hypot(msg.x - last.x, msg.z - last.z))
          window.pose = { x: msg.x, z: msg.z, yaw: msg.yaw }
          const burst = window.burst
          if (burst) {
            // Deliver consecutive input samples together, preserving order
            // and exceeding one instantaneous movement allowance.
            if (last) burst.travel += Math.hypot(msg.x - last.x, msg.z - last.z)
            if (burst.travel < 4.5 && burst.inputs.length < 60) {
              burst.inputs.push(data)
              return
            }
            window.batched = burst.inputs.length
            window.batches = (window.batches || 0) + 1
            window.burst = null
            for (const item of burst.inputs) send.call(this, item)
          }
        }
        if (msg.type === 'loaded') window.readyFrames++
        if (msg.type === 'join') {
          window.joins++
          window.drop = () => this.close()
        }
        if (msg.type === 'frames-1' && msg.players.length === 2) {
          if (arena === 0) window.objective = msg.relay.zones[msg.relay.index]
          const p = msg.players[1]
          if (p[30] > 0) window.sawSlide = true
          if (arena === 18) {
            window.position = [p[9], p[10]]
            if (p[31] === 1 && Math.hypot(p[9] + 7, p[10] - 1.5) < 0.25) window.downstairs = true
            if (window.downstairs && p[31] !== 1 && Math.abs(p[9]) <= 3 && Math.abs(p[10]) < 2.5)
              window.crossed = true
          }
          if (arena === 21) {
            window.position = [p[9], p[10]]
            if (msg.relay.index === 0 && msg.relay.owner === p[25] && p[26] > 0) window.captured = true
          }
          if (arena === 10) {
            window.position = [p[9], p[10]]
            const delay = window.delay
            if (delay) {
              // Queue only host state frames. Release them in order after
              // the guest moves farther than the old 2.4 metre cutoff.
              if (Math.hypot(p[9] - delay.x, p[10] - delay.z) < 3.2 && delay.frames.length < 90) {
                delay.frames.push(data)
                return
              }
              window.delayed = delay.frames.length
              window.delay = null
              for (const item of delay.frames) send.call(this, item)
            }
          }
          window.lastAck = msg.ack
          window.canShoot = p[17] === 0 && p[18] === 0
          window.corrections = p[24]
          window.stats = {
            ...(arena === 10 || arena === 18 ? { under: p[31] === 1 } : {}),
            map: msg.map,
            kills: p[6],
            deaths: p[7],
            id: p[0],
            gun: p[2],
            life: p[5],
            shots: p[8],
            ammo: p[14],
            team: p[25],
            kit: p[27],
            duck: p[29],
          }
        }
        return send.call(this, data)
      }
    },
    { touch, arena, scoped },
  )
  await page.goto(origin)
  return page
}
try {
  phone = await launch()
  const host = await client(false),
    guest = await client(true)
  await host.click('#host')
  await host.waitForSelector('#code:not(:empty)')
  await guest.tap('#join')
  await guest.fill('#roomInput', await host.locator('#code').textContent())
  await guest.tap('#connect')
  await host.waitForSelector('#roster button[data-squad="1"]')
  await host.click('#roster button[data-squad="1"]')
  await guest.waitForSelector('#roster span[data-squad="0"]:nth-child(2)')
  console.log('Joined and switched teams')
  await host.click('#start')
  await guest.waitForSelector('#intel:not(:empty)')
  await guest.waitForSelector('#staging', { state: 'hidden' })
  await guest.waitForSelector('#loading', { state: 'hidden' })
  await guest.waitForFunction(() => !document.getElementById('touch').hidden)
  await guest.tap('#crouch')
  await host.waitForFunction(() => window.stats?.duck === 1000)
  await guest.tap('#crouch')
  await host.waitForFunction(() => window.stats?.duck === 0)
  console.log('Host confirmed guest crouch and return to standing')
  if (process.env.RIFT_SLIDE) {
    const cdp = await guest.context().newCDPSession(guest)
    const finger = async (selector, id, fraction) => {
      const { x, y, width, height } = await guest.locator(selector).boundingBox()
      return { id, x: x + width / 2, y: y + height * fraction }
    }
    const run = await finger('#stick', 1, 0.1),
      slide = await finger('#crouch', 2, 0.5)
    const touch = (...touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', {
        type: touchPoints.length ? 'touchStart' : 'touchEnd',
        touchPoints,
      })
    const corrections = await host.evaluate(() => window.corrections)
    await touch(run)
    await guest.waitForSelector('#crouch[aria-label="Slide"]', { timeout: 8000 })
    await touch(run, slide)
    await touch()
    await host.waitForFunction(() => window.sawSlide, null, { timeout: 8000 })
    await guest.waitForSelector('#crouch[aria-label="Stand"]')
    await guest.tap('#crouch')
    await host.waitForFunction(() => window.stats?.duck === 0)
    assert.equal(
      await host.evaluate(() => window.corrections),
      corrections,
      'host corrected guest during slide',
    )
    console.log('Host confirmed two-thumb guest slide and return to standing without a position correction')
  }
  if (vault || keel || glass) {
    // Begin a touch in Chrome and steer the stick using the positions
    // reported by the guest. The game controls movement for the entire run.
    const cdp = await guest.context().newCDPSession(guest)
    if (vault && process.env.RIFT_LAG)
      await host.evaluate(() => {
        const [x, z] = window.position
        window.delay = { x, z, frames: [] }
      })
    if (process.env.RIFT_BURST)
      await guest.evaluate(() => {
        window.burst = { travel: 0, inputs: [] }
      })
    const finger = await guest.evaluate(() => {
      const stick = document.querySelector('#stick')
      stick.addEventListener(
        'pointerdown',
        (e) => {
          window.thumb = e.pointerId
        },
        { once: true },
      )
      const box = stick.getBoundingClientRect()
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    })
    const corrections = await host.evaluate(() => window.corrections)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] })
    await guest.waitForFunction(() => window.thumb && window.pose)
    const laps = process.env.RIFT_LAPS === '1'
    await guest.evaluate(
      ({ laps, keel, glass, trestle }) => {
        const stick = document.querySelector('#stick')
        const { x, z } = window.pose
        const path = []
        if (glass) {
          // The Rescue side door and ramp are neighbours. Test both in one run.
          path.push([-20.6, z], [-20.6, 1.5], [-7, 1.5])
          if (trestle)
            path.push(
              [-19, 1.5],
              [-19, -1],
              [-6, -1],
              [-5.8, 1],
              [-3, 1],
              [-1.8, 1.58],
              [1.8, 1.58],
              [3.25, 1],
              [7, 1],
            )
          else path.push([-7, 0])
        } else if (keel) {
          // Both perimeter lanes lead to the gap between the tool chests.
          const lane = z > 0 ? 16 : -16
          path.push([x, lane], [0, lane], [0, 0])
          if (laps) for (let i = 0; i < 4; i++) path.push([0, -12], [0, 12], [0, 0])
        } else {
          // Dust Bowl's south spawn passes the fountain on the way north.
          if (z > 15) path.push([2.5, 16], [2.5, 0], [0, 0])
          else path.push([x, -16], [0, -16])
          if (laps) {
            // Cross under the arch both ways and turn along the fountain lane.
            for (let i = 0; i < 3; i++)
              path.push(
                [0, -7],
                [0, -16],
                [10, -16],
                [-10, -16],
                [0, -16],
                [0, 0],
                [2.49, 0],
                [2.49, 16],
                [2.49, 0],
                [0, 0],
              )
          }
          path.push([0, -7])
        }
        let batched = 0
        function steer() {
          const { x, z, yaw } = window.pose
          while (path.length && Math.hypot(path[0][0] - x, path[0][1] - z) < 0.16) {
            const [u, v] = path.shift()
            if (glass && u === -7 && v === 1.5) {
              // A busy host can consume the outward and return legs between
              // snapshots. Stay in Rescue until the host sends the lower pose.
              const b = stick.getBoundingClientRect()
              stick.dispatchEvent(
                new PointerEvent('pointermove', {
                  pointerId: window.thumb,
                  pointerType: 'touch',
                  bubbles: true,
                  clientX: b.left + b.width / 2,
                  clientY: b.top + b.height / 2,
                }),
              )
              window.resumeRoute = steer
              return
            }
          }
          if (!path.length) {
            window.arrived = true
            return
          }
          const [u, v] = path[0],
            dx = u - x,
            dz = v - z
          // At the end of a lane, hold another 4.5 m of guest commands.
          // Only arm after the previous batch was delivered.
          if (
            keel &&
            laps &&
            window.batches > batched &&
            Math.abs(z) > 10 &&
            Math.abs(x) < 0.25 &&
            Math.hypot(dx, dz) > 10
          ) {
            batched = window.batches
            window.burst = { travel: 0, inputs: [] }
          }
          const box = stick.getBoundingClientRect()
          const scale = (0.35 * box.width) / Math.max(0.85, Math.hypot(dx, dz))
          const right = dx * Math.cos(yaw) + dz * Math.sin(yaw)
          const back = dz * Math.cos(yaw) - dx * Math.sin(yaw)
          stick.dispatchEvent(
            new PointerEvent('pointermove', {
              pointerId: window.thumb,
              pointerType: 'touch',
              bubbles: true,
              clientX: box.left + box.width / 2 + right * scale,
              clientY: box.top + box.height / 2 + back * scale,
            }),
          )
          requestAnimationFrame(steer)
        }
        steer()
      },
      { laps, keel, glass, trestle },
    )
    if (glass) {
      await guest.waitForFunction(() => !!window.resumeRoute)
      await host
        .waitForFunction(() => window.downstairs, null, { timeout: 15000 })
        .catch(async (e) => {
          console.log(
            'Host at',
            await host.evaluate(() => [window.position, window.stats.under, window.corrections]),
            'guest at',
            await guest.evaluate(() => [window.pose.x, window.pose.z]),
          )
          throw e
        })
      console.log('Both clients reached the lower Rescue lodge')
      await guest.evaluate(() => window.resumeRoute())
    }
    await guest.waitForFunction(() => window.arrived, null, { timeout: laps ? 300000 : 120000 })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    if (glass) {
      if (trestle) {
        await host.waitForFunction(() => window.crossed && !window.stats.under)
        await guest.waitForFunction(() =>
          document.querySelector('#intel').textContent.includes('Dispatch loft'),
        )
        console.log('Guest used the lower side door, climbed Rescue ramp and crossed to Dispatch loft')
      }
      const yaw = trestle ? Math.PI : Math.PI / 2
      const dx = await guest.evaluate((yaw) => {
        const angle = yaw - window.pose.yaw
        return Math.atan2(Math.sin(angle), Math.cos(angle)) / 0.0054
      }, yaw)
      const drag = (type, x) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 184 }] })
      await drag('touchStart', 422 - dx / 2)
      await drag('touchMove', 422 + dx / 2)
      await drag('touchEnd')
      await guest.waitForFunction(
        (yaw) => Math.cos(window.pose.yaw - yaw) > 0.998 && window.paneMask === 0,
        yaw,
      )
    } else if (keel) {
      await host.waitForFunction(() => window.captured && Math.hypot(...window.position) < 0.65)
      await guest.waitForFunction(() => document.querySelector('#intel').textContent.includes('Keel'))
    } else await host.waitForFunction(() => window.stats?.under)
    if (vault)
      await guest.waitForFunction(() => document.querySelector('#intel').textContent.includes('Vaults'))
    assert.equal(await host.evaluate(() => window.corrections), corrections)
    if (vault && process.env.RIFT_LAG) {
      const delayed = await host.evaluate(() => window.delayed)
      assert.ok(delayed > 0 && delayed < 90)
      const step = await guest.evaluate(() => window.maxStep)
      assert.ok(step <= 1.06, 'largest movement with queued host frames was ' + step + ' metres')
      console.log('Delivered ' + delayed + ' queued frames, largest guest step ' + step.toFixed(2) + ' m')
    }
    if (process.env.RIFT_BURST) {
      const batched = await guest.evaluate(() => window.batched)
      assert.ok(batched > 0 && batched < 60)
      if (keel && laps) {
        const count = await guest.evaluate(() => window.batches)
        assert.ok(count >= 9)
        console.log('Delivered ' + count + ' batches across four keel laps')
      } else console.log('Delivered ' + batched + ' buffered guest inputs')
    }
    console.log(
      glass
        ? 'Guest reached the lodge window without a host correction'
        : keel
          ? 'Guest captured the first point below the keel without a host correction'
          : 'Touch guest entered the middle vault without a host correction',
    )
    if (process.env.CAPTURE)
      await guest.screenshot({
        path: resolve(
          process.env.CAPTURE,
          glass ? (trestle ? 'loft.jpg' : 'lodge.jpg') : keel ? 'keel.jpg' : 'vault.jpg',
        ),
      })
  }
  if (scoped) {
    await guest.tap('#aim')
    await guest.waitForSelector('#aim[aria-pressed="true"]')
    await guest.waitForSelector('#cross', { state: 'hidden' })
    // Allow the shoulder animation to finish even with a slow software GPU.
    await guest.evaluate(async () => {
      for (let n = 0; n < 12; n++) await new Promise((resolve) => requestAnimationFrame(resolve))
    })
    if (process.env.CAPTURE) await guest.screenshot({ path: resolve(process.env.CAPTURE, 'scope.jpg') })
  }
  async function shootOnce(shots) {
    const old = await guest.evaluate(() => window.lastTrigger ?? 0)
    await guest.tap('#shoot')
    try {
      await guest.waitForFunction((prev) => window.lastTrigger > prev, old)
      await host.waitForFunction((n) => window.stats?.shots > n, shots)
    } catch (error) {
      console.log(
        'Trigger command',
        await guest.evaluate(() => window.lastTrigger ?? 0),
        'Host ack, ready, corrections',
        await host.evaluate(() => [window.lastAck, window.canShoot, window.corrections]),
      )
      throw error
    }
  }
  await shootOnce(0)
  if (glass) {
    for (const page of [host, guest])
      await page.waitForFunction((panes) => window.paneMask === panes && window.shatters === 1, panes)
    console.log('Both screens rendered the broken glass and played one shatter')
  }
  const before = await host.evaluate(() => window.stats)
  assert.equal(before.map, arena)
  if (scoped) {
    assert.equal(before.gun, 6)
    console.log('Host confirmed the guest’s Glacier shot after aiming')
  }
  assert.equal(before.team, 0)
  assert.equal(before.kit, 3)
  console.log('Host confirmed guest shot')
  if (arena === 0) {
    const objective = await host.evaluate(() => window.objective)
    for (const page of [host, guest]) {
      await page.waitForFunction(
        (point) => window.tracked?.x === point.x && window.tracked?.z === point.z,
        objective,
      )
    }
    console.log('Both lab displays tracked the current Relay point and countdown on host and guest')
  }
  if (arena === 11) {
    await Promise.all(
      [host, guest].map((p) => p.waitForFunction(() => Object.values(window.rail).every(Boolean))),
    )
    console.log('Both players rendered the train and arrival signal and started the pass sound')
  }
  await guest.evaluate(() => window.drop())
  await guest.waitForSelector('#retryInfo')
  if (process.env.CAPTURE) await guest.screenshot({ path: resolve(process.env.CAPTURE, 'reconnecting.jpg') })
  await guest.waitForFunction(() => window.joins >= 2 && document.querySelector('#wait').hidden)
  await guest.waitForFunction((ammo) => +document.querySelector('#ammo b').textContent === ammo, before.ammo)
  assert.deepEqual(await host.evaluate(() => window.stats), before)
  console.log('Restored guest after a forced WebRTC disconnect')
  console.log('Refreshing guest')
  await guest.reload()
  await guest.waitForSelector('#acceptInvite')
  assert.match(await guest.textContent('#acceptInvite'), /^Rejoin /)
  await guest.tap('#acceptInvite')
  console.log('Selected rejoin')
  await guest.waitForSelector('#intel:not(:empty)')
  await guest.waitForSelector('#loading', { state: 'hidden' })
  await guest.waitForFunction((ammo) => +document.querySelector('#ammo b').textContent === ammo, before.ammo)
  assert.deepEqual(await host.evaluate(() => window.stats), before)
  if (vault) {
    await guest.waitForFunction(() => document.querySelector('#intel').textContent.includes('Vaults'))
    console.log('Restored the guest below the aqueduct after refresh')
  }
  if (keel) await guest.waitForFunction(() => document.querySelector('#intel').textContent.includes('Keel'))
  if (glass) {
    await guest.waitForFunction((panes) => window.paneMask === panes, panes)
    if (trestle)
      await guest.waitForFunction(() =>
        document.querySelector('#intel').textContent.includes('Dispatch loft'),
      )
    assert.equal(await guest.evaluate(() => window.shatters || 0), 0)
    console.log('Window damage survived refresh without replaying old audio')
  }
  console.log('Arena loaded after refresh')
  await guest.waitForSelector('#menu', { state: 'hidden' })
  // A fast refresh can finish before a slow host has simulated the
  // Glacier's full bolt cycle. Only tap once the weapon is ready.
  await host.waitForFunction(() => window.canShoot)
  await shootOnce(before.shots)
  const after = await host.evaluate(() => window.stats)
  assert.equal(after.id, before.id)
  assert.equal(await guest.evaluate(() => window.readyFrames), 1, 'one ready message after reload')
  assert.equal(after.team, before.team)
  assert.equal(after.life, before.life)
  assert.ok(after.ammo < before.ammo)
  console.log('Same seat and ammo after reload, host accepted another shot')
  if (glass) assert.equal(await guest.evaluate(() => window.shatters || 0), 0)
  await guest.tap('#pause')
  await guest.tap('#leave')
  assert.equal(await guest.evaluate(() => sessionStorage.getItem('rift-rejoin')), null)
  assert.deepEqual(errors, [])
  console.log('Voluntary exit cleared the rejoin ticket')
} finally {
  await Promise.all([browser.close(), phone?.close()])
}
