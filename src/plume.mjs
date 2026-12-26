import * as T from 'three'
import { finishTile } from './finishes.mjs'

// The same burst works at the barrel and across the arena. Combine an
// irregular core, opposing jets and a broad halo in one additive sprite.
export function muzzleFlash() {
  const mat = new T.SpriteMaterial({
    map: finishTile(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
   vec2 p=vMapUv*2.-1.;
   float d=length(p);
   vec4 folds=texture2D(map,p*.86);
   float turbulence=(folds.b-.5)*.53+(folds.r-.5)*.19;
   float core=1.-smoothstep(.02,.53,d+turbulence);
   vec2 jets=abs(p+vec2(0.,turbulence*.37));
   float flame=(1.-smoothstep(.0,.16,jets.y))*(1.-smoothstep(.14,.94,jets.x+turbulence));
   float fire=clamp(core+flame*.93,0.,1.);
   float halo=1.-smoothstep(.08,1.,d);
   diffuseColor.rgb=mix(vec3(1.,.16,.012),vec3(1.,.93,.59),fire*fire);
   diffuseColor.a*=clamp(fire*1.33+halo*halo*.42,0.,1.);
  `,
    )
  }
  return new T.Sprite(mat)
}

// A single draw for the short-lived whorls above the muzzle. Their positions
// are fixed at emission, then carried by the gas and the player's turn.
export function plume(root, mobile) {
  const count = mobile ? 6 : 10
  const geo = new T.PlaneGeometry()
  const weights = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  geo.setAttribute('phase', weights)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { grain: { value: finishTile() } },
    vertexShader: `
     attribute vec3 phase;
     varying vec3 plume;
     varying vec2 coord;
     void main(){
       coord=uv-.5;
       plume=phase;
       gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     uniform sampler2D grain;
     varying vec2 coord;
     varying vec3 plume;
     void main(){
       float life=plume.x;
       vec2 p=coord;
       p.x+=.09*sin(p.y*7.+life*3.+plume.y);
       vec2 st=p*.73+vec2(plume.y,-life*.23);
       float curl=texture2D(grain,st).b;
       float mist=texture2D(grain,st*1.74+curl*.51+life*.09).b;
       float cloud=smoothstep(.29,.69,mix(mist,curl,.42));
       float edge=1.-smoothstep(.065,.49,length(coord)+.26*(.5-curl));
       vec3 color=mix(vec3(.64,.69,.73),vec3(1.,.61,.29),1.-smoothstep(.0,.16,life));
       gl_FragColor=vec4(color,edge*cloud*plume.z);
     }`,
  })
  const mesh = new T.InstancedMesh(geo, mat, count)
  mesh.name = 'Muzzle gas'
  mesh.frustumCulled = false
  mesh.visible = false
  root.add(mesh)
  const puffs = Array.from({ length: count }, () => ({ start: new T.Vector3(), age: 1 }))
  const matrix = new T.Matrix4(),
    scale = new T.Vector3()
  let cursor = 0
  function emit(position, serial, size) {
    for (const side of [-1, 1]) {
      const p = puffs[cursor++ % count]
      p.start.copy(position)
      p.age = 0
      p.side = side
      p.phase = (serial * 1.732 + side * 2.24) % 19
      p.size = size
    }
  }
  function step(dt, turn, tilt, zoom, clear) {
    let visible = 0
    for (const p of puffs) {
      if (clear) p.age = 1
      if (p.age >= 0.42) continue
      const t = p.age,
        k = t / 0.42
      p.age += dt
      p.start.x += turn * p.start.z
      p.start.y += tilt * p.start.z
      const span = p.size * (0.28 + 1.17 * Math.sqrt(k))
      const spread = p.size * (0.13 + 0.46 * (1 - Math.exp(-17 * t)))
      matrix.makeRotationZ(p.side * (0.23 + k * 1.15) + 0.34 * Math.sin(p.phase))
      matrix.scale(scale.set(span, span * (0.71 + k * 0.75), 1))
      matrix.setPosition(
        p.start.x + spread * p.side,
        p.start.y + 0.53 * t + 0.023 * Math.sin(k * 6 + p.phase),
        p.start.z - 0.08 - 0.37 * t,
      )
      mesh.setMatrixAt(visible, matrix)
      weights.setXYZ(visible++, k, p.phase, 0.69 * (1 - k) ** 1.7 * (1 - 0.92 * zoom))
    }
    mesh.visible = visible > 0
    mesh.count = visible
    if (visible) {
      weights.needsUpdate = true
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  return { emit, step }
}
