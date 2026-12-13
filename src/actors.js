import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { models, people, loadPeople } from './assets'
export { people }
const palette = [
  0xe57833, 0x428593, 0x415039, 0x4f678b, 0x914d3d, 0xa68460, 0x657966,
  0x5c494a, 0x7d725f,
]

function jacket(material, index) {
  const m = material.clone()
  m.userData.cached = false
  const color = new T.Color(palette[index % palette.length])
  m.onBeforeCompile = (s) => {
    s.uniforms.coat = { value: color }
    s.uniforms.outfit = { value: index % 3 }
    s.fragmentShader =
      'uniform vec3 coat;uniform float outfit;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
   #include <map_fragment>
   vec3 albedo=diffuseColor.rgb;
   float lum=dot(albedo,vec3(.25,.65,.1));
   float gray=1.-smoothstep(.05,.11,abs(albedo.r-albedo.g)+abs(albedo.b-albedo.g));
   float mask=outfit<.5?gray*smoothstep(.016,.045,lum)*(1.-smoothstep(.52,.75,lum)):
      outfit<1.5?smoothstep(.022,.09,albedo.g-albedo.r):
      smoothstep(.0002,.009,albedo.g-albedo.r);
   vec2 st=vMapUv*3000.;
   float weave=sin(st.x*4.+st.y)*sin(st.y*5.-st.x);
   diffuseColor.rgb=mix(albedo,coat*lum*(outfit<.5?2.85:outfit<1.5?4.5:6.3),mask);
   diffuseColor.rgb*=.96+.055*weave;
  `,
      )
  }
  return m
}
export function actor(index, simple = false) {
  const [, name] = people[index % 3],
    gltf = models.get(name)
  const root = new T.Group(),
    model = clone(gltf.scene)
  model.rotation.y = Math.PI
  root.add(model)
  model.traverse((node) => {
    if (node.isSkinnedMesh) node.material = jacket(node.material, index)
  })
  const mixer = new T.AnimationMixer(model),
    clip = (name) =>
      mixer.clipAction(T.AnimationClip.findByName(gltf.animations, name)).play()
  const rest = clip('idle'),
    walk = clip('walk')
  walk.time = (index * 0.37) % 1
  let walking = 0
  const chest = model.getObjectByName('chest')
  if (!simple && index === 0) {
    const bag = models.get('hiking-backpack1').scene.clone()
    const size = new T.Box3().setFromObject(bag),
      mid = size.getCenter(new T.Vector3())
    const s = 0.5 / size.getSize(new T.Vector3()).y
    bag.scale.setScalar(s)
    bag.position.copy(mid).multiplyScalar(-s)
    const harness = new T.Group()
    harness.add(bag)
    harness.position.set(0, 0.035, -0.218)
    const strap = new T.MeshStandardMaterial({
      color: 0x25282d,
      roughness: 0.83,
    })
    for (const side of [-1, 1]) {
      const points = [
        [0.118, 0.12, 0.045],
        [0.143, 0.218, 0.171],
        [0.14, 0.174, 0.31],
        [0.123, 0.06, 0.346],
        [0.158, -0.08, 0.337],
        [0.17, -0.12, 0.13],
        [0.115, -0.1, 0.06],
      ]
      const path = new T.CatmullRomCurve3(
        points.map(([x, y, z]) => new T.Vector3(x * side, y, z)),
      )
      harness.add(
        new T.Mesh(new T.TubeGeometry(path, 24, 0.021, 8, false), strap),
      )
    }
    chest.add(harness)
  }
  const spine = model.getObjectByName('spine')
  const shoulders = ['L', 'R'].map((s) =>
    model.getObjectByName('shoulder_' + s),
  )
  const collar = shoulders[0].position.y - 0.037
  const legs = ['L', 'R'].map((s) =>
    ['thigh', 'calf', 'forearm'].map((l) => model.getObjectByName(l + '_' + s)),
  )
  if (simple) root.scale.setScalar(0.94 + (0.1 * ((index * 17) % 11)) / 10)
  root.animate = (dt, speed = 0) => {
    const sprint = Math.max(0, Math.min(1, (speed - 2) / 2.4))
    walking = T.MathUtils.damp(walking, speed > 0.05 ? 1 : 0, 17, dt)
    rest.setEffectiveWeight(1 - walking)
    walk.setEffectiveWeight(walking)
    walk.timeScale = T.MathUtils.clamp(speed / 1.55, 0.7, 1.68)
    mixer.update(dt)
    // Let the arms hang below the collar in both idle and walking poses.
    for (const joint of shoulders) joint.position.y = collar
    if (sprint) {
      const a = Math.sin(walk.time * Math.PI * 2)
      spine.rotateX(0.22 * sprint)
      legs.forEach(([hip, knee, elbow], i) => {
        const swing = i === 0 ? a : -a
        hip.rotateX(0.25 * sprint * swing)
        knee.rotateX(-0.42 * Math.max(0, swing) * sprint)
        elbow.rotateX(0.42 * sprint)
      })
    }
  }
  root.animate(0.01)
  return root
}
export function disposeTree(root) {
  const materials = new Set(),
    geos = new Set()
  root.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
    if (o.isSkinnedMesh) o.skeleton.dispose()
    if (o.geometry && !o.geometry.userData.cached) geos.add(o.geometry)
    if (o.material && !o.material.userData.cached) materials.add(o.material)
  })
  geos.forEach((g) => g.dispose())
  materials.forEach((m) => {
    if (!m.map?.userData.cached) m.map?.dispose()
    m.dispose()
  })
}
let portraitCache
export async function portraits(canvases) {
  if (!portraitCache) {
    portraitCache = (async () => {
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      try {
        await loadPeople(renderer)
        renderer.setSize(520, 640)
        const cam = new T.PerspectiveCamera(28, 260 / 320, 0.04, 10)
        const faces = []
        for (let i = 0; i < 3; i++) {
          const scene = new T.Scene(),
            light = new T.DirectionalLight(0xffe0c3, 3.1),
            rim = new T.DirectionalLight(0xffbb75, 3.6)
          const figure = actor(i)
          const y = [1.49, 1.41, 1.505][i]
          cam.position.set(0.48, y + 0.12, -1.41)
          cam.lookAt(0, y, 0)
          light.position.set(-2, 3, -3)
          rim.position.set(2, 1, 1)
          scene.add(
            figure,
            light,
            rim,
            new T.HemisphereLight(0xfffafa, 0xb3b8cc, 1.55),
          )
          renderer.render(scene, cam)
          const c = document.createElement('canvas')
          c.width = 260
          c.height = 320
          c.getContext('2d').drawImage(renderer.domElement, 0, 0, 260, 320)
          faces.push(c)
          disposeTree(scene)
        }
        return faces
      } finally {
        renderer.dispose()
        renderer.forceContextLoss()
      }
    })().catch((e) => {
      portraitCache = null
      throw e
    })
  }
  const faces = await portraitCache
  canvases.forEach((canvas, i) =>
    canvas.getContext('2d').drawImage(faces[i], 0, 0),
  )
}
