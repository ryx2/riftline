import { footSpray } from './foot-spray.mjs'
import { streetPlayers } from './street-players.mjs'
import { ripples, shower } from './rain.mjs'
import * as T from 'three'

// Reflect only shop windows, light sources and coarse occluders. The full world,
// shadow map, particles and player models are never drawn a second time.
export function wetStreet(arena, floor, mobile, texture, index, blocks) {
  const mirror = new T.Scene()
  arena.userData.spray = footSpray(arena, mobile)
  const actors = streetPlayers(mirror)
  arena.userData.reflectPlayer = actors.add
  mirror.scale.y = -1
  mirror.background = new T.Color(0x080e1b)
  mirror.fog = new T.FogExp2(0x10172a, 0.028)
  const target = new T.WebGLRenderTarget(mobile ? 320 : 640, mobile ? 180 : 360, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const viewport = new T.Vector2()
  const time = { value: 0 }
  const rainMap = shower(arena, blocks, index, mobile, time, viewport)
  const ground = texture(768, 768, (ctx) => {
    ctx.fillStyle = '#090f20'
    ctx.fillRect(0, 0, 768, 768)
  })
  const context = ground.image.getContext('2d')
  function glow(x, z, r, color) {
    const u = (x + 24) * 16,
      v = (24 - z) * 16
    context.globalCompositeOperation = 'lighter'
    const ramp = context.createRadialGradient(u, v, 0, u, v, r * 16)
    ramp.addColorStop(0, color + 'bd')
    ramp.addColorStop(0.46, color + '56')
    ramp.addColorStop(1, color + '00')
    context.fillStyle = ramp
    context.fillRect(u - r * 16, v - r * 16, r * 32, r * 32)
  }
  function contact({ x, z, w, d }) {
    context.globalCompositeOperation = 'source-over'
    for (let i = 1; i <= 6; i++) {
      context.fillStyle = 'rgba(0,0,0,.18)'
      context.fillRect((x + 24 - w / 2) * 16 - i, (24 - z - d / 2) * 16 - i, w * 16 + 2 * i, d * 16 + 2 * i)
    }
  }
  const before = floor.onBeforeCompile
  floor.customProgramCacheKey = () => 'wet-street' + index
  floor.roughness = 0.55
  floor.onBeforeCompile = (shader) => {
    before(shader)
    Object.assign(shader.uniforms, {
      rainTime: time,
      rainMap: { value: rainMap },
      streetImage: { value: target.texture },
      screenSize: { value: viewport },
      spill: { value: ground },
    })
    shader.fragmentShader =
      'uniform float rainTime;uniform sampler2D streetImage,spill,rainMap;uniform vec2 screenSize;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 streetUV=gl_FragCoord.xy/screenSize;
      vec2 bumps=texture2D(normalMap,vNormalMapUv).xy-.5;
      vec3 puddle=texture2D(map,vMapUv*.36).rgb;
      float water=1.-smoothstep(.016,.081,puddle.r);
      float grain=clamp(length(bumps)*6.,0.,1.);
      vec2 offset=bumps*vec2(.055,.23)*(1.25-water*.84);
      ${ripples}
      vec4 surface=texture2D(streetImage,clamp(streetUV+offset,.001,.999),-.85);
      vec3 reflected=surface.rgb;
      float body=1.-surface.a;
      vec3 spillLight=texture2D(spill,vSite.xz/48.+.5).rgb;
      // Measure grazing angle against the road, independent of camera tilt.
      float fresnel=pow(1.-abs(normalize(cameraPosition-vSite).y),2.);
      float spec=(.14+.78*fresnel)*(.28+.60*water)*(1.-.43*grain);
      outgoingLight=outgoingLight*.72+reflected*spec+spillLight*(.07+diffuseColor.r*3.);
      // A reflected player blocks some of the lamp spill. Keep the
      // original rain distortion and local puddle reflectivity.
      outgoingLight*=1.-body*(.31+.41*water);
      outgoingLight+=body*reflected*(.13+.245*water)*(1.-.49*grain);
      // Let the outward edge of a wave catch a narrow strip of sky.
      // Fade before the ring becomes subpixel and flickers down the lane.
      float glint=max(0.,ripple)*life*water*(1.-smoothstep(3.,7.,length(vViewPosition)));
      outgoingLight+=glint*(vec3(.036,.06,.087)+spillLight*.27);
      vec2 lane=abs(vSite.xz);
      float stripe=1.-smoothstep(.032,.058,abs(lane.y-2.72));
      float dash=(1.-smoothstep(.030,.06,lane.y))*(1.-step(.57,fract(vSite.x*.25)));
      float zebra=(1.-smoothstep(.21,.24,abs(fract(vSite.x*.98)-.5)))*(1.-step(2.58,lane.y))*(1.-step(1.82,abs(lane.x-9.5)));
      float marking=${index === 13 ? 'max(stripe,max(dash,zebra))' : index === 12 ? 'stripe*.55' : 'max(stripe,dash)'};
      outgoingLight+=marking*(.18+diffuseColor.r)*smoothstep(.005,.063,puddle.r)*vec3(.89,.77,.55);
      #include <opaque_fragment>
    `,
      )
  }
  arena.userData.reflect = (renderer, camera, dt) => {
    arena.userData.spray.advance(dt)
    actors.flush()
    time.value += dt
    if (!renderer.setRenderTarget) return
    renderer.getDrawingBufferSize(viewport)
    const current = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(mirror, camera)
    renderer.setRenderTarget(current)
  }
  arena.userData.disposeStreet = () => {
    actors.dispose()
    delete arena.userData.reflectPlayer
    target.dispose()
    ground.dispose()
    rainMap.dispose()
    mirror.traverse((node) => {
      if (node.isInstancedMesh) node.dispose()
    })
  }
  return { mirror, glow, contact }
}
