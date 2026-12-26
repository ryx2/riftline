import { eyeDistance } from './optics.mjs'
import * as T from 'three'

// Keep the simulation's high-resolution camera on the shot axis. This
// small, defocused view is visible only beyond the rubber eyecup.
export function scopeSurround(hands, mobile) {
  const wide = new T.PerspectiveCamera()
  const target = new T.WebGLRenderTarget(1, 1)
  const uniforms = {
    outside: { value: target.texture },
    texel: { value: new T.Vector2() },
    aperture: { value: new T.Vector4() },
    strength: { value: 0 },
    reproject: { value: new T.Matrix3() },
    focal: { value: new T.Vector2() },
  }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform vec2 focal;
      uniform mat3 reproject;
      varying vec3 ray;
      varying vec2 screen;
      void main(){
        screen=position.xy;
        ray=reproject*vec3(position.xy/focal,-1.);
        gl_Position=vec4(position.xy,.9999,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D outside;
      uniform vec2 texel,focal;
      uniform vec4 aperture;
      uniform float strength;
      varying vec3 ray;
      varying vec2 screen;
      void main(){
        float away=length((screen-aperture.xy)*vec2(aperture.w,1.))/aperture.z;
        if(away<.995)discard;
        vec2 uv=.5+.5*ray.xy*focal/max(.1,-ray.z);
        // A small disc of taps avoids sharp double images near the rim.
        vec2 offset=vec2(.84,.54);
        vec3 rgb=texture2D(outside,uv).rgb;
        for(int i=1;i<=8;i++){
          rgb+=texture2D(outside,uv+offset*texel*sqrt(float(i))*.72).rgb;
          offset=mat2(-.7374,.6755,-.6755,-.7374)*offset;
        }
        rgb/=9.;
        float luma=dot(rgb,vec3(.21,.72,.07));
        float shade=mix(.103,.415,smoothstep(1.22,1.70,away));
        rgb=mix(rgb,vec3(luma),.23)*shade;
        gl_FragColor=vec4(rgb,strength*smoothstep(.995,1.04,away));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  screen.name = 'Scope periphery'
  screen.frustumCulled = false
  screen.renderOrder = -10
  screen.visible = false
  hands.add(screen)
  const center = new T.Vector3(),
    relative = new T.Quaternion(),
    rotation = new T.Matrix4()
  const height = mobile ? 88 : 154
  let lastArena,
    elapsed = 0
  function capture(renderer, scene, camera, arena) {
    target.setSize(Math.round(height * Math.min(2.65, camera.aspect)), height)
    uniforms.texel.value.set(1 / target.width, 1 / target.height)
    wide.position.copy(camera.position)
    wide.quaternion.copy(camera.quaternion)
    wide.aspect = camera.aspect
    wide.fov = camera.aspect < 1 ? 75 : 59
    wide.near = camera.near
    wide.far = camera.far
    wide.updateProjectionMatrix()
    wide.updateMatrixWorld()
    uniforms.focal.value.set(wide.projectionMatrix.elements[0], wide.projectionMatrix.elements[5])
    const auto = renderer.shadowMap.autoUpdate,
      old = renderer.getRenderTarget()
    // The main pass already drew the shadows. Its screen-space scattering
    // and mirrored puddles have a narrower projection than this camera.
    const air = arena.userData.air?.field,
      street = arena.userData.streetImage
    const scatter = air?.value,
      mirror = street?.value
    try {
      if (air) air.value = null
      if (street) street.value = null
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene, wide)
    } finally {
      renderer.setRenderTarget(old)
      renderer.shadowMap.autoUpdate = auto
      if (air) air.value = scatter
      if (street) street.value = mirror
    }
    elapsed = 0
    lastArena = arena
  }
  function align(model, cam2, amount) {
    if (!amount) {
      screen.visible = false
      lastArena = null
      return
    }
    const w = model.g
    center.copy(model.dotPosition).applyQuaternion(w.quaternion).add(w.position)
    const focal = cam2.projectionMatrix.elements
    const radius = (model.scopeRatio * (eyeDistance - model.dotPosition.z) * focal[5]) / -center.z
    uniforms.aperture.value.set(
      (center.x * focal[0]) / -center.z,
      (center.y * focal[5]) / -center.z,
      radius,
      cam2.aspect,
    )
    uniforms.strength.value = amount
    screen.visible = true
  }
  const saved = new T.Vector4()
  // Once shouldered, avoid shading full-resolution scene pixels that
  // will be replaced by the periphery. Leave a guard band for recoil.
  function primary(renderer, scene, camera, viewport) {
    renderer.clear()
    if (!mobile || !screen.visible || uniforms.strength.value < 1 || renderer.getScissorTest()) {
      renderer.render(scene, camera)
      return
    }
    const { width, height } = viewport
    const { x, y, z } = uniforms.aperture.value
    const margin = Math.ceil(0.535 * height * z) + 2
    const left = Math.max(0, Math.floor(0.5 * width * (1 + x)) - margin)
    const bottom = Math.max(0, Math.floor(0.5 * height * (1 + y)) - margin)
    renderer.getScissor(saved)
    try {
      renderer.setScissor(
        left,
        bottom,
        Math.min(2 * margin, width - left),
        Math.min(2 * margin, height - bottom),
      )
      renderer.setScissorTest(true)
      renderer.render(scene, camera)
    } finally {
      renderer.setScissorTest(false)
      renderer.setScissor(saved)
    }
  }
  function update(renderer, scene, camera, arena, dt) {
    if (!screen.visible) return
    elapsed += dt
    // Reproject the previous image between captures on phones. Refresh
    // immediately on a flick, sudden displacement or change of camera.
    if (
      lastArena !== arena ||
      !mobile ||
      elapsed >= 1 / 24 ||
      wide.aspect !== camera.aspect ||
      wide.quaternion.angleTo(camera.quaternion) > 0.055 ||
      wide.position.distanceToSquared(camera.position) > 0.04
    )
      capture(renderer, scene, camera, arena)
    relative.copy(wide.quaternion).invert().multiply(camera.quaternion)
    uniforms.reproject.value.setFromMatrix4(rotation.makeRotationFromQuaternion(relative))
  }
  return { align, primary, update }
}
