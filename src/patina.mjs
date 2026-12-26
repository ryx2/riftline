import * as T from 'three'
import { finishTile } from './finishes.mjs'

// One byte per shared vertex. Caps keep planar grain while the cylinder
// side uses its continuous UV strip. Don't bevel custom or pre-rounded meshes.
export function markProfile(geometry) {
  if (geometry.hasAttribute('siteProfile')) return
  const { position, normal } = geometry.attributes
  const kind = new Uint8Array(position.count)
  if (geometry.constructor === T.BoxGeometry) kind.fill(1)
  else if (geometry instanceof T.CylinderGeometry) {
    for (let i = 0; i < position.count; i++) if (Math.abs(normal.getY(i)) < 0.999) kind[i] = 2
  }
  geometry.setAttribute('siteProfile', new T.BufferAttribute(kind, 1))
}

export function patina(shader, name, scale) {
  const steel = name.startsWith('metal') || name.startsWith('rusty')
  const wood = name.startsWith('wood')
  const radius = steel ? '.011' : wood ? '.016' : '.034'
  shader.uniforms.siteWear = { value: finishTile() }
  shader.vertexShader =
    'attribute float siteProfile; varying vec4 vEdge;\n' +
    shader.vertexShader.replace(
      '// Surface projection',
      `
  vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vEdge=vec4(0.,0.,100.,100.);
  if(siteProfile==1.){
    vec2 face=n.y>.5?size.xz:n.x>.5?size.zy:size.xy;
    vec2 loc=n.y>.5?position.xz:n.x>.5?position.zy:position.xy;
    vEdge=vec4(loc*face,face*.5);
  }else if(siteProfile==2.){
    // End on a complete tile for large drums. Small pipes keep their grain density.
    float arc=1.57079633*(size.x+size.z);
    float period=${scale.toFixed(2)};
    if(arc>period*.75)arc=floor(arc/period+.5)*period;
    st=vec2(uv.x*arc+instanceMatrix[3].x+instanceMatrix[3].z,scaled.y);
  }
  `,
    )
  shader.fragmentShader =
    'uniform sampler2D siteWear; varying vec4 vEdge;\n' +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 metres=vMapUv*${scale.toFixed(2)};
   vec4 grit=texture2D(siteWear,metres*.69);
   vec2 dripUv=vec2(vSite.x+.71*vSite.z,vSite.y)*vec2(.41,.056);
   float runoff=texture2D(siteWear,dripUv).b;
   float erosion=grit.r*.59+grit.b*.41;
   float damp=smoothstep(.49,.73,runoff+.28*(grit.b-.5));
   float foot=1.-smoothstep(-.12,.88,vSite.y+.54*(runoff-.5));
   float stain=clamp(.68*damp+.59*foot,0.,1.);
   diffuseColor.rgb*=mix(vec3(1.05),vec3(.61,.55,.49),stain)*(.71+.58*grit.r);
   vec2 gap=vEdge.zw-abs(vEdge.xy);
   float width=min(${radius},.42*min(vEdge.z,vEdge.w))*(.65+.86*erosion);
   vec2 pixelWidth=max(fwidth(vEdge.xy),vec2(.0001));
   vec2 lip=(1.-smoothstep(vec2(0.),vec2(width)+pixelWidth*.43,gap))*min(vec2(1.),width*1.6/pixelWidth);
   float rim=max(lip.x,lip.y);
   float chipped=smoothstep(.54,.77,erosion+rim*.09+grit.g*.27);
   float exposed=rim*(.046+.954*chipped);
   vec3 raw=${steel ? 'vec3(.28,.262,.235)' : wood ? 'vec3(.35,.196,.083)' : 'vec3(.48,.399,.31)'};
   diffuseColor.rgb=mix(diffuseColor.rgb,raw,exposed*.43);
 `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor+(grit.b-.5)*.47-stain*.095-exposed*${steel ? '.24' : '.09'},.24,.99);
 `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
   #include <normal_fragment_maps>
   // TBN is already in view space, following even tilted and rotated beams.
   normal=normalize(normal+tbn*vec3(sign(vEdge.xy)*lip*(.67+.29*chipped),0.));
 `,
      )
}
