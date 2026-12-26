import * as T from 'three'
import { finishTile } from './finishes.mjs'

// Four back walls and four side walls share a texture. The apparent depth
// comes from intersecting a view ray with each room, including the ceiling.
function workstations(texture) {
  const map = texture(1024, 320, (c) => {
    let seed = 1579
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    function box(x, y, w, h, color) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(256 * (i % 4), 160 * Math.floor(i / 4))
      c.beginPath()
      c.rect(0, 0, 256, 160)
      c.clip()
      const glow = c.createLinearGradient(0, 0, 0, 160)
      for (const [y, color] of [
        [0, '#75736a'],
        [0.14, '#e3e4ce'],
        [0.67, '#7a827f'],
        [1, '#1b1d24'],
      ])
        glow.addColorStop(y, color)
      box(0, 0, 256, 160, glow)
      for (let x = 0; x < 256; x += 36) {
        box(x, 0, 1, 160, '#20232e64')
        box(x + 1, 0, 1, 160, '#ffffff40')
      }
      box(0, 25, 256, 4, '#4a5156')
      box(0, 26, 256, 1, '#989a97')
      box(0, 79, 256, 4, '#bab4a2')
      for (let x = 0; x < 256; x += 48) {
        box(x + 16, 4, 26, 15, '#777c77')
        for (let j = 0; j < 4; j++) box(x + 17, 5 + j * 3, 24, 1, '#363d47')
      }
      if (i === 0 || i === 2 || i === 6) {
        for (let j = 0; j < 3; j++) {
          const x = 14 + j * 71,
            y = 36 + (j % 2) * 8
          box(x - 2, y + 3, 70, 47, '#20202669')
          box(x, y, 66, 43, '#15191b')
          box(x + 2, y + 2, 62, 39, '#1f5166')
          for (let k = 0; k < 44; k++) {
            box(
              x + 5 + rand() * 48,
              y + 4 + rand() * 32,
              rand() * 11 + 1,
              rand() * 2 + 1,
              k % 4 ? '#69b2bd' : '#fffacc',
            )
          }
          box(x + 32, y + 43, 4, 19, '#232526')
          box(x + 5, 89, 49, 6, '#141921')
        }
        box(0, 94, 256, 10, '#222933')
        box(0, 95, 256, 3, '#5e6264')
        for (let x = 0; x < 256; x += 61) {
          box(x, 103, 24, 40, '#303a43')
          box(x + 2, 107, 20, 11, '#56646d')
          box(x + 2, 121, 20, 15, '#465058')
        }
      } else {
        for (let j = 0; j < 5; j++) {
          const x = 5 + j * 48
          if (j === i % 4) {
            box(x, 37, 45, 112, '#383f41')
            box(x + 2, 39, 41, 108, '#767672')
            box(x + 8, 45, 29, 41, '#172a32')
            box(x + 9, 91, 5, 12, '#dbccab')
            continue
          }
          const y = 34 + rand() * 17
          box(x, y, 42, 121, '#1c2028')
          box(x + 1, y + 1, 40, 2, '#9e9e94')
          for (let k = 0; k < 11; k++) {
            const sy = y + 6 + 8 * k
            box(x + 2, sy, 38, 7, k % 3 ? '#3f4954' : '#616671')
            box(x + 8, sy + 2, 23, 3, '#161d25')
            box(x + 4, sy + 3, 2, 2, rand() > 0.68 ? '#ffa760' : '#9ceeff')
            box(x + 32, sy + 3, 5, 2, '#939497')
          }
        }
      }
      for (let x = 0; x < 256; x += 64) {
        box(x, 0, 5, 160, '#11192824')
        box(x, 0, 1, 160, '#1a22254d')
      }
      box(0, 0, 256, 4, '#363634')
      box(0, 148, 256, 12, '#1e2427')
      c.restore()
    }
  })
  map.anisotropy = 2
  return map
}

