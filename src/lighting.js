import * as T from 'three'
import { textures, skies } from './assets'

export function lighting(scene, id, night, yaw) {
  const sky = textures.get(skies[id])
  const skyMap = sky.clone()
  skyMap.mapping = T.EquirectangularReflectionMapping
  scene.environment = skyMap
  scene.environmentIntensity = night ? 0.22 : 0.48
  const fog = [0xffcfb4, 0x292a54, 0xd1c8c9, 0xeedaca, 0x9eafbc, 0x725776][id]
  scene.fog = new T.FogExp2(
    fog,
    [0.00082, 0.00146, 0.00135, 0.00093, 0.0021, 0.00093][id],
  )
  const heading = yaw - [0.47, 0.62, 0.93, 0.56, 0.5, 0.48][id]
  const sun = new T.Vector3(
    Math.sin(heading),
    id === 0 ? 0.16 : id === 4 ? 0.33 : 0.23,
    -Math.cos(heading),
  ).normalize()
  const dome = new T.Mesh(
    new T.SphereGeometry(3200, 48, 32),
    new T.ShaderMaterial({
      uniforms: {
        pano: { value: sky },
        bearing: { value: heading },
        sunDir: { value: sun },
        skyHue: {
          value: new T.Color(
            [0xffefe5, 0x504e87, 0xfff1e2, 0xffefde, 0xd4e2f4, 0xdc95bb][id],
          ),
        },
        sunGlow: { value: [1.15, 0, 0.27, 0.76, 0.03, 0.36][id] },
        rise: { value: [0.135, 0, 0.11, 0.12, 0, 0.03][id] },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 dir;uniform sampler2D pano;uniform float bearing,sunGlow,rise;uniform vec3 sunDir,skyHue;
  void main(){
    vec3 d=normalize(dir);
    float t=asin(clamp(d.y,-1.,1.));
    vec2 st=vec2(.606+(atan(d.x,-d.z)-bearing)*.159155,.5+(t-rise)*.31831);
    vec3 sky=texture2D(pano,st).rgb*skyHue;
    float a=max(dot(d,sunDir),0.);
    sky*=.90;sky*=mix(vec3(1.),vec3(.66,.81,1.),smoothstep(.1,.82,t)*min(1.,sunGlow));
    sky+=sunGlow*vec3(.98,.32,.065)*(pow(a,9.)*.65+pow(a,200.)*.62+pow(a,2100.)*.8);
    sky+=sunGlow*smoothstep(.99974,.99985,a)*vec3(1.5,1.2,1.);
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
  }`,
    }),
  )
  scene.add(dome)
  const fill = new T.HemisphereLight(
    night ? 0xa6bbff : 0xe0eaff,
    night ? 0x69547c : 0xb09d92,
    night ? 1.2 : 1.5,
  )
  scene.add(fill)
  const key = new T.DirectionalLight(
    id === 4 ? 0xfff9eb : night ? 0xffbc94 : 0xffc992,
    id === 4 ? 1.35 : night ? 2.25 : 3.65,
  )
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.0002
  key.shadow.normalBias = 0.024
  Object.assign(key.shadow.camera, {
    near: 1,
    far: 220,
    left: -25,
    right: 25,
    top: 25,
    bottom: -25,
  })
  key.shadow.camera.updateProjectionMatrix()
  scene.add(key, key.target)
  const back = new T.DirectionalLight(
    night ? 0xcfc0ff : 0xffebdd,
    night ? 1.02 : 0.91,
  )
  back.position.set(-sun.x, 0.62, -sun.z)
  scene.add(back)
  function move(camera, x, z) {
    dome.position.copy(camera.position)
    key.target.position.set(x, 0, z)
    key.position.set(x + sun.x * 96, id === 4 ? 92 : 44, z + sun.z * 96)
  }
  return {
    move,
    dome,
    dispose() {
      key.shadow.dispose()
      skyMap.dispose()
    },
  }
}

// Mirror the camera in the water plane. Distort the capture in the ground shader.
export function reflections(scene, camera, land, renderer, sky) {
  const mirror = camera.clone()
  const buffer = new T.WebGLRenderTarget(640, 360, { depthBuffer: true })
  const u = land.ground.material.userData
  u.reflection.value = buffer.texture
  let count = 0
  function draw(active, adaptive) {
    renderer.getDrawingBufferSize(u.screen.value)
    u.reflecting.value = active ? 1 : 0
    if (!active) return
    if (
      adaptive &&
      count++ % 3 !== 0 &&
      camera.position.distanceToSquared(
        new T.Vector3(mirror.position.x, -mirror.position.y, mirror.position.z),
      ) < 0.09 &&
      Math.abs(mirror.rotation.y - camera.rotation.y) < 0.025 &&
      Math.abs(mirror.rotation.x + camera.rotation.x) < 0.02
    )
      return
    mirror.copy(camera)
    mirror.position.y *= -1
    mirror.rotation.x = -camera.rotation.x
    land.ground.visible = false
    sky.dome.position.copy(mirror.position)
    renderer.setRenderTarget(buffer)
    renderer.shadowMap.autoUpdate = false
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = true
    sky.dome.position.copy(camera.position)
    land.ground.visible = true
  }
  return {
    draw,
    dispose() {
      buffer.dispose()
    },
  }
}
