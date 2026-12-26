import * as T from 'three'
import { finishTile } from './finishes.mjs'

export const column = new T.PlaneGeometry(1, 1, 1, 8)
// The shader lifts and widens this mesh into a windblown plume.
column.boundingSphere = new T.Sphere(new T.Vector3(1.5, 3, 0), 6.2)

export function plume(clock, color) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, tint: { value: new T.Color(color) }, grain: { value: finishTile() } },
    vertexShader: `
    varying vec2 co;
    varying float seed;
    void main(){
      seed=instanceMatrix[3].x;
      co=uv;
      vec4 centre=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      centre+=modelViewMatrix*vec4(uv.y*uv.y*3.,uv.y*6.,0.,0.);
      centre.x+=position.x*(1.92+uv.y*5.5);
      gl_Position=projectionMatrix*centre;
    }`,
    fragmentShader: `
    varying vec2 co;
    varying float seed;
    uniform float clock;
    uniform vec3 tint;
    uniform sampler2D grain;
    void main(){
      vec2 p=co*vec2(.56,1.14)+vec2(seed,-clock*.17);
      float k=texture2D(grain,p).b;
      float wisps=texture2D(grain,p*1.67+k*.39+clock*.041).b;
      float body=1.-smoothstep(.09,.49,abs(co.x-.5)+.39*(k-.5));
      float alpha=body*smoothstep(.28,.71,wisps*.6+k*.4)*(1.-co.y)*.93;
      gl_FragColor=vec4(tint*(.51+wisps),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
}
