import * as T from 'three'
import { passTime, carriageX, nextExpress } from './express.mjs'

// The three cars occupy the tail of the sign mesh. The mirror sees the
// same moving geometry. No per-frame geometry copies or extra draw calls.
export function railcars(arena, { pos, uv, colors, indices }, material) {
  const first = pos.length / 3
  const offset = (arena.userData.trainX = { value: carriageX(0) })
  const eta = (arena.userData.trainETA = { value: nextExpress(0) })
  arena.userData.express = (remaining) => {
    const seconds = passTime(remaining)
    offset.value = carriageX(seconds)
    eta.value = nextExpress(seconds)
  }
  material.customProgramCacheKey = () => 'express-' + first
  material.onBeforeCompile = (s) => {
    s.uniforms.trainX = offset
    s.uniforms.trainETA = eta
    // Collapse hidden sections inside the opaque tunnel mouths. Otherwise
    // the cars would continue through the apartments behind the track.
    s.vertexShader =
      'uniform float trainX,trainETA; varying vec4 vRail;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vRail=vec4(0.);
      if(gl_VertexID<${first} && uv.x>.6667 && uv.y<.125){
        vMapUv+=vec2(mod(trainETA,7.)/21.,-floor(trainETA/7.)/16.);
      }
      if(gl_VertexID>=${first}){
        transformed.x=clamp(transformed.x+trainX,-21.86,21.86);
        vRail=vec4(transformed,uv.y<.25 && max(color.r,color.b)<1.5?1.:2.);
      }
    `,
      )
    s.fragmentShader =
      'varying vec4 vRail;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(vRail.w>.5){
        float x=vRail.x;
        float y=vRail.y;
        float eyeX=cameraPosition.x;
        float delta=(x-eyeX)*.45+x+.24*y;
        // Strips of city light travel across the enamel and the glass
        // at a different speed from the carriages behind them.
        vec2 p=abs(fract(vec2(delta*.14,delta*.066)-.24)-.5);
        vec2 bands=1.-smoothstep(vec2(0.),vec2(.113,.088),p);
        vec3 glints=vec3(.11,.27,.38)*bands.x+vec3(.44,.18,.051)*bands.y;
        float tunnel=1.-smoothstep(17.5,21.6,abs(x));
        if(vRail.w<1.5){
          float rim=exp(-abs(y-8.98)*6.);
          float trim=.8+.2*sin(y*68.);
          diffuseColor.rgb*=vec3(.23,.27,.37)*(.72+.26*cos(y*7.6)+rim)+glints*1.1;
          diffuseColor.rgb+=glints*.042+rim*vec3(.04,.075,.11);
          if(y<7.1)diffuseColor.rgb*=trim;
        }else{
          diffuseColor.rgb+=glints*.34;
        }
        diffuseColor.rgb*=.16+.84*tunnel;
      }
    `,
      )
  }
  const color = new T.Color()
  // Four atlas strips contain two coach interiors, the destination and
  // a white patch for untextured enamel, trim, and running lights.
  function face(corners, tint, gain = 1, row = 3) {
    const start = pos.length / 3
    color.setHex(tint).multiplyScalar(gain)
    for (let i = 0; i < 4; i++) {
      pos.push(...corners[i])
      uv.push(
        row === 3 ? 1500 / 1536 : (1030 + (i === 1 || i === 2 ? 500 : 0)) / 1536,
        row === 3 ? 32 / 1024 : 1 - (row * 256 + (i < 2 ? 247 : 9)) / 1024,
      )
      colors.push(color.r, color.g, color.b)
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  const ink = 0x111c2b,
    steel = 0x45526a,
    enamel = 0x9baaba,
    teal = 0x159eaa,
    white = 0xffffff
  function panel(x, y, z, w, h, side, tint, gain = 1, row = 3) {
    const u = (side * w) / 2,
      a = y - h / 2,
      b = y + h / 2
    face(
      [
        [x - u, a, z],
        [x + u, a, z],
        [x + u, b, z],
        [x - u, b, z],
      ],
      tint,
      gain,
      row,
    )
  }
  function end(x, y, z, w, h, side, tint, gain = 1, row = 3) {
    const u = (side * w) / 2,
      a = y - h / 2,
      b = y + h / 2
    face(
      [
        [x, a, z + u],
        [x, a, z - u],
        [x, b, z - u],
        [x, b, z + u],
      ],
      tint,
      gain,
      row,
    )
  }
  // The long edges follow a rolled roof and a recessed underframe.
  for (const cx of [-14.35, 0, 14.35]) {
    const l = cx - 7,
      r = cx + 7
    for (const s of [-1, 1]) {
      const section = [
        [0, 5.99],
        [1.17, 5.99],
        [1.17, 6.32],
        [1.45, 6.49],
        [1.49, 6.71],
        [1.49, 8.85],
        [1.42, 9.08],
        [1.22, 9.22],
        [0, 9.22],
      ]
      const paint = [ink, steel, 0x283142, 0x78909e, 0x576d83, enamel, steel, ink]
      for (let i = 0; i < section.length - 1; i++) {
        const [z, y] = section[i],
          [v, h] = section[i + 1]
        const a = s > 0 ? l : r,
          b = s > 0 ? r : l
        face(
          [
            [a, y, z * s],
            [b, y, z * s],
            [b, h, v * s],
            [a, h, v * s],
          ],
          paint[i],
        )
      }
      const side = (u, y, d, w, h, t, g, row) => panel(cx + u, y, d * s, w, h, s, t, g, row)
      side(0, 7.07, 1.498, 14, 0.34, teal)
      side(0, 6.83, 1.499, 14, 0.044, 0xb9f7ff)
      side(0, 8.18, 1.5, 14, 1.07, ink)
      side(0, 8.79, 1.501, 14, 0.046, enamel)
      side(0, 6.63, 1.5, 14, 0.039, ink)
      for (const edge of [-1, 1]) side(edge * 6.77, 7.67, 1.512, 0.046, 2.05, ink)
      for (let j = -5; j <= 5; j++) {
        const door = j % 4 === 0,
          u = j * 1.22
        if (door) {
          side(u, 7.66, 1.509, 1.18, 2.34, ink)
          side(u, 7.66, 1.517, 1.11, 2.28, 0x116779)
          side(u, 8.82, 1.523, 0.24, 0.046, 0xff9938, 2.8)
          for (const e of [-1, 1]) side(u + e * 0.11, 7.36, 1.54, 0.046, 0.216, enamel)
        }
        side(u, 8.17, 1.527, door ? 0.96 : 1.09, 0.83, white, door ? 1.08 : 2.55, (j + 5) % 2)
        side(u, door ? 7.66 : 8.17, 1.534, 0.048, door ? 2.28 : 0.83, ink)
        if (!door) side(u, 8.6, 1.532, 1.02, 0.029, 0xffe3b8, 2.3)
      }
      side(2.43 * s, 7.45, 1.512, 1.66, 0.36, white, 2.7, 2)
      for (const sign of [-1, 1]) {
        side(sign * 4.82, 6.21, 1.2, 2.42, 0.41, ink)
        side(sign * 4.82, 6.31, 1.21, 1.71, 0.074, steel)
      }
      side(0, 9.34, 0.98, 6.54, 0.28, steel)
      for (let n = -5; n <= 5; n++) side(n * 0.56, 9.34, 1, 0.28, 0.16, ink)
      const tip = cx + 7 * s
      end(tip, 7.71, 0, 2.84, 2.79, s, ink)
      end(tip, 6.96, 0, 2.75, 0.94, s, teal)
      end(tip + s * 0.018, 8.11, 0, 2.43, 1.12, s, 0x263b50)
      end(tip + s * 0.034, 7.98, 0, 0.095, 1.61, s, ink)
      if (cx * s > 14) {
        end(tip + s * 0.055, 8.83, 0, 1.77, 0.34, s, white, 3.4, 2)
        for (const t of [-1, 1]) {
          end(tip + s * 0.055, 7.11, t * 0.91, 0.72, 0.32, s, ink)
          end(tip + s * 0.07, 7.11, t * 0.91, 0.56, 0.186, s, s > 0 ? 0xcceeff : 0xff2115, 6)
          side(6.82 * s, 7.11, 1.53, 0.31, 0.142, s > 0 ? white : 0xff2d14, 3.75)
        }
      } else side(7.09 * s, 7.76, 1.33, 0.19, 2.46, ink)
    }
  }
}
