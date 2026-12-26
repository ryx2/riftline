import * as T from 'three'
import { finishTile } from './finishes.mjs'

// The masonry follows the circular collision footprint up to the shoulders.
// Turn the neck and the rolled rim together so the stack stays hollow.
const outline = [
  [2.3, -0.08],
  [2.3, 3.58],
  [2.27, 3.87],
  [2.18, 4.22],
  [2.01, 4.57],
  [1.76, 4.91],
  [1.41, 5.29],
  [1.12, 5.65],
  [0.94, 5.97],
  [0.85, 6.21],
  [0.8, 6.49],
  [0.77, 8.16],
  [0.87, 8.23],
  [0.87, 8.48],
  [0.66, 8.48],
  [0.66, 7.86],
  [0, 7.73],
]
const bottle = new T.LatheGeometry(
  outline.map((p) => new T.Vector2(...p)),
  48,
)
const hoop = new T.CylinderGeometry(0.5, 0.5, 1, 40)
const column = new T.PlaneGeometry(1, 1, 1, 8)
// The shader lifts and widens this mesh into a windblown plume.
column.boundingSphere = new T.Sphere(new T.Vector3(1.5, 3, 0), 6.2)
const iron = 0x403933
const opening = new T.Shape()
opening.moveTo(-0.56, 0.38)
opening.lineTo(0.56, 0.38)
opening.lineTo(0.56, 1.46)
opening.absarc(0, 1.46, 0.56, 0, Math.PI, false)
opening.closePath()
const mouth = new T.ShapeGeometry(opening)

