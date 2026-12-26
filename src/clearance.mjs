import { clamp } from './sim.mjs'

// Allies can pass through each other. Ease out the displayed pose sooner
// with a magnified lens. Don't change collisions, aim assist or enemy poses.
export function clearance(friendly, distance, focus) {
  if (!friendly) return 0
  const t = clamp((distance - 0.5) / (1.05 + focus * 0.85), 0, 1)
  return 1 - t * t * (3 - 2 * t)
}

// One screen-space threshold across layers prevents the skin behind a vest
// from filling its holes. Keep the opaque draw order and normal shadow pass.
export function fadeParts(skin, face, gear, weapon) {
  const fade = { value: 0 }
  for (const part of [skin, face, gear, weapon]) {
    const source = part.material
    const finish = source.onBeforeCompile
    const key = source.customProgramCacheKey()
    // The two accessory materials start shared across all seven slots.
    const material = part === gear || part === weapon ? source.clone() : source
    material.customProgramCacheKey = () => key + '|ally'
    material.onBeforeCompile = (shader, renderer) => {
      finish.call(material, shader, renderer)
      shader.uniforms.allyFade = fade
      shader.fragmentShader =
        'uniform float allyFade;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
        #include <clipping_planes_fragment>
        if(allyFade>0.){
          vec2 ray=vViewPosition.xy/max(.001,vViewPosition.z);
          float center=1.-smoothstep(.003,.070,dot(ray,ray));
          float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
          if(threshold<allyFade*(1.+center*.62)) discard;
        }
      `,
        )
    }
    part.material = material
  }
  return fade
}
