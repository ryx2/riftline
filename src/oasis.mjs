import * as T from 'three'
import { surface } from './firs.mjs'

const tau = Math.PI * 2

// Both belts share a texture and draw call. Modulate their radii and
// ridgelines independently. The terrain shifts against the far silhouette
// as players cross the arena. Keep even the far edge inside the camera.
export function escarpment(root, map, phase) {
  const material = new T.ShaderMaterial({
    uniforms: { rangeMap: { value: map } },
    side: T.DoubleSide,
    toneMapped: false,
    vertexShader: `
      varying vec2 site;
      varying float haze;
      void main(){
        site=uv;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        haze=color.r + (length(eye.xyz)-color.g)*.002;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 site;
      varying float haze;
      uniform sampler2D rangeMap;
      void main(){
        vec4 rock=texture2D(rangeMap,site);
        if(rock.a<.5)discard;
        float air=clamp(haze+.26*(1.-site.y),.0,.91);
        vec3 dust=mix(vec3(.76,.635,.49),vec3(.58,.652,.725),smoothstep(.18,.78,site.y));
        vec3 cliff=rock.rgb*vec3(.85,.82,.85);
        gl_FragColor=vec4(mix(cliff,dust,air),1.);
        #include <colorspace_fragment>
      }`,
    vertexColors: true,
  })
  const ranges = surface(root, material)
  const steps = 144
  for (let far = 0; far < 2; far++) {
    const radius = far ? 105 : 69
    const tint = new T.Color().setRGB(far ? 0.43 : 0.14, radius, 0)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const a = t * tau + phase + far * 2.4
      const d = radius + 4 * Math.cos(7 * a) + 3 * Math.sin(13 * a + far)
      const height = (far ? 65 : 39) + 6 * Math.cos(5 * a + far) + 3 * Math.sin(11 * a + phase)
      // Mirror at the ends of the photograph to keep the seam continuous.
      const u = t * (far ? 4 : 6) + 0.032 * Math.sin(a * 8)
      for (let row = 0; row <= 2; row++) {
        const reach = d + (row - 1) * 4
        const k = ranges.vertex(
          Math.sin(a) * reach,
          -6 + height * (row * 0.5),
          -Math.cos(a) * reach,
          u,
          row * 0.5,
          1,
          tint,
        )
        if (i && row) ranges.quad(k - 4, k - 1, k, k - 3)
      }
    }
  }
  const hills = ranges.finish()
  map.wrapS = T.MirroredRepeatWrapping
  map.wrapT = T.ClampToEdgeWrapping
  hills.renderOrder = 990
  hills.receiveShadow = hills.castShadow = false
  hills.name = 'desert ridges'
  root.userData.range = map
}

function palmLeaves(root, map) {
  const m = new T.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.41, side: T.DoubleSide })
  const clock = { value: 0 }
  root.userData.flags ??= []
  root.userData.flags.push(clock)
  m.customProgramCacheKey = () => 'palm-leaf'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = clock
    shader.vertexShader =
      'uniform float breeze;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float gust=sin(dot(position.xz,vec2(.59,.37))-breeze*1.85);
      float bow=uv.y*uv.y;
      transformed.x+=bow*(.119*gust+.019*sin(breeze*4.2+position.z));
      transformed.y+=bow*(.053*gust+.032*sin(breeze*2.71+position.x*1.6));
    `,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      // Irregular splits between the leaflets, fading before they turn
      // into pixel noise. Leave a continuous strip along the midrib.
      float xLeaf=abs(vMapUv.x-.5);
      float rib=(vMapUv.y-xLeaf*.44)*23.+vMapUv.x*1.37;
      float tear=smoothstep(.28,.48,abs(fract(rib)-.5))*smoothstep(.03,.39,xLeaf);
      diffuseColor.a*=1.-tear*(1.-smoothstep(.2,.95,fwidth(rib)));
      float dusty=dot(diffuseColor.rgb,vec3(.21,.72,.07));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dusty*.94,dusty,dusty*.91),.36);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.32,.31,.24);
    `,
    )
  }
  return m
}

