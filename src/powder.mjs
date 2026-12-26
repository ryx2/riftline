import * as T from 'three'

// A short-lived ring of takeoff points. Animate the ballistic part in
// the vertex shader so a bank of kicked snow costs one draw across players.
export function powder(root, mobile) {
  const count = mobile ? 180 : 360
  const geometry = new T.BufferGeometry()
  const origin = new T.Float32BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const launch = new T.Float32BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', origin)
  geometry.setAttribute('launch', launch)
  const clock = { value: 0 }
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec4 launch;
      varying float opacity;
      void main(){
        float t=clock-launch.w;
        vec3 p=position+launch.xyz*t;
        p.y-=4.905*t*t;
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float fluffy=step(.5,position.y*10.);
        opacity=step(0.,t)*smoothstep(-.02,.032,p.y)*(1.-smoothstep(.08,.51,t))*mix(.8,.25,fluffy)*smoothstep(.2,.68,-v.z);
        gl_PointSize=clamp((7.+fluffy*(17.+110.*t))/max(1.,-v.z),1.,48.);
      }`,
    fragmentShader: `
      varying float opacity;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.80,.88,.98,opacity*(1.-smoothstep(.07,.50,d)));
      }`,
  })
  const cloud = new T.Points(geometry, mat)
  cloud.name = 'Loose powder'
  cloud.frustumCulled = false
  cloud.visible = false
  root.add(cloud)
  let cursor = 0,
    last = -1
  function advance(dt, reset) {
    clock.value += dt
    if (reset) {
      last = -1
      cursor = 0
    }
    if (clock.value - last > 0.52) {
      cloud.visible = false
      geometry.setDrawRange(0, 0)
      cursor = 0
    }
  }
  function kick(x, z, dx, dz, force, skid = false) {
    const scale = 1 / Math.max(0.01, Math.hypot(dx, dz))
    const c = dx * scale,
      s = dz * scale
    const burst = mobile ? 12 : 22
    for (let i = 0; i < burst; i++) {
      const scatter = Math.sin((i + cursor) * 38.19)
      const drive = skid ? -(0.4 + 3.5 * ((i * 0.618) % 1)) : 0.24 + 0.81 * ((i * 0.618) % 1)
      const drift = Math.cos(i * 1.74) * force * (skid ? 2.4 : 1)
      origin.setXYZ(cursor, x + s * scatter * 0.078, i % 4 === 0 ? 0.052 : 0.014, z - c * scatter * 0.078)
      launch.setXYZW(
        cursor,
        s * drift - c * drive * force,
        (0.6 + (skid ? (i * 0.432) % 1 : drive) * 1.75) * force,
        -c * drift - s * drive * force,
        clock.value,
      )
      cursor = (cursor + 1) % count
    }
    last = clock.value
    geometry.setDrawRange(0, Math.min(count, geometry.drawRange.count + burst))
    origin.needsUpdate = launch.needsUpdate = true
    cloud.visible = true
  }
  geometry.setDrawRange(0, 0)
  return {
    advance,
    kick,
    dispose() {
      geometry.dispose()
      mat.dispose()
    },
  }
}