export function labGlass(scene, texture) {
  const wall = workstations(texture)
  const m = new T.MeshStandardMaterial({ roughness: 0.16, metalness: 0.85, envMapIntensity: 1.34 })
  scene.userData.disposeLab = () => {
    wall.dispose()
    m.dispose()
  }
  m.onBeforeCompile = (shader) => {
    shader.uniforms.roomWall = { value: wall }
    shader.uniforms.weather = { value: finishTile() }
    const common = 'varying vec4 vRoom; varying vec3 vAngle;\n'
    shader.vertexShader =
      common +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 panelSite=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 toPane=panelSite-cameraPosition;
      vec3 facing=normalize(vec3(normal.x,.0001,normal.z));
      vec3 tangent=vec3(-facing.z,0.,facing.x);
      vAngle=vec3(dot(tangent,toPane),toPane.y,-dot(facing,toPane));
      vRoom=vec4(uv.xy,length(instanceMatrix[1].xyz),dot(instanceMatrix[3].xyz,vec3(.71,1.3,.82)));
    `,
      )
    shader.fragmentShader =
      common +
      'uniform sampler2D roomWall,weather;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 pane=vRoom.xy;
      vec2 st=vec2(fract(pane.x),pane.y);
      float roomID=floor(pane.x);
      float choice=fract(roomID*.38197+vRoom.w*.17);
      float variant=floor(choice*4.);
      vec3 beam=normalize(vAngle);
      vec3 ray=vec3(beam.x/3.45,beam.y/max(.45,vRoom.z),max(.025,beam.z)/1.52);
      vec3 entry=vec3(st,0.);
      vec3 crossing=abs((step(vec3(0.),ray)-entry)/max(abs(ray),vec3(.0001)));
      vec3 hit=clamp(entry+ray*min(min(crossing.x,crossing.y),crossing.z),0.,1.);
      bool endWall=crossing.z<crossing.x;
      vec2 local=vec2(endWall?hit.x:hit.z,hit.y);
      vec2 atlas=(vec2(variant,endWall?1.:0.)+mix(vec2(.014,.033),vec2(.986,.973),local))*vec2(.25,.5);
      vec3 inside=texture2D(roomWall,atlas).rgb*(endWall?.58:.33);
      if(crossing.y<min(crossing.z,crossing.x)){
        vec2 grid=abs(fract(hit.xz*vec2(4.,3.))-.5);
        float seam=1.-smoothstep(.45,.49,max(grid.x,grid.y));
        float lamp=(1.-smoothstep(.073,.095,grid.y))*(1.-smoothstep(.34,.39,grid.x));
        inside=vec3(.018+.025*seam+step(.5,hit.y)*(.064+lamp*2.2));
      }
      vec3 lampColor=mix(vec3(.64,.86,1.),vec3(1.,.59,.27),step(.47,choice));
      inside*=lampColor*mix(.19,1.,step(.18,choice));
      float cosine=abs(beam.z);
      float through=smoothstep(.02,.77,cosine);
      vec2 meter=vec2(pane.x*3.45,pane.y*vRoom.z);
      vec4 grit=texture2D(weather,meter*.42);
      float frost=1.-smoothstep(.014,.28,min(st.y,1.-st.y)*vRoom.z+.68*(grit.b-.48));
      frost*=.27+.61*grit.r;
      float streak=texture2D(weather,meter*vec2(1.5,.094)).b;
      float post=abs(fract(pane.x*4.+.5)-.5);
      float border=1.-smoothstep(.021,.026,post);
      float transom=1.-smoothstep(.009,.016,abs(pane.y-.79)*vRoom.z);
      vec3 paneColor=outgoingLight*(1.21-.52*through)+inside*(.132+.354*through);
      float screen=step(.71,fract(choice*3.69))*(1.-smoothstep(.34,.38,pane.y-.27*choice));
      float ribs=.5+.5*sin(pane.y*198.);
      paneColor*=1.-screen*(.53+.39*ribs);
      paneColor*=.74+.49*streak;
      paneColor+=vec3(.08,.107,.12)*screen;
      float sash=smoothstep(.08,.13,pane.y);
      paneColor*=.36+.64*sash;
      paneColor+=vec3(.14,.22,.27)*frost+vec3(.024)*grit.g;
      outgoingLight=mix(paneColor,vec3(.013,.019,.024),max(border,transom)*.85);
      #include <opaque_fragment>
    `,
      )
  }
  return m
}
