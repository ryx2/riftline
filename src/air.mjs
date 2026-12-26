// Integrate sunlight only over the visible segment of air in front of a
// surface. With an orthographic shadow map we can interpolate in light space
// and reuse the caster depth that's already bound for the surface.
export function forestAir(shader, samples) {
  const shared = 'varying vec3 vSunOrigin;\n'
  const condition = '#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0'
  shader.vertexShader =
    shared +
    shader.vertexShader.replace(
      '#include <shadowmap_vertex>',
      `
    #include <shadowmap_vertex>
    ${condition}
      vSunOrigin=(directionalShadowMatrix[0]*vec4(cameraPosition,1.)).xyz;
    #endif
  `,
    )
  shader.fragmentShader =
    shared +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    ${condition}
      float pathLength=max(length(vViewPosition),.001);
      vec3 lineOfSight=-vViewPosition/pathLength;
      float alignment=max(0.,dot(lineOfSight,directionalLights[0].direction));
      // Limit the column to the clearing and dither its samples in screen
      // space so shadow edges do not form bands between branches.
      float rangeFog=min(24.,pathLength);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 strideFog=(vDirectionalShadowCoord[0].xyz-vSunOrigin)*(rangeFog/(pathLength*${samples}.));
      vec3 atFog=vSunOrigin+strideFog*(.21+.58*jitter);
      float visibility=0.;
      for(int tapFog=0;tapFog<${samples};tapFog++){
        visibility+=texture2DCompare(directionalShadowMap[0],atFog.xy,atFog.z-.0002);
        atFog+=strideFog;
      }
      float forwardGlow=pow(alignment,4.);
      float phaseFog=.021+.132*forwardGlow+.47*pow(forwardGlow,6.);
      float extinction=exp(-.026*rangeFog);
      vec3 scatter=directionalLights[0].color*phaseFog*(1.-extinction)*visibility/${samples}.;
      outgoingLight=outgoingLight*mix(1.,extinction,.28)+scatter;
    #endif
    #include <opaque_fragment>
  `,
    )
}
