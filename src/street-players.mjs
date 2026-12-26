import * as T from 'three'
import { poseBatch, skinPose } from './silhouette.mjs'

// Draw all nearby operators into the existing street mirror in one batch.
// The 15-joint body and weapon move with the visible pose. The mirror's
// negative Y scale flips the result around the asphalt plane.
export function streetPlayers(mirror) {
  const { geometry, bones, frames, write, slots } = poseBatch()
  const cloth = new T.InstancedBufferAttribute(new Float32Array(slots * 4), 4).setUsage(T.DynamicDrawUsage)
  const light = new T.InstancedBufferAttribute(new Float32Array(slots * 3), 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('cloth', cloth)
  geometry.setAttribute('lightTint', light)
  const material = new T.ShaderMaterial({
    uniforms: { bones: { value: bones } },
    side: T.DoubleSide,
    // Keep distant windows visible as the operator reflection fades.
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    vertexShader: `
      uniform highp sampler2D bones;
      attribute vec4 frame,cloth;
      attribute vec3 links,lightTint;
      varying vec3 tint;
      varying vec3 view;
      varying float fade;
      ${skinPose}
      void main(){
        vec3 world=skinPose();
        vec4 at=modelViewMatrix*vec4(world,1.);
        view=at.xyz;
        float leg=step(.245,position.y)*step(position.y,.91);
        float arm=step(.21,abs(position.x))*step(1.,position.y);
        float stripe=arm*(1.-smoothstep(.024,.063,abs(position.y-1.30)));
        vec3 base=mix(vec3(.028,.032,.033),cloth.rgb,max(leg,arm));
        base=mix(base,mix(vec3(.98,.24,.04),vec3(.08,.72,1.),cloth.w),stripe);
        if(links.x==15.) base=vec3(.022,.024,.027);
        tint=base*(vec3(.32,.46,.64)+lightTint*1.28)+vec3(.009,.016,.025);
        fade=frame.w;
        gl_Position=projectionMatrix*at;
      }`,
    fragmentShader: `
      varying vec3 tint,view;
      varying float fade;
      void main(){
        vec3 normal=normalize(cross(dFdx(view),dFdy(view)));
        float edge=1.-abs(dot(normal,normalize(view)));
        float fill=.47+.39*abs(normal.y)+.62*edge;
        vec3 color=tint*fill+vec3(.035,.053,.09)*edge*edge;
        // Opaque mirror geometry writes depth. Its alpha carries the local
        // coverage for the final blend with the road's diffuse light.
        gl_FragColor=vec4(color,fade);
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Reflected operators'
  mesh.renderOrder = 1
  mesh.visible = false
  mesh.frustumCulled = false
  mirror.add(mesh)
  let n = 0
  const center = new T.Vector3()
  function add(actor, camera) {
    if (n >= slots) return
    center.setFromMatrixPosition(actor.rig.matrixWorld)
    const distance = center.distanceTo(camera.position)
    if (distance >= 17) return
    const { dye, lamps, friendly } = actor.skin.material.userData
    const length = write(actor, n)
    cloth.setXYZW(n, dye.value.r, dye.value.g, dye.value.b, friendly.value)
    light.setXYZ(n, lamps.value.r, lamps.value.g, lamps.value.b)
    frames.setXYZW(n++, 0, 0, length, 1 - T.MathUtils.smoothstep(distance, 11, 17))
  }
  function flush() {
    mesh.visible = n > 0
    geometry.instanceCount = n
    if (n) bones.needsUpdate = frames.needsUpdate = cloth.needsUpdate = light.needsUpdate = true
    n = 0
  }
  function dispose() {
    bones.dispose()
    material.dispose()
    geometry.dispose()
    mesh.removeFromParent()
  }
  return { add, flush, dispose, mesh }
}
