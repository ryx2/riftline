import * as T from 'three'
import { finishTile } from './finishes.mjs'

// Keep the sawn face and the outer bark on one instanced cylinder. The
// offsets come from the center of each round so adjacent cuts age differently.
export function lumberMaterial(atlas) {
  const material = new T.MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wear = { value: finishTile() }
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
      'uniform sampler2D timber, wear;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec2 uvWood=vec2(.343,.012)+vBark*.308;
   vec3 bark=texture2D(timber,uvWood).rgb;
   vec2 p=vTimber.xy;
   float seed=vTimber.z;
   vec4 saw=texture2D(wear,p*.49+seed);
   vec3 albedo=bark*1.7+vec3(.032,.021,.011);
   // Eccentric growth rings, narrow pale sapwood and radial checks. Fade
   // fine marks before their period drops below a pixel.
   vec2 center=p+vec2(seed-.5,.34-seed*seed)*.36;
   float ring=length(center*vec2(1.,.93))*(72.+seed*42.)+saw.b*5.;
   float latewood=pow(.5+.5*cos(ring),4.)*(1.-smoothstep(1.6,4.,fwidth(ring)));
   float r=length(p)+.12*(saw.b-.5)+.055*(saw.r-.5);
   float crack=abs(sin(atan(center.y,center.x)*2.+seed*16.+saw.b*.49));
   float check=(1.-smoothstep(.017,.046+fwidth(crack)*.18,crack))*smoothstep(.22+seed*.4,.85,r);
   if(vCut>.5){
     vec3 cut=mix(vec3(.52,.29,.139),vec3(.75,.50,.28),smoothstep(.49,.78,r+saw.b*.08));
     cut*=.40+.57*saw.b+.60*saw.r-latewood*.28-check*.58;
     cut+=saw.g*.22;
     albedo=mix(cut,albedo,smoothstep(.851,.903,r));
   }
   diffuseColor.rgb*=albedo*1.37;
  `,
      )
  }
  return material
}

// The hem, twin rows of stitching and strap webbing share a single
// surface with the cloth so they follow the folds without depth fighting.
function canvas(tint) {
  const m = new T.MeshStandardMaterial({ color: tint, side: T.DoubleSide, roughness: 0.91 })
  m.customProgramCacheKey = () => 'logging-canvas'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.weave = { value: finishTile() }
    const shared = 'varying vec2 vCloth;\n'
    shader.vertexShader =
      shared + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCloth=uv;')
    shader.fragmentShader =
      shared +
      'uniform sampler2D weave;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec4 fiber=texture2D(weave,vCloth*2.7);
   float stain=texture2D(weave,vCloth*.84).b;
   vec2 hem=min(vCloth,1.-vCloth);
   float border=min(hem.x,hem.y);
   float distBand=abs(hem.x-.15625);
   float aa=min(.016,fwidth(vCloth.x)*.53);
   float fold=sin(vCloth.x*102.+stain*12.+vCloth.y*7.)*.06+sin(vCloth.y*48.+fiber.b*5.)*.04;
   float bleaching=smoothstep(.23,.75,stain+fiber.r*.21);
   vec3 canvasColor=mix(diffuseColor.rgb,vec3(.48,.39,.26),.06+bleaching*.29);
   canvasColor*=.31+fiber.a*.44+fiber.r*.38+fiber.b*.64+fold;
   canvasColor+=vec3(.29,.23,.14)*fiber.g;
   canvasColor*=.46+.54*smoothstep(.011,.017,border);
   float seam=1.-smoothstep(.0007,.0022+aa,abs(border-.017));
   float stitches=smoothstep(.21,.42,fract((hem.x+hem.y)*138.));
   canvasColor+=seam*stitches*vec3(.24,.18,.09);
   float band=1.-smoothstep(.014-aa,.014+aa,distBand);
   float trim=1.-smoothstep(.0008,.0018+aa,abs(distBand-.01));
   vec3 belt=vec3(.081,.072,.048)*(.4+fiber.a+fiber.b*.43)+vec3(.45,.34,.18)*trim*stitches;
   float contact=.53+.47*smoothstep(.013,.027,distBand);
   diffuseColor.rgb=mix(canvasColor*contact,belt,band);
 `,
      )
  }
  return m
}

// A cut sheet follows the pile across the top and over both faces.
// Each tie cinches the material, leaving looser pleats between lashings.
export function coverPile(root, x, z, length, width, yaw, h, tint, seed, tieDown) {
  const cols = 32,
    rows = 16
  const geo = new T.PlaneGeometry(1, 1, cols, rows)
  const pos = geo.attributes.position

  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = (j / rows) * 2 - 1
      const side = Math.sign(v),
        drop = Math.max(0, Math.abs(v) - 0.5) * 2
      const tie = Math.min(Math.abs(i - 5), Math.abs(i - 27))
      const compression = Math.exp(-tie * tie * 0.68)
      const slack = 1 - compression
      const pleat = Math.sin(43 * u + seed + 2.7 * v) + 0.64 * Math.sin(79 * u - 1.6 * v + seed * 5)
      const crease = Math.sin(19 * u + v * 1.41 + seed) * 0.034 + pleat * 0.041 * slack
      const hang = 0.76 + 0.31 * Math.cos(8 * u + seed) + 0.17 * Math.sin(21 * u + side * seed) + side * 0.13
      const height = h + 0.098 + crease - 0.076 * compression - drop * hang
      const bulge = (0.049 * pleat + 0.12 * Math.sin(3.14 * drop)) * slack
      const depth =
        side * (Math.min(1, 2 * Math.abs(v)) * (width / 2 + 0.204 - 0.035 * compression) + drop * bulge)
      if (tie === 0 && drop === 1) tieDown((u - 0.5) * (length + 0.08), height, depth)
      pos.setXYZ(
        j * (cols + 1) + i,
        (u - 0.5) * (length + 0.08) + 0.042 * drop * pleat * slack,
        height,
        depth,
      )
    }
  }
  geo.computeVertexNormals()
  const tarp = new T.Mesh(geo, canvas(tint))
  tarp.position.set(x, 0, z)
  tarp.rotation.y = yaw
  tarp.castShadow = tarp.receiveShadow = true
  root.add(tarp)
}
