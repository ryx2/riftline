import * as T from 'three'

const panoramas = ['range', 'quarry_01', 'sunset_jhbcentral', 'kloofendal_38d', 'gqeberha_port']
const floors = ['snow_02', 'sandy_gravel', 'asphalt_02', 'forest_floor', 'concrete_floor_damaged_01']
const embedded = typeof INLINE_ART === 'undefined' ? {} : INLINE_ART
export const assetURL = (file) => embedded[file] || 'assets/' + file
function load(name, color = true, onLoad) {
  const file = name + '.webp'
  const t =
    typeof Image === 'undefined' ? new T.Texture() : new T.TextureLoader().load(assetURL(file), onLoad)
  if (color) t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
// Crossfade the ends of the alpine sky when wrapping it around the arena.
// Keep the horizon continuous in both the background and the reflection probe.
function wrapRange(image) {
  const { width: w, height: h } = image
  const edge = Math.round(w * 0.045)
  const sky = document.createElement('canvas')
  sky.width = w - edge
  sky.height = h
  const ctx = sky.getContext('2d')
  ctx.drawImage(image, 0, 0)
  const fade = ctx.createLinearGradient(0, 0, edge, 0)
  fade.addColorStop(0, 'transparent')
  fade.addColorStop(1, 'black')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, sky.width, h)
  ctx.globalCompositeOperation = 'destination-over'
  ctx.drawImage(image, -sky.width, 0)
  return sky
}

export function landscape(arena, region, mobile, fortress = false) {
  // Prefilter a small copy for reflections instead of the full panorama.
  const reflection = new T.Texture()
  reflection.colorSpace = T.SRGBColorSpace
  reflection.mapping = T.EquirectangularReflectionMapping
  arena.userData.reflection = reflection
  const sky = fortress ? 'kloofendal_38d' : panoramas[region]
  arena.background = load(sky + (mobile ? '_sky_mobile' : '_sky'), true, (t) => {
    if (region === 0) t.image = wrapRange(t.image)
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height)
    reflection.image = c
    reflection.needsUpdate = true
  })
  arena.background.mapping = T.EquirectangularReflectionMapping
  arena.fog = new T.FogExp2([0xc6d8e5, 0xf3c499, 0x9590a2, 0x9da995, 0xadc4df][region], 0.0135)
  arena.userData.surfaces = []
  function surface(name, scale, strength, metalness = 0, wear = false) {
    const mat = new T.MeshStandardMaterial({
      map: load(name + '_Diffuse'),
      normalMap: load(name + '_nor_gl', false),
      normalScale: new T.Vector2(strength, strength),
      roughness: 0.86 - metalness * 0.5,
      metalness,
    })
    // Planar projection keeps texel density consistent across different-sized cover.
    const portFloor = region === 4 && name === floors[4]
    mat.customProgramCacheKey = () => name + scale + wear + portFloor
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 vSite;\n' +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          `
        #include <uv_vertex>
        vSite = (instanceMatrix * vec4(position,1.)).xyz;
        vec3 n = abs(normal);
        vec2 st = n.y>.5 ? vSite.xz : (n.x>.5 ? vSite.zy : vSite.xy);
        vMapUv=vNormalMapUv=st/${scale.toFixed(2)};
      `,
        )
      shader.fragmentShader =
        'varying vec3 vSite;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec3 paint = texture2D(map,vMapUv).rgb;
        float value=dot(paint,vec3(.299,.587,.114));
        ${
          wear
            ? `diffuseColor.rgb *= clamp(.30 + value*4.,.23,1.6);
          diffuseColor.rgb=mix(diffuseColor.rgb,paint,.13);
          diffuseColor.rgb *= .56+.44*smoothstep(.0,.78,vSite.y);`
            : `diffuseColor.rgb *= paint;
           diffuseColor.rgb *= .68+.32*texture2D(map,vMapUv*.27).r;`
        }
      `,
        )
      if (portFloor) {
        // Use the photographed aggregate at two scales for irregular wet patches.
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `
          #include <roughnessmap_fragment>
          float patchValue=texture2D(map,vMapUv*.54+0.29).r*.75+value*.25;
          float damp=1.-smoothstep(.062,.095,patchValue);
          roughnessFactor=mix(.84,.18,damp);
          diffuseColor.rgb*=mix(vec3(1.06,1.12,1.22),vec3(.4,.48,.56),damp);
        `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
          vec3 aggregateNormal=normal;
          #include <normal_fragment_maps>
          normal=normalize(mix(normal,aggregateNormal,damp*.96));
        `,
          )
      }
    }
    arena.userData.surfaces.push(mat)
    return mat
  }
  return {
    floor:
      region === 1
        ? surface('dry_ground_rocks', 5.1, 0.87)
        : surface(floors[region], region === 0 ? 4.2 : 6, 1.2),
    wall: surface('concrete', 4, 0.94, 0, true),
    ...(!fortress && {
      ...(region === 4 && { cargo: surface('rusty_metal_03', 3.5, 0.6, 0.3, true) }),
      wood: surface('wood_planks_grey', 2, 0.75, 0, true),
    }),
    steel: surface('metal_plate_02', 2.2, 0.7, 0.38, true),
  }
}
export function unload(arena) {
  arena.userData.disposeStreet?.()
  arena.userData.disposeMarket?.()
  arena.userData.disposeBags?.()
  arena.userData.disposeSnow?.()
  arena.background.dispose()
  arena.userData.groundContact?.dispose()
  arena.userData.skyLight?.dispose()
  arena.userData.fixtures?.dispose()
  arena.userData.reflection.dispose()
  for (const m of arena.userData.surfaces) {
    m.map?.dispose()
    m.normalMap?.dispose()
    m.dispose()
  }
  arena.traverse((obj) => {
    if (obj.isInstancedMesh) obj.dispose()
    else if (obj.isMesh) {
      obj.geometry.dispose()
      obj.material.map?.dispose()
      obj.material.dispose()
    }
  })
}
