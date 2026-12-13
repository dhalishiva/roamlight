import * as T from 'three'
import { textures } from './assets'

export function pavement(texture, id, night) {
  const mat = new T.MeshLambertMaterial({ map: texture })
  const uniforms = mat.userData
  uniforms.time = { value: 0 }
  uniforms.screen = { value: new T.Vector2() }
  uniforms.reflection = { value: null }
  uniforms.reflecting = { value: 0 }
  uniforms.wetness = { value: id === 4 ? 0.86 : id === 1 ? 0.74 : 0.05 }
  uniforms.ny = { value: id === 0 ? 1 : 0 }
  for (const [name, file] of Object.entries({
    tar: 'Asphalt012',
    slab: 'Concrete031',
    grass: 'Grass001',
    boards: 'Planks013',
    cobbles: 'PavingStones070',
  }))
    uniforms[name] = { value: textures.get(file) }
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader =
      'varying vec3 terrainPoint;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nterrainPoint=(modelMatrix*vec4(position,1.)).xyz;',
      )
    s.fragmentShader =
      `varying vec3 terrainPoint;
   uniform sampler2D tar,slab,grass,boards,cobbles,reflection;
   uniform float time,wetness,reflecting,ny;
   uniform vec2 screen;
   ` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
   vec2 p=terrainPoint.xz;
   vec3 key=texture2D(map,vMapUv).rgb;
   float water=smoothstep(.08,.19,key.b-key.r);
   float greenery=smoothstep(.04,.10,key.g-key.r);
   float road=1.-smoothstep(.14,.32,key.r);
   float lightness=texture2D(slab,p*.19).r;
   vec3 gritty=texture2D(tar,p*.32).rgb;
   vec3 surface;
   float dist=distance(cameraPosition,terrainPoint);
   vec2 bridge=p-vec2(195.,-12.);
   vec2 deck=vec2(dot(bridge,vec2(.691,.723)),dot(bridge,vec2(.723,-.691)));
   float wood=ny*step(abs(deck.y),3.03)*step(37.,deck.x)*step(deck.x,1024.);
   if(wood>.5){
     vec2 uv=deck.yx*vec2(.35,.58);
     float seam=abs(fract((deck.y+.02)*.68)-.5);
     float screws=length(vec2((seam-.424)*1.47,(fract(deck.x*5.8)-.5)*.17));
     surface=texture2D(boards,uv).rgb*1.8*vec3(1.,.92,.82);
     surface*=.69+.38*smoothstep(.0,.012,.5-seam);
     surface*=1.-.41*(1.-smoothstep(.013,.018,screws))*(1.-smoothstep(4.,9.,dist));
     surface*=.8+.22*smoothstep(0.,.6,3.-abs(deck.y));
   }else{
     vec2 line=abs(fract(p*.83)-.5);
     float crack=smoothstep(.49,.499,max(line.x,line.y))*(1.-smoothstep(4.,24.,dist));
     vec3 sidewalk=key*(.27+lightness*1.7+gritty.r*.74)*(1.-.36*crack);
     vec3 stone=texture2D(cobbles,p*.38).rgb;
     sidewalk=mix(sidewalk,stone,.17);
     vec3 asphalt=gritty*1.45*vec3(.92,.98,1.05)+.008;
     surface=mix(sidewalk,asphalt,road);
     surface=mix(surface,texture2D(grass,p*.35).rgb*1.13,greenery);
     if(key.r>.84)surface=key*.74;
   }
   float damp=wetness*(1.-greenery)*(.38+.62*smoothstep(.03,.17,lightness));
   diffuseColor.rgb=surface*(1.-damp*.36);
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    vec2 screenUV=gl_FragCoord.xy/screen;
    vec2 ripple=texture2D(slab,p*.17+vec2(time*.018,0.)).rg-vec2(.135);
    vec2 ripple2=texture2D(tar,p*.085-vec2(.012,.022)*time).gb-vec2(.05);
    vec2 offset=(ripple*.19+ripple2*.6)*vec2(.35,1.);
    vec2 uvReflection=vec2(screenUV.x,1.-screenUV.y)+offset*mix(.23,1.12,water);
    vec3 mirror=texture2D(reflection,clamp(uvReflection,.002,.998)).rgb;
    float grazing=1.-smoothstep(.02,.92,abs(normalize(cameraPosition-terrainPoint).y));
    vec3 river=mix(vec3(.037,.116,.158),mirror,.72*reflecting);
    outgoingLight=mix(outgoingLight,mirror,reflecting*damp*grazing*.38);
    outgoingLight=mix(outgoingLight,river,water*(1.-wood));
    #include <opaque_fragment>
   `,
        )
  }
  return mat
}
