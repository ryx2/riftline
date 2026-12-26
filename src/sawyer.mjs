import * as T from 'three'

// Keep the sawn face and the outer bark on one instanced cylinder. The
// offsets come from the center of each round so adjacent cuts age differently.
export function lumberMaterial(atlas) {
  const material = new T.MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.timber = { value: atlas }
    const declarations = 'varying vec3 vTimber; varying vec2 vBark; varying float vCut;\n'
    shader.vertexShader =
      declarations +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vCut=abs(normal.y);
    vTimber=vec3(position.xz*2.,fract(dot(instanceMatrix[3].xyz,vec3(.636,.578,.244))));
    vBark=uv;
  `,
      )
    shader.fragmentShader =
      declarations +
      'uniform sampler2D timber;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 uvWood=vec2(.343,.012)+vBark*.308;
   vec3 albedo=texture2D(timber,uvWood).rgb;
   if(vCut>.5){
     vec2 p=vTimber.xy;
     float radius=length(p);
     float rings=length(p+vec2(vTimber.z*.22,-.114)+albedo.r*.073);
     float grain=sin(rings*101.+sin(rings*17.)*.73);
     float edge=smoothstep(.70,.83,radius+albedo.g*.18);
     float crack=abs(sin(atan(p.y,p.x)*3.+vTimber.z*6.+albedo.r*.49));
     float split=(1.-smoothstep(.01,.057,crack))*smoothstep(.33,.78,radius);
     vec3 heart=vec3(.58,.364,.179)*(.81+albedo.r*1.32+grain*.092-split*.65);
     albedo=mix(heart,albedo*.82,edge);
   }
   diffuseColor.rgb*=albedo*1.31;
  `,
      )
  }
  return material
}

// A cut sheet follows the pile across the top and over both faces.
// Each tie cinches the material, leaving looser pleats between lashings.
export function coverPile(root, x, z, length, width, yaw, h, tint, seed) {
  const cols = 32,
    rows = 16
  const geo = new T.PlaneGeometry(1, 1, cols, rows)
  const pos = geo.attributes.position
  const colors = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = (j / rows) * 2 - 1
      const side = Math.sign(v),
        drop = Math.max(0, Math.abs(v) - 0.5) * 2
      const crease = Math.sin(19 * u + v * 1.41 + seed) * 0.043 + Math.sin(51 * u + v * 1.8) * 0.012
      const strap = i === 5 || i === 27
      const height = h + 0.08 + crease - drop * (0.74 + 0.46 * Math.cos(8 * u + seed) + 0.11 * side)
      const depth = side * (Math.min(1, 2 * Math.abs(v)) * (width / 2 + 0.205) + drop * (crease - 0.06))
      pos.setXYZ(j * (cols + 1) + i, (u - 0.5) * (length + 0.08), height, depth)
      const value = (1 + crease * 2.4) * (strap || !i || i === cols || !j || j === rows ? 0.34 : 1)
      colors.push(value, value, value)
    }
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const tarp = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color: tint, vertexColors: true, side: T.DoubleSide, roughness: 0.69 }),
  )
  tarp.position.set(x, 0, z)
  tarp.rotation.y = yaw
  tarp.castShadow = tarp.receiveShadow = true
  root.add(tarp)
}
