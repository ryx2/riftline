import * as T from 'three'

// Build a low-resolution view of the air, not of the scene. Each channel
// stores the sunlit fraction of a ray segment. The lower half covers 0–8 m
// at 2 m intervals, the upper half 8–24 m at 4 m intervals. Surfaces end
// their own integration, so foreground corners stay sharp.
export function lightField(mobile, desert) {
  const height = mobile ? 68 : 112
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const screen = new T.Vector2()
  const uniforms = {
    lightDepth: { value: null },
    toSun: { value: new T.Matrix4() },
    invFocal: { value: new T.Vector2() },
  }
  const steps = mobile ? 4 : 7
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      #include <packing>
      varying vec2 coord;
      uniform mat4 toSun;
      uniform vec2 invFocal;
      uniform sampler2D lightDepth;
      void main(){
        vec2 uv=vec2(coord.x,fract(coord.y*2.));
        vec3 ray=normalize(vec3((uv*2.-1.)*invFocal,-1.));
        vec3 stepSun=mat3(toSun)*ray;
        float farBand=step(.5,coord.y);
        float width=2.+2.*farBand;
        vec3 start=toSun[3].xyz+stepSun*(farBand*8.);
        vec4 amount=vec4(0.);
        // Stable sub-cell offsets break up marching bands on thin objects.
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        for(int segment=0;segment<4;segment++){
          float lit=0.;
          for(int j=0;j<${steps};j++){
            float f=(float(j)+.12+.76*jitter)/${steps}.;
            vec3 p=start+stepSun*(f*width);
            float blocker=unpackRGBAToDepth(texture2D(lightDepth,p.xy));
            lit+=step(p.z-.0002,blocker);
          }
          amount[segment]=lit/${steps}.;
          start+=stepSun*width;
          jitter=fract(jitter+.618);
        }
        gl_FragColor=amount;
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  quad.frustumCulled = false
  const scene = new T.Scene()
  scene.add(quad)
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const field = { value: null },
    pixel = { value: new T.Vector2() }
  let initialized = false
  function update(renderer, camera, sun) {
    // Read the last completed world shadow. The first draw after a switch
    // must produce the new map's shadow before it can supply this pass.
    if (!initialized || !sun.shadow.map) {
      initialized = true
      return
    }
    renderer.getDrawingBufferSize(screen)
    const width = Math.ceil(height * Math.min(2.65, screen.x / screen.y))
    target.setSize(width, height * 2)
    pixel.value.set(1 / screen.x, 1 / screen.y)
    uniforms.lightDepth.value = sun.shadow.map.texture
    uniforms.toSun.value.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld)
    const p = camera.projectionMatrix.elements
    uniforms.invFocal.value.set(1 / p[0], 1 / p[5])
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(scene, ortho)
    renderer.setRenderTarget(previous)
    field.value = target.texture
  }
  function shade(shader) {
    shader.uniforms.sunlitAir = field
    shader.uniforms.airPixel = pixel
    shader.fragmentShader =
      'uniform sampler2D sunlitAir; uniform vec2 airPixel;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      #if NUM_DIR_LIGHTS > 0
      {
        vec2 airUV=gl_FragCoord.xy*airPixel;
        airUV.y=clamp(airUV.y,.5/${height}.,1.-.5/${height}.)*.5;
        float rayLength=max(length(vViewPosition),.001);
        float extent=min(24.,rayLength);
        vec4 starts=vec4(0.,1.,2.,3.);
        vec4 nearLit=texture2D(sunlitAir,airUV);
        vec4 farLit=texture2D(sunlitAir,airUV+vec2(0.,.5));
        float sunLength=dot(nearLit,clamp(extent-2.*starts,0.,2.));
        sunLength+=dot(farLit,clamp(extent-8.-4.*starts,0.,4.));
        float alignment=max(0.,dot(-vViewPosition/rayLength,directionalLights[0].direction));
        float forwardGlow=pow(alignment,4.);
        float phaseFog=${desert ? '.026+.108*forwardGlow+.26*pow(forwardGlow,5.)' : '.021+.132*forwardGlow+.47*pow(forwardGlow,6.)'};
        float extinction=exp(-${desert ? '.021' : '.026'}*extent);
        vec3 scatter=directionalLights[0].color*(phaseFog*(1.-extinction)*sunLength/extent);
        ${desert ? 'scatter*=vec3(1.,.78,.53);' : ''}
        outgoingLight=outgoingLight*mix(1.,extinction,.28)+scatter;
      }
      #endif
      #include <opaque_fragment>
      `,
      )
  }
  function dispose() {
    uniforms.lightDepth.value = field.value = null
    target.dispose()
    quad.geometry.dispose()
    mat.dispose()
  }
  return { update, shade, dispose, field, key: (desert ? '-sand' : '-forest') + height }
}
