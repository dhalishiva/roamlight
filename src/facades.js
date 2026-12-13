import * as T from 'three'
import { textures, skies } from './assets'
import { random } from './terrain'
import { kit } from './landmarks'

// Use local wall coordinates in metres. Never stretch a single window across a long wall.
export function cityBlocks(data, id, night, cx, cz) {
  const pos = [],
    uv = [],
    style = [],
    height = []
  const details = kit()
  const exteriors = [
    [0, 0, 2, 4, 6],
    [3, 3, 4, 6, 0],
    [1, 1, 1, 2],
    [6, 3, 4, 5],
    [2, 2, 0, 1, 4],
    [3, 1, 4, 6],
  ]
  const lobby = [
    [0, 1, 3],
    [2, 2, 1],
    [0, 0, 3, 1],
    [1, 1, 0],
    [3, 3, 1, 0],
    [2, 1, 1, 0],
  ]
  const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)]
  const corners = [
    [0, 0],
    [1, 0],
    [0, 1],
    [0, 1],
    [1, 0],
    [1, 1],
  ]
  for (let [h, r] of data.b) {
    const rn = random(Math.floor(r.x * 12831 + r.z * 9409) | 0)
    rn()
    if (h < 5) h = 5 + Math.floor(rn() * (id === 0 ? 12 : 5)) * 3.4
    const kind =
      h > 62 ? pick([4, 4, 5, 6, night ? 7 : 5], rn) : pick(exteriors[id], rn)
    const shade = 0.75 + rn() * 0.5
    const points = []
    const close =
      Math.abs(r.x - cx) < r.w + 240 && Math.abs(r.z - cz) < r.d + 240
    const shop = h > 5.8 ? 3.8 : 0
    const sign = T.ShapeUtils.isClockWise(
      Array.from(
        { length: r.length / 2 },
        (_, i) => new T.Vector2(r[2 * i], r[2 * i + 1]),
      ),
    )
      ? 1
      : -1
    for (let j = 0; j < r.length; j += 2) {
      const x = r[j],
        z = r[j + 1],
        dx = r[(j + 2) % r.length] - x,
        dz = r[(j + 3) % r.length] - z,
        len = Math.hypot(dx, dz)
      points.push(new T.Vector2(x, z))
      if (len < 0.1) continue
      const f = sign > 0 ? 1 : 0
      const door = len < 4 ? -1 : pick(lobby[id], rn)
      // Wind the face consistently for outward-facing signs.
      for (const [a, b] of corners) {
        pos.push(x + a * dx, b * h, z + a * dz)
        uv.push((f ? a : 1 - a) * len, b * h)
        style.push(kind, door, shade, shop)
        height.push(h, len)
      }
      if (close && len >= 4) {
        const angle = -Math.atan2(dz, dx)
        const cap = kind < 4 ? 0xc5b3a0 : 0x56606b
        details.box(
          cap,
          x + dx * 0.5,
          h - 0.16,
          z + dz * 0.5,
          len + 0.32,
          0.36,
          0.49,
          angle,
        )
        if (shop) {
          details.box(
            0x3b3939,
            x + dx * 0.5,
            3.85,
            z + dz * 0.5,
            len + 0.11,
            0.24,
            0.88,
            angle,
          )
          const count = Math.max(1, Math.round(len / 14))
          for (let k = 0; k < count; k++)
            details.box(
              cap,
              x + (dx * k) / count,
              1.9,
              z + (dz * k) / count,
              0.47,
              3.8,
              0.48,
              angle,
            )
        }
        if (kind === 1 || kind === 3) {
          const rows = 3 * Math.max(1, Math.round((h - shop) / 10))
          for (let k = 1; k < rows; k++)
            details.box(
              cap,
              x + dx * 0.5,
              shop + (k * (h - shop)) / rows,
              z + dz * 0.5,
              len + 0.1,
              0.13,
              0.49,
              angle,
            )
        }
      }
    }
    for (const tri of T.ShapeUtils.triangulateShape(points, []))
      for (const k of tri) {
        const v = points[k]
        pos.push(v.x, h, v.y)
        uv.push(v.x, v.y)
        style.push(8, -1, shade, 0)
        height.push(h, 0)
      }
    if (close && r.w > 7 && r.d > 7) {
      details.box(0x827e76, r.x, h + 1, r.z, 4, 2, 5)
      details.model('pole', 0x423f41, r.x, h + 2.2, r.z, 1.8, 0.45, 1.8)
      if (id === 0 && h > 22 && rn() > 0.53) {
        details.model('pole', 0x624c41, r.x + 4, h + 4, r.z, 3.6, 4, 3.6)
        for (let k = 0; k < 5; k++)
          details.model(
            'pole',
            0x34323a,
            r.x + 4,
            h + 2.5 + k * 0.78,
            r.z,
            3.68,
            0.085,
            3.68,
          )
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            details.box(0x28262c, r.x + 4 + a, h + 1, r.z + b, 0.16, 2.4, 0.16)
      }
    }
  }
  const geo = new T.BufferGeometry()
  for (const [name, array, n] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['wallData', style, 4],
    ['sizeData', height, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(array, n))
  const uniformNames = [
    'homes',
    'shops',
    'glass',
    'stone',
    'steel',
    'lights',
    'pano',
    'concrete',
  ]
  const sources = [
    'tenements',
    'stores',
    'Facade001',
    'Facade021A',
    'Facade006',
    'Facade010',
    skies[id],
    'Concrete031',
  ]
  const uniforms = T.UniformsUtils.clone(T.UniformsLib.fog)
  uniformNames.forEach(
    (k, i) => (uniforms[k] = { value: textures.get(sources[i]) }),
  )
  uniforms.late = { value: night ? 1 : id === 0 ? 0.23 : 0.06 }
  uniforms.tint = {
    value: new T.Color(
      [0xffe2c7, 0x929cd6, 0xffead9, 0xffedce, 0xc7d5dd, 0xdeabe2][id],
    ),
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    fog: true,
    side: T.DoubleSide,
    vertexShader: `#include <fog_pars_vertex>
 attribute vec4 wallData;
 attribute vec2 sizeData;
 varying vec4 info;
 varying vec2 st;
 varying vec3 wp;
 varying vec2 dims;
 void main(){
  st=uv;info=wallData;dims=sizeData;wp=position;
  vec4 mvPosition=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
 }`,
    fragmentShader: `#include <fog_pars_fragment>
 uniform sampler2D homes,shops,glass,stone,steel,lights,pano,concrete;
 uniform float late;
 uniform vec3 tint;
 varying vec4 info;
 varying vec2 st;
 varying vec2 dims;
 varying vec3 wp;
 void main(){
  float type=info.x;
  float y=st.y-info.w;
  vec3 wall;
  vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
  vec3 toEye=normalize(cameraPosition-wp);
  vec3 reflected=reflect(-toEye,n);
  vec2 skyUv=vec2(.5+atan(reflected.z,reflected.x)*.159155,.51+asin(clamp(reflected.y,-1.,1.))*.31831);
  float shade=.56+.45*max(0.,dot(n,normalize(vec3(.62,.37,-.78))));
  vec3 sky=texture2D(pano,skyUv).rgb;
  if(type>7.5){
    wall=texture2D(concrete,st*.065).rgb*.86;
  }else if(y<0.&&info.y>=0.){
    float count=max(1.,floor(dims.y/14.+.5));
    vec2 uv=vec2(st.x*count/dims.y,st.y/info.w);
    vec2 a=vec2(.008+fract(uv.x)*.984,(3.-info.y+.014+.972*uv.y)*.25);
    vec3 front=textureGrad(shops,a,dFdx(uv)*vec2(1.,.25),dFdy(uv)*vec2(1.,.25)).rgb;
    wall=front*(.86+.49*late);
    wall+=sky*.07*pow(1.-abs(dot(n,toEye)),2.);
    shade=1.;
  }else if(type<3.5){
    float nx=max(1.,floor(dims.y/2.72+.5))*.25;
    float ny=max(1.,floor((dims.x-info.w)/10.+.5));
    vec2 uv=vec2(st.x*nx/dims.y,y*ny/max(.1,dims.x-info.w));
    vec2 offset=vec2(mod(type,2.),1.-floor(type*.5));
    wall=textureGrad(homes,(offset+.006+fract(uv)*.988)*.5,dFdx(uv)*.5,dFdy(uv)*.5).rgb;
    wall*=.96-.55*late;
  }else{
    vec2 uv=vec2(st.x/26.,y/32.);
    if(type<4.5)wall=texture2D(glass,uv).rgb;
    else if(type<5.5)wall=texture2D(stone,uv*vec2(1.1,1.3)).rgb;
    else wall=texture2D(steel,uv).rgb;
    float fresnel=pow(1.-abs(dot(n,toEye)),2.);
    float mask=smoothstep(.021,.12,wall.b);
    wall=wall*(1.-.74*late)+sky*(.19+.33*fresnel)*mask*(1.-late*.88);
  }
  float occlusion=.65+.35*smoothstep(.0,16.,wp.y);
  vec3 color=wall*tint*info.z*shade*occlusion;
  if(y>=0.&&type<7.5)color+=texture2D(lights,vec2(st.x/56.,y/78.)).rgb*vec3(1.,.78,.5)*late*(type<4.?.46:1.6);
  if(y<0.&&info.y>=0.)color+=wall*vec3(.52,.3,.15)*(.46+late);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`,
  })
  const group = details.build()
  const walls = new T.Mesh(geo, mat)
  group.add(walls)
  return group
}
