import * as T from 'three'
import { finishTile } from './finishes.mjs'
import { guns } from './catalog.mjs'

// A single plate sheet for the entire inventory. Each mask is projected
// onto the flat part of its receiver, including the moving pistol slide.
let stamps
function plateSheet() {
  if (stamps) return stamps
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 1024, 1024)
  for (const [i, gun] of guns.entries()) {
    ctx.save()
    ctx.translate((i % 4) * 256, Math.floor(i / 4) * 128)
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 38px Arial'
    ctx.fillText(gun.name.toUpperCase(), 15, 53, 225)
    ctx.font = 'bold 22px monospace'
    ctx.fillText('RL / ' + String(100347 + i * 1031), 16, 84)
    ctx.fillRect(16, 95, 214, 3)
    // Etched batch bars
    for (let k = 0; k < 12; k++) ctx.fillRect(174 + k * 5, 65, 1 + ((13 * i + k * k) % 3), 20)
    ctx.restore()
  }
  const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const coverage = new Uint8Array(rgba.length / 4)
  for (let i = 0; i < coverage.length; i++) coverage[i] = rgba[i * 4]
  stamps = new T.DataTexture(coverage, canvas.width, canvas.height, T.RedFormat)
  stamps.generateMipmaps = true
  stamps.magFilter = T.LinearFilter
  stamps.minFilter = T.LinearMipmapLinearFilter
  stamps.needsUpdate = true
  stamps.anisotropy = 4
  return stamps
}

// Center (Z,Y), clear width and left face depth, in model millimeters.
// Kept inside flat panels, away from raised controls and fasteners.
export const panels = [
  [-205, 8, 68, 41.2],
  [-271, -6, 84, 53.4],
  [-225, 8, 104, 43.4],
  [-265, 9, 60, 38.8],
  [-305, 4, 84, 76.6],
  [-229, 10, 104, 49.9],
  [-239, 10, 104, 46.2],
  [-319, -2, 84, 55.6],
  [-245, -6, 84, 53.4],
  [-225, 10, 104, 45.6],
  [-289, 9, 104, 38.8],
  [-145, 10, 104, 84.3],
  [-197, 20, 104, 54.2],
  [-239, 10, 104, 45.3],
  [-199, 8, 68, 41.3],
  [-323, -2, 84, 55.6],
  [-219, 8, 96, 43.4],
  [-197, 9, 48, 38.9],
  [-385, 2, 84, 60],
  [-197, 10, 112, 53.6],
  [-223, 10, 104, 50],
  [-321, -2, 84, 55.5],
  [-319, -4, 84, 55.6],
  [-225, 10, 104, 45.6],
  [-315, 6, 84, 62.1],
  [-249, 10, 68, 41.3],
  [-239, 10, 104, 46.4],
  [-285, 9, 104, 39.6],
]

function plate(index, part) {
  const target = guns[index].type === 'Pistol' ? 'slide' : 'shell'
  const [z, y, w, depth] = panels[index]
  return new T.Vector4(z * 0.001, y * 0.001, 1000 / w, target === part ? depth * 0.001 : -1)
}

