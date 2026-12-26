import { patina } from './patina.mjs'
import * as T from 'three'

export const panoramas = ['range', 'quarry_01', 'sunset_jhbcentral', 'kloofendal_38d', 'gqeberha_port']
const floors = ['snow_02', 'sandy_gravel', 'asphalt_02', 'forest_floor', 'concrete_floor_damaged_01']
const embedded = typeof INLINE_ART === 'undefined' ? {} : INLINE_ART
export const assetURL = (file) => embedded[file] || 'assets/' + file
function load(loader, name, color = true, onLoad) {
  const file = name + '.webp'
  const t = loader ? loader.load(assetURL(file), onLoad) : new T.Texture()
  if (color) t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
// Crossfade the ends of the alpine sky when wrapping it around the arena.
// Keep the horizon continuous in both the background and the reflection probe.
export function wrapRange(image) {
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
  // Environment lighting changes the shader variant, so include the sky and
  // surface images in startup along with the geometry and baked lighting.
  const manager = new T.LoadingManager()
  const loader = typeof Image === 'undefined' ? null : new T.TextureLoader(manager)
  if (loader)
    arena.userData.texturesReady = new Promise((resolve) => {
      manager.onLoad = resolve
    })
  if (fortress)
    arena.userData.plaster = {
      paint: load(loader, 'plaster_diff'),
      relief: load(loader, 'plaster_nor_gl', false),
    }
  const sky = fortress ? 'kloofendal_38d' : panoramas[region]
  // Only the visible sky needs the large panorama. The reflection atlas
  // is filtered offline and reused at all material roughness levels.
  const probe = load(loader, sky + '_probe')
  probe.mapping = T.CubeUVReflectionMapping
  probe.wrapS = probe.wrapT = T.ClampToEdgeWrapping
  probe.minFilter = T.LinearFilter
  probe.anisotropy = 1
  probe.generateMipmaps = false
  arena.userData.reflection = probe
  arena.background = load(loader, sky + (mobile ? '_sky_mobile' : '_sky'), true, (t) => {
    if (region === 0) t.image = wrapRange(t.image)
  })
  arena.background.wrapT = T.ClampToEdgeWrapping
  arena.background.anisotropy = 1
  arena.background.generateMipmaps = false
  arena.background.minFilter = T.LinearFilter
  arena.fog = new T.FogExp2([0xc6d8e5, 0xf3c499, 0x9590a2, 0x9da995, 0xadc4df][region], 0.0135)
  arena.userData.surfaces = []
  function surface(name, scale, strength, metalness = 0, wear = false) {
    const mat = new T.MeshStandardMaterial({
      map: load(loader, name + '_Diffuse'),
      normalMap: load(loader, name + '_nor_gl', false),
      normalScale: new T.Vector2(strength, strength),
      roughness: 0.86 - metalness * 0.5,
      metalness,
    })
    // Planar projection keeps texel density consistent across different-sized cover.
    const portFloor = region === 4 && name === floors[4]
    mat.userData.siteWear = wear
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
        // Project in the face's own frame. Rotating a beam by ninety
        // degrees must not collapse a whole side to one texel.
        mat3 axes=mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));
        vec3 scaled=vSite*axes;
        vec2 st=n.y>.5?scaled.xz:(n.x>.5?scaled.zy:scaled.xy);
        // Surface projection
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
      if (wear) patina(shader, name, scale)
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
    ...(region === 1 && {
      range: load(loader, 'escarpment'),
      frond: load(loader, 'date-palm'),
      bark: load(loader, 'palm-bark'),
    }),
    floor:
      region === 1
        ? surface('dry_ground_rocks', 5.1, 0.87)
        : surface(floors[region], region === 0 ? 4.2 : 6, 1.2),
    wall: surface('concrete', 4, 0.94, 0, true),
    ...(region === 4 && { cargo: surface('rusty_metal_03', 3.5, 0.6, 0.3, true) }),
    wood: surface('wood_planks_grey', 2, 0.75, 0, true),
    steel: surface('metal_plate_02', 2.2, 0.7, 0.38, true),
  }
}
export function unload(arena) {
  arena.userData.disposeStreet?.()
  arena.userData.disposeLab?.()
  arena.userData.disposeMarket?.()
  arena.userData.disposeBags?.()
  arena.userData.disposeSnow?.()
  arena.userData.disposeDust?.()
  arena.userData.disposeAir?.()
  arena.userData.range?.dispose()
  arena.userData.plaster?.paint.dispose()
  arena.userData.plaster?.relief.dispose()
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

// One triangle at the far plane. Opaque scenery rejects covered pixels,
// and the GPU never has to allocate or draw six full-resolution sky faces.
export function panorama(scene) {
  const uniforms = {
    sky: { value: null },
    turn: { value: new T.Vector2() },
    city: { value: false },
    brightness: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec3 ray;
      uniform vec2 turn;
      void main(){
        gl_Position=vec4(position.xy,1.,1.);
        vec3 eye=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
        ray=eye*mat3(viewMatrix);
        ray.xz=mat2(turn.x,turn.y,-turn.y,turn.x)*ray.xz;
      }`,
    fragmentShader: `
      #include <common>
      varying vec3 ray;
      uniform sampler2D sky;
      uniform float brightness;
      uniform bool city;
      void main(){
        vec2 st=equirectUv(normalize(ray));
        // The photographed city starts at 0.704. Only sample clouds over
        // the modeled district or a stationary tower peeks through our roofs.
        float low=city?1.-smoothstep(.53,.78,st.y):0.;
        if(city)st.y=.71+.58*max(0.,st.y-.5);
        vec3 skyLight=texture2D(sky,st).rgb*brightness;
        gl_FragColor=vec4(skyLight+low*vec3(.042,.034,.055),1.);
        #include <colorspace_fragment>
      }`,
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 1000
  scene.add(mesh)
  return (texture, city = false) => {
    uniforms.city.value = city
    uniforms.sky.value = texture
    const angle = scene.backgroundRotation.y
    uniforms.turn.value.set(Math.cos(angle), Math.sin(angle))
    uniforms.brightness.value = scene.backgroundIntensity
  }
}