// Stagger the headers and stretch the courses around the shrinking perimeter.
// The mortar relief fades before individual joints become subpixel.
function firebrick(surface) {
  const mat = surface.clone()
  mat.customProgramCacheKey = () => 'fired-clay'
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 kiln;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
    #include <uv_vertex>
    kiln=vec2(uv.x,position.y);
    vMapUv=vNormalMapUv=vec2(uv.x*4.,position.y*.34);
   `,
      )
    shader.fragmentShader =
      'varying vec2 kiln;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec3 stone=texture2D(map,vMapUv).rgb;
    float grit=stone.g;
    float row=kiln.y*7.4+(grit-.14)*.29;
    float course=(floor(row)+.5)/7.4;
    float count=floor(mix(46.,16.,smoothstep(3.69,6.44,course))+.5);
    vec2 cell=vec2(kiln.x*count+mod(floor(row),2.)*.5,row);
    vec2 id=floor(cell);
    float tint=fract(52.982*fract(dot(id,vec2(.06711,.00584))));
    vec2 joint=fract(cell)-.5;
    vec2 edge=(.5-abs(joint))*vec2(2.21,1.);
    float distanceToEdge=min(edge.x,edge.y);
    float visible=1.-smoothstep(.28,.88,fwidth(row)+fwidth(kiln.x)*count);
    float grout=(1.-smoothstep(.014,.064,distanceToEdge+.09*(grit-.17)))*visible;
    float streak=texture2D(map,vec2(kiln.x*9.,kiln.y*.065)).g;
    float wash=clamp((streak-.14)*3.3,0.,1.);
    float soot=smoothstep(6.6,8.61,kiln.y+1.6*(grit-.2)+.88*wash);
    float mouth=abs(fract(kiln.x*4.+.5)-.5);
    float burn=(1.-smoothstep(.11,.29,mouth+.05*wash))* (1.-smoothstep(1.64,3.7,kiln.y+1.3*(grit-.17)-.48*wash));
    float ash=texture2D(map,vec2(kiln.x*3.,kiln.y*.17)).r;
    soot=max(soot,burn*(.49+.51*wash));
    float damp=1.-smoothstep(-.1,1.4,kiln.y+grit);
    vec3 clay=mix(vec3(.147,.042,.021),vec3(.51,.195,.083),mix(.3,tint,visible*.54));
    clay=mix(clay,vec3(.153,.114,.082),grout);
    clay*=mix(1.,.58,wash)*(.63+ash*1.8);
    diffuseColor.rgb*=clay*(.42+2.58*grit)*(1.-.84*soot)*(1.-.69*damp);
    vec2 slope=sign(joint)*step(edge,edge.yx)*grout;
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
    #include <normal_fragment_maps>
    normal=normalize(normal+tbn*vec3(slope*.63,0.));
   `,
        )
  }
  return mat
}
function coal(clock) {
  return new T.ShaderMaterial({
    uniforms: { clock, grain: { value: finishTile() } },
    vertexShader: `
    varying vec2 point;
    varying float offset;
    void main(){
      point=vec2(position.x,(position.y-.38)/1.64);
      offset=instanceMatrix[3].x*.76+instanceMatrix[3].z;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    uniform float clock;
    uniform sampler2D grain;
    varying float offset;
    varying vec2 point;
    void main(){
      vec2 p=point*vec2(1.13,.48)+vec2(offset,-clock*.49);
      float noise=texture2D(grain,p*.62).b;
      float curl=texture2D(grain,p*1.3+noise*.46+clock*.12).b;
      float heat=clamp((noise*.54+curl*.46)*2.13-.74*point.y-abs(point.x)*.62,0.,1.);
      vec3 fire=vec3(4.6,1.08,.06)*heat*heat+vec3(.46,.029,.003);
      fire+=vec3(2.1,1.35,.22)*pow(heat,7.);
      gl_FragColor=vec4(fire,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
}

function smoke(clock) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, grain: { value: finishTile() } },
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
    uniform sampler2D grain;
    void main(){
      vec2 p=co*vec2(.56,1.14)+vec2(seed,-clock*.17);
      float k=texture2D(grain,p).b;
      float wisps=texture2D(grain,p*1.67+k*.39+clock*.041).b;
      float body=1.-smoothstep(.09,.49,abs(co.x-.5)+.39*(k-.5));
      float alpha=body*smoothstep(.28,.71,wisps*.6+k*.4)*(1.-co.y)*.93;
      gl_FragColor=vec4(vec3(.147,.126,.11)*(.51+wisps),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
}

export function kilns(root, blocks, pack, surfaces, wall, metal) {
  const clock = { value: 0 }
  root.userData.sceneryTime = clock
  const clay = firebrick(surfaces.wall)
  const ember = coal(clock)
  const gust = smoke(clock)
  root.userData.surfaces.push(clay, ember, gust)
  const masonry = pack(root, true, clay)
  const flame = pack(root, false, ember)
  const chimney = pack(root, false, gust)
  for (const { x, z, w } of blocks.filter((b) => b.type === 'tower')) {
    masonry(x, 0, z, w / 4.6, 1, w / 4.6, 0xffffff, bottle)
    chimney(x, 8.32, z, 1, 1, 1, 0xffffff, column)
    for (const [y, r] of [
      [0.26, 2.32],
      [2.52, 2.32],
      [3.56, 2.32],
      [4.57, 2.03],
      [6.49, 0.832],
      [8.11, 0.81],
    ]) {
      metal(x, y, z, r * 2, 0.096, r * 2, iron, hoop)
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) * Math.PI) / 4
        metal(x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0.146, 0.144, 0.081, 0x5b4c3d, undefined, 0, a)
      }
    }
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2,
        s = Math.sin(a),
        c = Math.cos(a)
      function add(batch, u, y, v, b, t, l, color, tilt = 0) {
        batch(x + s * v + c * u, y, z + c * v - s * u, b, t, l, color, undefined, 0, a, tilt)
      }
      flame(x + s * 2.322, 0, z + c * 2.322, 1, 1, 1, 0xffffff, mouth, 0, a)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++)
          add(wall, 0.68 * side, 0.488 + i * 0.216, 2.25, 0.252, 0.21, 0.35, 0x9b7350)
        add(metal, 0.555 * side, 0.918, 2.347, 0.052, 1.096, 0.117, iron)
      }
      for (let i = 0; i < 13; i++) {
        const b = ((i + 0.5) * Math.PI) / 13
        add(
          wall,
          Math.cos(b) * 0.681,
          1.46 + Math.sin(b) * 0.681,
          2.25,
          0.28,
          0.156,
          0.35,
          i === 6 ? 0xe5ba80 : 0xb58a5b,
          b,
        )
      }
      add(wall, 0, 0.268, 2.245, 1.72, 0.207, 0.39, 0x6e5744)
      for (let k = -3; k <= 3; k++) {
        const height = 1.12 + Math.sqrt(0.56 ** 2 - (k * 0.153) ** 2)
        add(metal, k * 0.153, 0.365 + height / 2, 2.37, 0.044, height, 0.068, iron)
      }
      for (const y of [0.59, 1.32]) add(metal, 0, y, 2.4, 1.16, 0.073, 0.075, iron)
      root.userData.lamps?.push([x + s * 2.84, 1.2, z + c * 2.84, 0xff6014, 1.83, 4.6])
    }
  }
  for (const batch of [masonry, flame, chimney]) batch.end()
}
