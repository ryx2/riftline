import * as T from 'three'

// One instanced mesh for expanding ripples and the short spray around them.
// Events stay at the point of contact as the player moves on.
const capacity = 20
export function footSpray(scene, mobile, room) {
  const drops = mobile ? 19 : 26
  const g = new T.InstancedBufferGeometry()
  g.instanceCount = 0
  const points = [],
    indices = []
  for (let i = 0; i <= drops; i++) {
    const j = i * 4
    for (const y of [-1, 1]) for (const x of [-1, 1]) points.push(x, y, i)
    indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setIndex(indices)
  const landing = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const motion = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  g.setAttribute('landing', landing)
  g.setAttribute('motion', motion)
  const mat = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    vertexShader: `
    attribute vec4 landing;
    attribute vec3 motion;
    varying vec4 splash;
    varying vec3 shine;
    void main(){
      float t=landing.z;
      float force=landing.w;
      vec3 origin=vec3(landing.x,.007,landing.y);
      float falloff=1.-smoothstep(4.,12.,distance(cameraPosition,origin));
      float part=position.z;
      splash=vec4(position.xy,0.,0.);
      shine=vec3(.41,.62,.82);
      if(part<.5){
        float radius=.078+t*(1.36-.74*t);
        vec2 site=position.xy*radius;
        splash.z=t+.001;
        splash.w=falloff*force*(1.-smoothstep(.04,.54,t));
        gl_Position=projectionMatrix*viewMatrix*vec4(origin+vec3(site.x,0.,site.y),1.);
      }else{
        float phase=part*2.4+motion.z;
        float rnd=fract(part*.618+motion.z);
        float vy=(.39+1.61*rnd)*sqrt(force);
        float h=(vy-4.905*t)*t;
        if(h<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 dir=vec2(cos(phase),sin(phase));
        vec2 site=motion.xy*t+dir*(.066+t*(1.31-.74*rnd));
        vec4 view=viewMatrix*vec4(origin+vec3(site.x,h,site.y),1.);
        float width=.006+.005*fract(phase)+.0022*abs(view.z);
        view.xy+=position.xy*width*vec2(1.,1.+abs(vy-9.81*t)*.81);
        splash.w=falloff*force*(.74-.23*rnd)*(1.-smoothstep(.13,.41,t));
        gl_Position=projectionMatrix*view;
      }
    }`,
    fragmentShader: `
    varying vec4 splash;
    varying vec3 shine;
    void main(){
      float r=length(splash.xy);
      float strength=1.-smoothstep(.06,1.,r);
      if(splash.z>0.){
        vec2 d=splash.xy;
        float radial=r+.019*sin(d.x*16.+d.y*8.)+.014*cos(d.y*25.);
        float ring=min(abs(radial-.91),abs(radial-.68)+.027);
        strength=(1.-smoothstep(.012,.084,ring))*(.074+.17*abs(d.y));
      }
      gl_FragColor=vec4(shine,splash.w*strength);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(g, mat)
  mesh.visible = false
  mesh.frustumCulled = false
  mesh.name = 'Street spray'
  scene.add(mesh)
  const events = Array.from({ length: capacity }, () => ({ age: 1 }))
  let cursor = 0
  const point = new T.Vector3()
  function emit(x, z, vx, vz, speed) {
    if (room && x >= room.l && x <= room.r && z >= room.t && z <= room.b) return
    const force = Math.min(1, 0.11 + speed * 0.111)
    const scale = (0.56 * force) / Math.max(0.001, Math.hypot(vx, vz))
    const event = events[cursor]
    event.x = x
    event.z = z
    event.age = 0
    event.force = force
    event.vx = scale * vx
    event.vz = scale * vz
    cursor = (cursor + 1) % capacity
  }
  function land(actor, dx, dz, speed) {
    const foot = actor.contact.legs[actor.contact.planted].boot
    point.set(0, -0.09, -0.068).applyMatrix4(foot.matrixWorld)
    emit(point.x, point.z, dx, dz, speed)
  }
  function advance(dt, reset = false) {
    let count = 0
    for (const [i, e] of events.entries()) {
      if (reset) e.age = 1
      if (e.age >= 0.54) continue
      landing.setXYZW(count, e.x, e.z, e.age, e.force)
      motion.setXYZ(count++, e.vx, e.vz, i * 1.31)
      e.age += dt
    }
    mesh.visible = count > 0
    g.instanceCount = count
    if (count) landing.needsUpdate = motion.needsUpdate = true
  }
  return { mesh, emit, land, advance }
}
