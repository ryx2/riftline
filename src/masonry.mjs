import { finishTile } from './finishes.mjs'

// Reuse the roughness and cloud channels of the equipment texture. Stains
// belong to the world so adjacent pieces of the same wall weather together.
const cache = new WeakMap()
export function masonry(source, plaster, round) {
  const coated = plaster && source.name.includes('_wall_')
  const profile = !coated ? 'trim' : round ? 'tower' : 'rampart'
  const m = source.clone()
  m.customProgramCacheKey = () => 'fort-stone-' + profile
  m.onBeforeCompile = (shader) => {
    shader.uniforms.dirt = { value: finishTile() }
    shader.vertexShader =
      'varying vec3 vFort;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vFort=(instanceMatrix*vec4(position,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      'varying vec3 vFort; uniform sampler2D dirt;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 plane = vec2(vFort.x+vFort.z,vFort.y);
      vec4 dust=texture2D(dirt,plane*vec2(.078,.135));
      float trickle=texture2D(dirt,plane*vec2(.32,.019)).b;
      float stain=texture2D(dirt,plane*vec2(.97,.061)).b;
      float hue=dot(diffuseColor.rgb,vec3(.21,.72,.07));
      float age=clamp(dust.b*.42+trickle*.39+stain*.19,0.,1.);
      float level=vFort.y+(age-.5)*2.7+(hue-.25)*.26;
      float foot=1.-smoothstep(-.1,1.15,level);
      float drip=smoothstep(.48,.64,age);
      vec3 sandstone=diffuseColor.rgb*vec3(1.05,.94,.84);
      // Traces of mineral salts and streaks deposited by rain.
      sandstone*=mix(vec3(1.1,1.02,.98),vec3(.48,.45,.43),drip);
      sandstone*=mix(vec3(1.),vec3(.54,.46,.36),foot);
      float tide=1.-smoothstep(1.06,1.085,vFort.y+.042*(stain-.5));
      float chalk=1.-smoothstep(.013,.025,abs(vFort.y+.022*stain-1.155));
      float worn=smoothstep(.25,.54,dust.r*.42+stain*.43+hue*.39);
      vec3 pigment=mix(vec3(.16,.34,.39),vec3(.53,.174,.076),smoothstep(-.9,.9,vFort.z));
      sandstone*=mix(vec3(1.),pigment,tide*worn*.66);
      sandstone+=vec3(.13,.12,.085)*chalk*worn;
      // The tops catch more skylight. The arch tunnel is sheltered.
      float arch=1.-smoothstep(.8,1.84,abs(vFort.z));
      arch*=1.-smoothstep(1.67,2.63,abs(vFort.x));
      arch*=1.-smoothstep(3.8,4.95,vFort.y);
      float light=mix(.54,1.07,smoothstep(.0,5.6,vFort.y));
      diffuseColor.rgb=sandstone*light*(1.-arch*.59);
    `,
      )
  }
  if (coated) coat(m, plaster, round)
  return m
}

// Near the camera, split up the large scanned boulders with fine speckling.
// The textured surface is shared across all instances.
export function granite(source) {
  if (cache.has(source)) return cache.get(source)
  const m = source.clone()
  m.customProgramCacheKey = () => 'granite'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.stoneDust = { value: finishTile() }
    shader.vertexShader =
      'varying vec3 vRock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vRock=(instanceMatrix*vec4(position,1.)).xyz;
    `,
      )
    shader.fragmentShader =
      'varying vec3 vRock; uniform sampler2D stoneDust;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 plane=vec2(vRock.x+.72*vRock.z,vRock.y+.46*vRock.z);
      vec4 grit=texture2D(stoneDust,plane*1.15);
      vec4 pores=texture2D(stoneDust,plane*3.55);
      float value=dot(diffuseColor.rgb,vec3(.25,.6,.15));
      float crust=smoothstep(.13,.71,grit.b*.65+grit.r*.35);
      diffuseColor.rgb=mix(vec3(value),diffuseColor.rgb,.72)*(.48+.66*crust+.48*pores.r);
      diffuseColor.rgb+=vec3(.075,.061,.042)*smoothstep(.67,.86,pores.r);
      diffuseColor.rgb*=.39+.61*smoothstep(.0,.77,vRock.y);
    `,
      )
  }
  cache.set(source, m)
  return m
}

// Winter cover accumulates on upward-facing rock ledges. The source
// material stays immutable when another map uses the same glTF.
const snowCache = new WeakMap()
export function frosted(source) {
  if (snowCache.has(source)) return snowCache.get(source)
  const m = source.clone()
  m.customProgramCacheKey = () => 'frosted-stone'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.flakes = { value: finishTile() }
    shader.vertexShader =
      'varying vec3 vStone;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vStone=(instanceMatrix*vec4(position,1.)).xyz;
   `,
      )
    shader.fragmentShader =
      'varying vec3 vStone; uniform sampler2D flakes;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
     #include <normal_fragment_maps>
     vec3 nStone=inverseTransformDirection(normal,viewMatrix);
     vec4 dust=texture2D(flakes,(vStone.xz+vStone.y*.32)*.64);
     float ridge=nStone.y+dust.b*.48+dust.r*.16;
     float frost=smoothstep(.58,.87,ridge);
     float ash=dot(diffuseColor.rgb,vec3(.25,.65,.1));
     diffuseColor.rgb=mix(vec3(.62,.68,.75)*ash,vec3(.69,.8,.94)*(.61+.64*dust.r),frost);
     diffuseColor.rgb*=.58+.42*smoothstep(0.,.35,vStone.y);
   `,
      )
  }
  snowCache.set(source, m)
  return m
}

// Project limewash in metres, independent of the UV scale of the scanned
// masonry. Six repeats around a battery keep the texture continuous at +/- pi.
function coat(m, plaster, round) {
  const base = m.onBeforeCompile
  m.onBeforeCompile = (shader) => {
    base(shader)
    shader.uniforms.renderPaint = { value: plaster.paint }
    shader.uniforms.renderRelief = { value: plaster.relief }
    if (round)
      shader.vertexShader =
        'varying vec2 vRadial;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvRadial=(mat3(instanceMatrix)*position).xz;',
        )
    shader.fragmentShader =
      (round ? 'varying vec2 vRadial;\n' : '') +
      'uniform sampler2D renderPaint,renderRelief;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec3 outwardWall=nonPerturbedNormal*mat3(viewMatrix);
      ${
        round
          ? `
      vec2 radial=normalize(vRadial);
      vec2 uvCoat=vec2(atan(radial.x,radial.y)*.95492966,vFort.y*.31);
      vec2 axis=vec2(radial.y,-radial.x);
      `
          : `
      vec2 uvCoat=plane*vec2(.28,.322);
      vec2 axis=vec2(outwardWall.z,-outwardWall.x);
      axis*=sign(axis.x+axis.y);
      `
      }
      // Let the substrate break through in broad patches. The second scale
      // of wear hides the repeat of the photographed brickwork.
      float erosion=texture2D(dirt,vFort.xz*.087+vFort.y*vec2(.046,-.17)).b;
      uvCoat.y+=(erosion-.5)*.115;
      vec3 lime=texture2D(renderPaint,uvCoat).rgb;
      vec3 detail=texture2D(renderRelief,uvCoat).rgb*2.-1.;
      float tideLine=vFort.y+.027*(dust.r-.5)+.02*(stain-.5);
      float salt=smoothstep(.0,.56,level);
      float washed=age*.34+dust.r*.08+lime.g*.36+.18*hue+erosion*.33;
      float bond=smoothstep(.426,.478,washed);
      float coatWeight=bond*salt*(1.-smoothstep(2.9,5.6,level))*(1.-smoothstep(.14,.52,abs(outwardWall.y)));
      vec3 plasterColor=lime*vec3(1.24,1.02,.83);
      vec3 stripe=mix(vec3(.143,.52,.64),vec3(.78,.269,.164),smoothstep(-1.,1.,vFort.z));
      float paint=1.-smoothstep(1.055,1.08,tideLine);
      paint+=1.-smoothstep(.011,.024,abs(tideLine-1.165));
      plasterColor*=mix(vec3(1.),stripe,paint*smoothstep(.41,.508,washed));
      plasterColor*=mix(.63,1.,salt)*mix(1.1,.62,drip);
      diffuseColor.rgb=mix(diffuseColor.rgb,plasterColor*light*(1.-arch*.59),coatWeight*.92);
      vec3 delta=vec3(detail.x*axis.x,detail.y,detail.x*axis.y);
      vec3 coatNormal=normalize(nonPerturbedNormal+mat3(viewMatrix)*delta*.9);
      normal=normalize(mix(normal,coatNormal,coatWeight*.78));
    `,
      )
  }
}
