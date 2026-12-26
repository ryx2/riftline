import { stageFloor, stageUniforms } from './afterglow.mjs'
import { footSpray } from './foot-spray.mjs'
import { streetPlayers } from './street-players.mjs'
import { ripples, shower } from './rain.mjs'
import * as T from 'three'

// Reflect only shop windows, light sources and coarse occluders. The full world,
// shadow map, particles and player models are never drawn a second time.
export function wetStreet(arena, floor, mobile, texture, index, blocks) {
  const mirror = new T.Scene()
  const room = blocks.find((b) => b.type === 'disco' || b.type === 'hall' || b.type === 'festivalRoof')
  arena.userData.spray = footSpray(arena, mobile, room)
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
  const streetImage = (arena.userData.streetImage = { value: target.texture })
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
  const interior = room
    ? `
      // Replace lane paint with dry tiles under the roof. Use world-space
      // grout and derivative filtering to keep the seams stable at distance.
      vec2 local=vSite.xz-vec2(${room.x.toFixed(2)},${room.z.toFixed(2)});
      vec2 extent=vec2(${(room.w / 2).toFixed(2)},${(room.d / 2).toFixed(2)});
      vec2 tile=local*${index === 14 ? '1.25' : '1.65'};
      vec2 distEdge=abs(fract(tile+.5)-.5);
      vec2 joint=1.-smoothstep(vec2(.005),vec2(.012)+fwidth(tile)*.69,distEdge);
      if(all(lessThan(abs(local),extent))){
        float panel=fract(sin(dot(floor(tile),vec2(78.2,21.5)))*1723.);
        float seam=max(joint.x,joint.y);
        outgoingLight=(outgoingLight*.42+spillLight*.054+reflected*.22+vec3(.035,.045,.061))*(.85+panel*.25-seam*.43);
        ${
          index === 14
            ? `
         ${stageFloor}
         float halo=abs(length(local)-2.55);
         // During capture the Relay perimeter replaces the house ring.
         if(clubControl.w<0.)outgoingLight+=vec3(.41,.018,.14)*exp(-halo*7.)+vec3(.78,.034,.21)*(1.-smoothstep(.018,.049,halo));
        `
            : index === 12
              ? `
         // An eight-petal brass inlay on the sheltered flagstones.
         outgoingLight*=vec3(.60,.51,.46);
         float r=length(local);
         float petal=abs(cos(4.*atan(local.y,local.x+.0001)));
         float groove=min(abs(r-1.82),abs(r-1.69));
         groove=min(groove,min(abs(r-.35),abs(r-.4-1.12*petal)));
         float inlay=1.-smoothstep(.015,.027+fwidth(groove),groove);
         outgoingLight=mix(outgoingLight,vec3(.78,.38,.085)*(.4+spillLight.r*.46),inlay*.8);
        `
              : `
         float hazard=(1.-smoothstep(.072,.104,abs(abs(local.y)-3.35)))*step(.5,fract((local.x+local.y)*2.8));
         outgoingLight=mix(outgoingLight,vec3(.47,.23,.043),hazard*.8);
        `
        }
      }
    `
    : ''
  floor.customProgramCacheKey = () => 'wet-street' + index + index
  floor.roughness = 0.55
  floor.onBeforeCompile = (shader) => {
    before(shader)
    Object.assign(shader.uniforms, {
      rainTime: time,
      rainMap: { value: rainMap },
      streetImage,
      screenSize: { value: viewport },
      spill: { value: ground },
    })
    if (index === 11) shader.uniforms.trainX = arena.userData.trainX
    if (arena.userData.stage)
      Object.assign(shader.uniforms, arena.userData.stage.uniforms, {
        clubControl: arena.userData.stage.control,
      })
    shader.fragmentShader =
      (index === 14 ? stageUniforms : index === 11 ? 'uniform float trainX;\n' : '') +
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
      ${interior}
      ${room ? 'else' : ''} {
        outgoingLight+=marking*(.18+diffuseColor.r)*smoothstep(.005,.063,puddle.r)*vec3(.89,.77,.55);
      }
      ${
        index === 11
          ? `
        // Sweep reflected headlamps over wet pavement beside the viaduct.
        vec2 fromLamp=vec2(vSite.x-trainX-23.,lane.y-3.5);
        vec2 falloff=fromLamp*vec2(.22,.52);
        float beam=max(0.,1.-dot(falloff,falloff));
        outgoingLight+=vec3(.13,.22,.28)*beam*beam*(1.-grain*.51);
      `
          : ''
      }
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
