import { ground } from './elevation.mjs'
import * as T from 'three'
import { wall, EYE } from './sim.mjs'

// Sample the same occluders as the game. The view model is in its own scene,
// so it cannot directly receive a shadow from the arena's shadow atlas.
export function sunlight(x, z, sun, under) {
  const axis = sun.position
  const length = Math.hypot(axis.x, axis.z)
  if (length < 0.0001) return 1
  return wall(x, ground(x, z, under) + EYE - 0.12, z, axis.x / length, axis.y / length, axis.z / length) < 70
    ? 0
    : 1
}

// Use the existing world depth for short-range contact occlusion. Skip the
// offscreen target entirely on phones. Tone mapping works on both paths.
export function lighting(renderer, mobile, camera) {
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  if (mobile || !renderer.extensions?.has('EXT_color_buffer_float')) return
  const gl = renderer.getContext()
  const samples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    type: T.HalfFloatType,
    samples: samples?.some((n) => n >= 2) ? 2 : 0,
  })
  const size = new T.Vector2()
  const uniforms = {
    image: { value: target.texture },
    distanceMap: { value: target.depthTexture },
    focal: { value: new T.Vector2() },
    limits: { value: new T.Vector2(camera.near, camera.far) },
    direction: { value: new T.Vector3() },
    sunTint: { value: new T.Color() },
    optic: { value: new T.Vector2() },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D distanceMap;
      uniform sampler2D image;
      uniform vec2 focal,optic;
      uniform vec2 limits;
      uniform vec3 direction;
      uniform vec3 sunTint;
      vec3 point(vec2 st){
        float d=texture2D(distanceMap,st).r;
        float depth=limits.x*limits.y/(limits.y-d*(limits.y-limits.x));
        return vec3((st*2.-1.)/focal,-1.)*depth;
      }
      float contact(vec3 p,vec3 n){
        if(p.z < -42.)return 1.;
        // A spiral distributes taps across the visible hemisphere in world units.
        vec2 offset=vec2(.75,.66);
        float blocked=0.;
        for(int j=0;j<12;j++){
          float t=(float(j)+.75)/12.;
          vec2 st=coord+focal*offset*(.016+.27*t*t)/max(.9,-p.z);
          vec3 delta=point(st)-p;
          float d2=dot(delta,delta);
          float angle=max(0.,(dot(delta,n)-.007)*inversesqrt(.00001+d2)-.075);
          blocked+=angle*(1.-smoothstep(.014,.47,d2));
          offset=mat2(-.7374,.6755,-.6755,-.7374)*offset;
        }
        return 1.-min(.46,blocked*.16);
      }
      void main(){
        vec3 p=point(coord);
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 rgb=texture2D(image,coord).rgb;
        float shadow=contact(p,n);
        rgb*=shadow;
        float glow=max(dot(normalize(p),direction),0.);
        float haze=pow(glow,5.)*smoothstep(1.,30.,-p.z);
        rgb+=sunTint*(haze*.17+pow(glow,80.)*.36*smoothstep(18.,100.,-p.z));
        // Preserve a little cool skylight in the darkest areas.
        rgb+=vec3(.003,.005,.007)*(1.-smoothstep(.0,.25,dot(rgb,vec3(.333))));
        // Defocus only the periphery, using the existing scene texture.
        if(optic.y>0.){
          float distanceFromAxis=length((coord-.5)*2.*vec2(focal.y/focal.x,1.));
          float amount=smoothstep(optic.x*.98,optic.x*1.32,distanceFromAxis)*optic.y;
          if(amount>.001){
            vec3 blend=rgb;
            vec2 delta=vec2(focal.x/focal.y,1.)*amount*.011;
            vec2 dir=vec2(.8,.6);
            for(int j=0;j<8;j++){
              float f=float(j)/8.;
              blend+=texture2D(image,coord+dir*delta*sqrt(f+.1)).rgb;
              dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
            }
            rgb=mix(rgb,blend*.024,amount);
          }
        }
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  quad.frustumCulled = false
  const pass = new T.Scene()
  pass.add(quad)
  return (scene, sun, radius, strength) => {
    uniforms.optic.value.set(radius, strength)
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x, size.y)
    uniforms.focal.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5])
    uniforms.direction.value.copy(sun.position).transformDirection(camera.matrixWorldInverse)
    uniforms.sunTint.value.copy(sun.color).multiplyScalar(sun.intensity * 0.27)
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(pass, ortho)
  }
}

// Direct renderers have no color texture to sample. Shade the area outside
// the eyepiece with a low-cost ring behind the opaque viewmodel.
export function scopeShade(hands) {
  const uniforms = { radius: { value: 1 }, strength: { value: 0 } }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
     uniform float radius;
     varying vec2 coord;
     void main(){
       coord=position.xy;
       float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
       gl_Position=vec4(coord*radius*vec2(1./aspect,1.),.999,1.);
     }
   `,
    fragmentShader: `
     uniform float strength;
     varying vec2 coord;
     void main(){
       gl_FragColor=vec4(.015,.022,.031,.68*strength*smoothstep(.98,1.32,length(coord)));
     }
   `,
  })
  const shade = new T.Mesh(new T.RingGeometry(0.97, 12, 48), material)
  shade.frustumCulled = false
  shade.visible = false
  hands.add(shade)
  return (radius, strength) => {
    shade.visible = strength > 0
    uniforms.radius.value = radius
    uniforms.strength.value = strength
  }
}
