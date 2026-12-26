import { lightField } from './air.mjs'
import * as T from 'three'

// A moving window on a periodic world-space field. The camera only picks
// the nearest copy, so stepping sideways produces real parallax. Particles
// fade to zero before wrapping. No geometry changes during a match.
export function windborne(root, sun, region, mobile) {
  const desert = region === 1
  if (!desert && region !== 3) return
  const air = (root.userData.air = lightField(mobile, desert))
  const count = mobile ? 780 : 1620
  let seed = 15485863
  const data = Float32Array.from(
    { length: count * 3 },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  )
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(data, 3))
  const uniforms = {
    clock: { value: 0 },
    sunDepth: { value: null },
    toLight: { value: sun.shadow.matrix },
    pixelScale: { value: 1 },
    sunAxis: { value: new T.Vector3() },
    direct: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      #include <packing>
      uniform mat4 toLight;
      uniform sampler2D sunDepth;
      uniform vec3 sunAxis;
      uniform float clock, pixelScale, direct;
      varying float strength;
      void main(){
        float seed=position.y*53.;
        float wind=clock*${desert ? '1.23' : '.42'};
        vec2 drift=vec2(wind*(.56+.52*position.z),.24*wind);
        drift+=vec2(.34*sin(clock*.74+seed),.29*cos(clock*.49+position.x*31.));
        vec2 delta=mod(position.xz*20.+drift-cameraPosition.xz+10.,20.)-10.;
        float height=.2+4.8*position.y+.24*sin(seed-clock*.57)+.11*cos(clock*1.37+31.*position.z);
        vec3 p=vec3(cameraPosition.x+delta.x,height,cameraPosition.z+delta.y);
        vec3 v=p-cameraPosition;
        float dist=length(v);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=1.;
        strength=0.;
        if(dist>=9.9 || view.z>=-.32 || abs(gl_Position.x)>gl_Position.w*1.02 || abs(gl_Position.y)>gl_Position.w*1.02)return;
        vec3 st=(toLight*vec4(p,1.)).xyz;
        float lit=step(st.z-.00025,unpackRGBAToDepth(texture2D(sunDepth,st.xy)))*direct;
        float againstSun=max(0.,dot(v/dist,sunAxis));
        float light=.33+.67*againstSun*againstSun;
        float fade=smoothstep(.4,1.4,dist)*(1.-smoothstep(5.,9.9,dist));
        float glint=.5+.5*sin(seed+clock*(1.16+position.x));
        strength=fade*light*lit*(.32+.63*glint);
        gl_PointSize=clamp(pixelScale*(.006+.012*position.x)/dist,1.24,4.35);
      }`,
    fragmentShader: `
      varying float strength;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float falloff=1.-smoothstep(.003,.25,dot(d,d));
        gl_FragColor=vec4(${desert ? '1.5,.83,.31' : '1.08,1.,.53'},falloff*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(geo, mat)
  points.name = desert ? 'Sunlit sand' : 'Pollen'
  points.frustumCulled = false
  const size = new T.Vector2()
  points.onBeforeRender = (renderer, _, camera) => {
    // The world pass owns the atlas. On the first frame Three allocates
    // it immediately before drawing the scene, even on a static phone map.
    uniforms.direct.value = sun.shadow.map ? 1 : 0
    uniforms.sunDepth.value = sun.shadow.map?.texture ?? null
    uniforms.sunAxis.value.copy(sun.position).normalize()
    uniforms.pixelScale.value =
      renderer.getDrawingBufferSize(size).y * camera.projectionMatrix.elements[5] * 0.5
  }
  root.add(points)
  root.userData.airborne = (t) => {
    uniforms.clock.value = t
  }
  root.userData.disposeAir = () => {
    uniforms.sunDepth.value = null
    air.dispose()
    geo.dispose()
    mat.dispose()
  }
}