// A curved trunk supports a crown of pinnate leaves. Younger fronds stand
// upright. Older ones lose color and bend back down along the trunk.
export function palms(root, { frond, bark }, mobile, seed) {
  const trunks = surface(root, new T.MeshLambertMaterial({ map: bark, vertexColors: true }))
  const leaves = surface(root, palmLeaves(root, frond))
  const angles = mobile ? 9 : 13
  const levels = mobile ? 12 : 21
  function plant(x, z, height, spread, azimuth) {
    // Keep the footprint and silhouette stable across quality tiers.
    let state = ++seed * 733
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647
    const radius = 0.139 + random() * 0.076
    const drift = 0.079 + random() * 0.144
    const age = random()
    const bend = random() * 1.6 - 0.8
    const dx = Math.cos(azimuth) * height * drift
    const dz = Math.sin(azimuth) * height * drift
    const tone = new T.Color(0xe7d6b8)
    for (let row = 0; row <= levels; row++) {
      const t = row / levels
      const y = height * t
      const lean = t * (2 - t) + bend * t * (1 - t)
      const r = radius * (1 + 0.57 * Math.exp(-t * 16) + 0.6 * t ** 8 + random() * 0.13)
      for (let i = 0; i <= angles; i++) {
        const a = azimuth + (i * tau) / angles + 0.1 * Math.sin(y * 3)
        const k = trunks.vertex(
          x + dx * lean + r * Math.sin(a),
          y - 0.065,
          z + dz * lean + r * Math.cos(a),
          i / angles,
          y * 0.68,
          0.52 + 0.58 * Math.min(1, t * 6),
          tone,
        )
        if (i && row) trunks.quad(k - angles - 2, k - angles - 1, k, k - 1)
      }
    }
    const count = mobile ? 26 : 36
    const steps = mobile ? 5 : 8
    for (let i = 0; i < count; i++) {
      const t = (i + random() * 0.48) / count
      const angle = azimuth + i * 2.399963 + random() * 0.22
      const sx = Math.sin(angle),
        sz = Math.cos(angle)
      const length = spread * (0.68 + random() * 0.49) * (1 - 0.52 * t ** 5)
      const pitch = 1.47 - t * 1.88 + random() * 0.43
      const curl = 1.05 + random() * 0.57 + age * 0.31
      const tilt = (random() - 0.5) * 1.3
      const tint = new T.Color(t > 0.79 + age * 0.11 ? 0xad7046 : random() > 0.45 ? 0xc4d8bb : 0xbac9ca)
      const width = length * (0.118 + random() * 0.046)
      for (let section = 0; section <= steps; section++) {
        const u = section / steps
        // Integrate a rotating tangent along a circular arc.
        const tip = pitch - curl * u
        const radial = ((Math.sin(pitch) - Math.sin(tip)) * length) / curl
        const rise = ((Math.cos(tip) - Math.cos(pitch)) * length) / curl
        for (let j = -1; j <= 1; j++) {
          const side = width * j
          const drop = -Math.abs(side) * 0.48 + tilt * side
          const reach = radial + 0.06 - Math.sin(tip) * drop
          const k = leaves.vertex(
            x + dx + sx * reach + sz * side,
            height - 0.43 * t + rise + Math.cos(tip) * drop,
            z + dz + sz * reach - sx * side,
            (j + 1) / 2,
            u,
            0.48 + 0.75 * u,
            tint,
          )
          if (section && j >= 0) leaves.quad(k - 4, k - 1, k, k - 3)
        }
      }
    }
  }
  plant.finish = () => {
    trunks.finish().name = 'palm bark'
    leaves.finish().name = 'palm fronds'
  }
  return plant
}
