import * as T from 'three'

// One tile for every gun and glove. Mip levels keep the tiny scratches and weave
// from turning into moving noise as the inspection model rotates.
let tile
export function finishTile() {
  if (tile) return tile
  const size = 512
  const data = new Uint8ClampedArray(size * size * 4)
  let seed = 777
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const layers = [4, 8, 16, 32, 64, 128].map((n) => {
    const pixels = Float32Array.from({ length: n * n }, random)
    const get = (x, y) => pixels[(x % n) + n * (y % n)]
    return (i, j) => {
      const x = (i * n) / size,
        y = (j * n) / size
      const a = Math.floor(x),
        b = Math.floor(y)
      const dx = x - a,
        dy = y - b
      return (
        (1 - dy) * ((1 - dx) * get(a, b) + dx * get(a + 1, b)) +
        dy * ((1 - dx) * get(a, b + 1) + dx * get(a + 1, b + 1))
      )
    }
  })
  const pixel = (x, y) => 4 * ((x & 511) + (y & 511) * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = pixel(x, y)
      const grain = random()
      const clouds =
        0.34 * layers[0](x, y) +
        0.26 * layers[1](x, y) +
        0.18 * layers[2](x, y) +
        0.11 * layers[3](x, y) +
        0.07 * layers[4](x, y) +
        0.04 * layers[5](x, y)
      data[i] = 255 * (0.43 * grain + 0.32 * layers[5](x, y) + 0.25 * layers[3](x, y))
      data[i + 1] = random() > 0.997 ? 190 : 0
      data[i + 2] = 255 * clouds
      const rib = x % 4 < 2 !== y % 4 < 2
      data[i + 3] = (rib ? 160 : 87) + (grain - 0.5) * 120
    }
  for (let n = 0; n < 620; n++) {
    const x = random() * size,
      y = random() * size,
      a = random() * Math.PI
    const l = 2 + random() ** 4 * 96
    const amount = 40 + random() * 180
    for (let t = 0; t < l; t += 0.7) {
      const i = pixel(Math.round(x + Math.cos(a) * t), Math.round(y + Math.sin(a) * t))
      data[i + 1] = amount * (0.45 + random() * 0.55) * Math.sin((Math.PI * t) / l)
    }
  }
  tile = new T.DataTexture(new Uint8Array(data.buffer), size, size)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.generateMipmaps = true
  tile.magFilter = T.LinearFilter
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.needsUpdate = true
  return tile
}

export function finish(fabric = false) {
  const m = new T.MeshStandardMaterial({ metalness: fabric ? 0 : 0.61, roughness: fabric ? 0.89 : 0.47 })
  m.customProgramCacheKey = () => (fabric ? 'field-kit' : 'anodized')
  m.onBeforeCompile = (shader) => {
    shader.uniforms.finishMap = { value: finishTile() }
    const common = 'varying vec3 vFinish; varying vec3 vAxis;\n'
    shader.vertexShader =
      common +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vFinish=(instanceMatrix*vec4(position,1.)).xyz;
      #else
        vFinish=position*.62;
      #endif
      vAxis=normal;
    `,
      )
    shader.fragmentShader =
      common +
      'uniform sampler2D finishMap;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 axis=abs(normalize(vAxis));
      vec2 st=axis.y>max(axis.x,axis.z)?vFinish.xz:(axis.x>axis.z?vFinish.zy:vFinish.xy);
      vec4 wear=texture2D(finishMap,st*2.7);
      vec4 grain=texture2D(finishMap,st*5.2);
      ${
        fabric
          ? `
        float pattern=texture2D(finishMap,st*3.4).b;
        float camo=mix(.42,1.34,smoothstep(.4,.44,pattern))*mix(1.,.54,smoothstep(.55,.59,pattern));
        diffuseColor.rgb*=mix(1.,camo,step(.052,diffuseColor.g));
        diffuseColor.rgb*=.49+.84*grain.a+.24*wear.r;
        diffuseColor.rgb+=.011*pow(wear.r,3.);
      `
          : `
        float bevel=1.-smoothstep(.945,.999,max(axis.x,max(axis.y,axis.z)));
        float chip=smoothstep(.51,.82,wear.r*.64+grain.r*.36);
        float abrasion=clamp(wear.g*.48+grain.g*.23+bevel*(.045+.48*chip),0.,.8);
        diffuseColor.rgb*=.43+.55*grain.r+.6*wear.b;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.41,.37),abrasion);
        // Ambient contact under the sight mount and the handguard rail.
        float slot = 1.-smoothstep(.064,.092,vFinish.y);
        diffuseColor.rgb*=1.-.32*slot*exp(-abs(vFinish.y-.069)*71.);
      `
      }
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(wear.b-.5)*.44+(grain.r-.5)*.29-wear.g*.17,.2,1.);
    `,
        )
  }
  return m
}
