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

// Small wind-blown fires above inaccessible wreckage. Anchor the vertical
// axis in world space, and turn only the horizontal axis toward the viewer.
export function flame(clock) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, grain: { value: finishTile() } },
    vertexShader: `
     varying vec2 co;
     varying float seed;
     void main(){
       vec3 p=instanceMatrix[3].xyz;
       seed=p.x+p.z;
       co=uv;
       float h=length(instanceMatrix[1].xyz);
       float w=length(instanceMatrix[0].xyz);
       vec4 v=modelViewMatrix*vec4(p+vec3(.22*h*co.y*co.y,h*co.y,0.),1.);
       v.x+=position.x*w;
       gl_Position=projectionMatrix*v;
     }`,
    fragmentShader: `
     varying vec2 co;
     varying float seed;
     uniform float clock;
     uniform sampler2D grain;
     void main(){
       vec2 p=vec2(co.x*.73+seed,co.y*.54-clock*.74);
       float a=texture2D(grain,p*.67).b;
       float b=texture2D(grain,p*1.34+vec2(a*.43,clock*.124)).b;
       float x=abs(co.x-.5+(a-.5)*.41);
       float v=.79-co.y*.97-1.54*x+(a*.43+b*.57-.5)*2.5;
       float heat=clamp(v*1.14,0.,1.);
       vec3 color=vec3(3.6,.37,.042)*heat+vec3(4.1,2.6,.43)*pow(heat,4.);
       float edge=1.-smoothstep(.35,.5,abs(co.x-.5));
       float alpha=edge*(1.-smoothstep(.75,.99,co.y))*smoothstep(-.17,.23,v);
       gl_FragColor=vec4(color,alpha);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`,
  })
}
