import * as T from 'three'
import { panels } from './market-art.mjs'
import { target, PERIOD } from './relay.mjs'

// Six static tiles share a single draw. The radar projects the same
// footprint as the HUD. Only the public Relay point is highlighted.
function equipment(c, blocks) {
  let seed = 127
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const text = (x, y, label, size, tint = '#d1effb') => {
    c.fillStyle = tint
    c.font = 'bold ' + size + 'px monospace'
    c.fillText(label, x, y)
  }
  for (let tile = 0; tile < 6; tile++) {
    c.save()
    c.translate((tile % 2) * 512, Math.floor(tile / 2) * 352)
    rect(0, 0, 512, 352, '#06121c')
    if (tile >= 3) {
      for (let i = 0; i < 11; i++) {
        const y = 4 + i * 31
        rect(12, y, 488, 30, '#283643')
        rect(14, y, 484, 1, '#6c7880')
        rect(74, y + 5, 362, 21, '#0a121c')
        for (let j = 0; j < 13; j++) {
          const x = 80 + j * 27
          rect(x, y + 6, 23, 13, '#51606a')
          rect(x + 2, y + 8, 18, 10, '#030913')
          if (noise() > 0.25) rect(x + 3, y + 21, 9, 3, noise() > 0.35 ? '#51fbed' : '#ffac33')
        }
        for (const x of [28, 451]) {
          rect(x, y + 6, 31, 17, '#090d12')
          rect(x + 4, y + 8, 24, 13, '#6a7c86')
        }
      }
      // Patch leads loop between populated ports. Draw the shadow first,
      // then the jacket, catches and labels on the plug.
      for (let i = 0; i < [6, 2, 9][tile - 3]; i++) {
        const row = Math.floor(noise() * 7)
        const x = 89 + 27 * Math.floor(noise() * 13),
          y = 16 + row * 31
        const u = 89 + 27 * Math.floor(noise() * 13),
          v = y + 31 * (1 + Math.floor(noise() * 2))
        const edge = i % 2 ? 45 : 453
        for (const [weight, tint, dx] of [
          [10, '#0107149c', 6],
          [7, ['#c69044', '#224876', '#1f6861', '#6a7880'][i % 4], 0],
          [1.5, '#ffffff50', -2],
        ]) {
          c.beginPath()
          c.moveTo(x + dx, y)
          c.bezierCurveTo(edge + dx, y + 71, edge + dx, v + 30, u + dx, v)
          c.lineWidth = weight
          c.strokeStyle = tint
          c.stroke()
        }
        rect(x - 6, y - 4, 12, 7, '#838c95')
        rect(u - 6, v - 4, 12, 7, '#838c95')
      }
      c.restore()
      continue
    }
    const ink = tile === 2 ? '#ffa456' : '#58def2'
    const titles = ['SUMMIT   /   SITE PLAN', 'ARRAY   /   SIGNAL', 'OPS   /   AIR SURVEY']
    rect(0, 0, 512, 55, '#163344')
    rect(22, 14, 8, 24, ink)
    text(48, 37, titles[tile], 24)
    text(410, 34, 'ONLINE', 18, ink)
    for (let i = 0; i < 14; i++) rect(31 + i * 23, 75, 1, 245, '#173342')
    for (let i = 0; i < 11; i++) rect(31, 79 + i * 23, 300, 1, '#173342')
    if (tile === 0) {
      for (const b of blocks)
        if (!b.base) rect(180 + 6.5 * b.l, 196 + 6.5 * b.t, b.w * 6.5, b.d * 6.5, '#579190')
      for (const r of [39, 81, 114]) {
        c.beginPath()
        c.arc(180, 196, r, 0, Math.PI * 2)
        c.strokeStyle = '#72e2de9e'
        c.lineWidth = 1.2
        c.stroke()
      }
    } else {
      for (let j = 0; j < 17; j++) {
        c.beginPath()
        for (let i = 0; i < 272; i++) {
          const center = 134 + 20 * Math.sin(j * 0.4)
          const peak =
            tile === 1 ? 75 * Math.exp(-((i - center) ** 2) / 86) : 72 * Math.exp(-((i - center) ** 2) / 2317)
          const ridge = 4 * Math.sin(i * 0.08 + j * 0.42) + noise() * (tile === 1 ? 12 : 4)
          c.lineTo(44 + i, j * 9 + 162 - peak - ridge)
        }
        c.strokeStyle = ink
        c.lineWidth = 1.52
        c.stroke()
      }
    }
    for (let j = 0; j < 4; j++) {
      const y = 76 + 64 * j
      text(355, y + 15, ['ALT 3460 M', 'AZ  128.9', 'RX  / 07', 'LINK  A4'][j], 18)
      for (let i = 0; i < 20; i++)
        rect(355 + i * 6.4, y + 26, 4.5, 6 + noise() * 12, noise() > 0.22 ? ink : '#2c525c')
    }
    c.restore()
  }
}

export function consoles(root, texture, blocks) {
  const map = texture(1024, 1056, (c) => equipment(c, blocks))
  const screen = panels(root, null, map, 2, 3)
  const status = { value: new T.Vector4() }
  root.userData.consoleUpdate = (g) => {
    const point = g.relay && target(g.relay)
    status.value.set(-g.time, point?.x ?? 0, point?.z ?? 0, point ? g.relay.remaining / PERIOD : -1)
  }
  function animate(scene, mesh, material) {
    material.onBeforeCompile = (s) => {
      s.uniforms.signal = status
      s.fragmentShader =
        'uniform vec4 signal;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        if(vMapUv.x<.5 && vMapUv.y>2./3.){
          vec2 p=(vec2(vMapUv.x,1.-vMapUv.y)*vec2(1024.,1056.)-vec2(180.,196.))/6.5;
          float a=signal.x*.97;
          vec2 beam=vec2(sin(a),cos(a));
          float sweep=dot(beam,p)/max(.01,length(p));
          float inside=1.-smoothstep(17.,17.5,length(p));
          diffuseColor.rgb+=vec3(.02,.55,.42)*pow(max(0.,sweep),58.)*inside;
          if(signal.w>=0.){
            float angle=fract(atan(p.x,-p.y+.0001)*.15915494+1.);
            float countdown=1.-smoothstep(.14,.36,abs(length(p)-17.5));
            if(angle<signal.w)diffuseColor.rgb+=vec3(.95,.4,.05)*countdown;
            float radius=length(p-signal.yz);
            float ring=1.-smoothstep(.17,.46,abs(radius-2.8));
            float dotAlpha=1.-smoothstep(.75,1.31,radius);
            diffuseColor.rgb+=vec3(1.,.39,.023)*(ring+dotAlpha)*(.95+.35*sin(signal.x*5.));
          }
        }
      `,
        )
    }
  }
  const add = (...args) => screen(...args)
  add.finish = () => screen.finish(animate)
  return add
}