// The mesh compressor normalizes each moving part separately. Reconstruct
// its assembled coordinates only for shading so the finish stays the same
// size and follows the part when it moves.
export function receiver(piece, index) {
  const m = new T.MeshStandardMaterial({ vertexColors: true })
  m.customProgramCacheKey = () => 'receiver'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.plateMap = { value: plateSheet() }
    shader.uniforms.plate = { value: plate(index, piece.name) }
    shader.uniforms.wrap = { value: [0, 6, 19, 20].includes(index) ? 1 : 0 }
    shader.uniforms.cell = { value: new T.Vector2(index % 4, Math.floor(index / 4)) }
    shader.uniforms.origin = { value: piece.position }
    shader.uniforms.span = { value: piece.scale }
    shader.uniforms.gritMap = { value: finishTile() }
    shader.uniforms.cavityWeight = { value: piece.name === 'feed' ? 0.62 : 1 }
    const varyings = 'varying vec3 surfacePoint; varying vec3 surfaceNormal; varying vec2 finishType;\n'
    shader.vertexShader =
      varyings +
      `
      attribute vec2 _surface;
      uniform vec3 origin,span;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      surfacePoint = position*span+origin;
      surfaceNormal = normal;
      finishType = _surface;
    `,
      )
    shader.fragmentShader =
      varyings +
      `
      uniform sampler2D gritMap,plateMap;
      uniform vec4 plate;
      uniform vec2 cell;
      uniform float cavityWeight,wrap;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 axis = abs(normalize(surfaceNormal));
      vec3 p = surfacePoint;
      vec2 uv = axis.z>max(axis.x,axis.y) ? p.xy : vec2(p.z,axis.x>axis.y?p.y:p.x);
      float occluded = smoothstep(.015,.84,finishType.x)*cavityWeight;
      float exposed = 1.-occluded;
      float steel = 1.-smoothstep(.11,.4,finishType.y);
      float wood = smoothstep(.63,.88,finishType.y);
      vec4 grit = texture2D(gritMap,uv*11.5);
      vec4 scratches = texture2D(gritMap,uv*4.9+vec2(.29,.41));
      vec4 grime = texture2D(gritMap,uv*2.8);
      float bevel = 1.-smoothstep(.88,.993,max(axis.x,max(axis.y,axis.z)));
      float fleck = smoothstep(.52,.76,grit.r*.55+scratches.r*.45);
      float chips = (grit.g*.33+scratches.g*.21+bevel*(.046+.38*fleck))*exposed;
      // Oiled walnut. Run the long fibers along the stock and wrap them
      // across the top, with finer pores following the same growth rings.
      float crossSection = p.y+p.x*.31+.016*(grime.b-.5)+sin(p.z*11.)*.004;
      float radius = length(vec2(crossSection+.06,p.x*.65));
      float rings = radius*471.+grime.b*3.+.53*sin(p.z*19.);
      float ring = smoothstep(.2,.93,sin(rings));
      float fine = texture2D(gritMap,vec2(p.z*1.8,radius*21.+grime.b*.18)).b;
      float fiber = smoothstep(.36,.64,fine);
      vec3 walnut = vec3(.117,.043,.017)*(.35+ring*.17+fiber*.57+grime.b*.27+grit.r*.34);
      vec3 base = diffuseColor.rgb;
      // Matte dyed polymer, bead-blasted metal and polished wear.
      base *= mix(vec3(.57,.56,.51),vec3(.86,.91,.95),steel);
      float grimeMask = smoothstep(.36,.65,grime.b*.62+scratches.b*.38);
      base *= .24+grit.r*.49+grimeMask*.53+scratches.b*.48;
      chips+=grit.g*.23+scratches.g*.21;
      base = mix(base,walnut,wood);
      vec3 worn = mix(base*1.7,vec3(.37,.34,.29),steel);
      diffuseColor.rgb = mix(base,worn,clamp(chips,0.,.68));
      vec2 tag=(p.zy-plate.xy)*vec2(1.,-2.)*plate.z+.5;
      float bounds=step(max(abs(tag.x-.5),abs(tag.y-.5)),.5);
      vec2 tc=(cell+clamp(tag,.01,.99))*vec2(.25,.125);
      float paint = texture2D(plateMap,tc).r*bounds*step(abs(p.x+plate.w),.0009)*step(.94,-surfaceNormal.x);
      paint *= clamp(.63+grit.r*.68-2.*scratches.g,0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.55,.44),paint*.9);
      // Two overlapping strips of slightly frayed fabric around solid stocks.
      float across=p.z+.19*p.y+.0017*(grit.r-.5);
      float band=wrap*(smoothstep(.077,.078,across)-smoothstep(.152,.153,across));
      float seam=smoothstep(.114,.117,across)-smoothstep(.117,.123,across);
      vec3 tape=vec3(.023,.024,.022)*(.25+.81*grit.a+.63*scratches.r+seam*.53);
      float stripe=smoothstep(.087,.088,across)-smoothstep(.093,.094,across);
      tape=mix(tape,vec3(.59,.35,.09),stripe*grit.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,tape,band);
      diffuseColor.rgb *= 1.-.59*occluded;
      float underRail = (1.-smoothstep(.04,.073,abs(p.x))) * (1.-smoothstep(.0,.06,p.z));
      diffuseColor.rgb *= 1.-.39*underRail*exp(-abs(p.y-.066)*60.);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      float polish = mix(mix(.63,.374,steel)-.14*wood,.8,band);
      roughnessFactor = clamp(polish + .27*(grime.b-.5)+.33*(grit.r-.5) + .17*occluded - chips*.29, .21,.93);
    `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
      #include <metalnessmap_fragment>
      metalnessFactor = steel*(.53+.26*chips)*(1.-paint)*(1.-band);
    `,
        )
        .replace(
          '#include <lights_fragment_end>',
          `
      #include <lights_fragment_end>
      reflectedLight.indirectSpecular *= 1.-.75*occluded;
      reflectedLight.directSpecular *= 1.-.55*occluded;
    `,
        )
  }
  return m
}
