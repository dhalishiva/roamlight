import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { models, people, loadPeople } from './assets'
import { locomotion, WALK_SPEED, RUN_SPEED } from './gait.js'
export { people }

const stature = [1.81, 1.68, 1.85]
const coats = [
  0x48604d, 0x865e59, 0x2c5372, 0x81574d, 0x666584, 0x685949, 0x375364,
  0x40675a, 0x99531b,
]
function streetClothes(material, index) {
  const m = material.clone()
  m.userData.cached = false
  const tint = new T.Color(coats[index % coats.length])
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tint = { value: tint }
    shader.vertexShader =
      'varying float coat;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec4 joint=mod(skinIndex+4.,9.);
      vec4 sleeve=(step(5.,skinIndex)*step(joint,vec4(2.)))*step(skinIndex,vec4(16.));
      vec4 trunk = step(skinIndex,vec4(2.));
      coat=dot(skinWeight,sleeve+trunk)*smoothstep(.004,.103,position.y);
    `,
      )
    shader.fragmentShader =
      'uniform vec3 tint; varying float coat;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      float luma = dot(diffuseColor.rgb,vec3(.33,.54,.13));
      diffuseColor.rgb=mix(diffuseColor.rgb,tint*(.085+luma*3.9),coat);
    `,
      )
  }
  return m
}

export function actor(index, simple = false) {
  const [, name] = people[index % 3]
  const root = new T.Group(),
    model = clone(models.get(name).scene)
  root.add(model)
  const scale =
    (stature[index % 3] / 1.8) *
    (simple ? 0.96 + ((index * 7) % 11) * 0.008 : 1)
  model.scale.setScalar(scale)
  model.rotation.y = Math.PI
  if (simple)
    model.traverse((o) => {
      if (o.isSkinnedMesh) o.material = streetClothes(o.material, index)
    })
  root.animate = locomotion(model, scale, simple ? (index * 0.371) % 1 : 0)
  root.eyeHeight = stature[index % 3] - 0.125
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
    harness.position.set(0, 0.016, -0.222)
    const strap = new T.MeshStandardMaterial({
      color: 0x25282d,
      roughness: 0.83,
    })
    for (const side of [-1, 1]) {
      const points = [
        [0.118, 0.12, 0.045],
        [0.143, 0.293, 0.171],
        [0.14, 0.226, 0.309],
        [0.123, 0.07, 0.362],
        [0.158, -0.09, 0.36],
        [0.17, -0.12, 0.13],
        [0.115, -0.1, 0.06],
      ]
      const path = new T.CatmullRomCurve3(
        points.map(([x, y, z]) => new T.Vector3(x * side, y, z)),
      )
      harness.add(
        new T.Mesh(new T.TubeGeometry(path, 24, 0.016, 8, false), strap),
      )
    }
    chest.add(harness)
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

// A single renderer serves all three cards. The still portrait stops the
// animation loop, and closing the picker releases the preview's GPU resources.
export async function portraits(panel, signal) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  const scene = new T.Scene()
  let frame,
    mode = 0
  const release = () => {
    cancelAnimationFrame(frame)
    disposeTree(scene)
    renderer.dispose()
    renderer.forceContextLoss()
  }
  try {
    const controls = [...panel.querySelectorAll('.gaits button')]
    const contexts = [...panel.querySelectorAll('.options canvas')].map((c) =>
      c.getContext('2d'),
    )
    function select(next) {
      mode = next
      controls.forEach((b, i) => b.setAttribute('aria-pressed', mode === i))
    }
    controls.forEach((b, i) => (b.onclick = () => select(i)))
    await loadPeople(renderer)
    if (signal.aborted) {
      release()
      return
    }
    signal.addEventListener('abort', release, { once: true })
    renderer.setSize(340, 420)
    const light = new T.DirectionalLight(0xffebd6, 2.8),
      rim = new T.DirectionalLight(0xffc98b, 3.5)
    light.position.set(-2, 3, -3)
    rim.position.set(2, 2, 1)
    const camera = new T.PerspectiveCamera(28, 260 / 320, 0.04, 10)
    const figures = people.map((_, i) => actor(i))
    scene.add(
      light,
      rim,
      new T.HemisphereLight(0xfffafa, 0xb3b8cc, 1.55),
      ...figures,
    )
    function render(dt) {
      for (const [i, who] of figures.entries()) {
        for (const o of figures) o.visible = o === who
        const y = mode ? 0.939 : stature[i] - 0.278
        if (mode) {
          camera.position.set(3.69, 1.18, -1.914)
          who.animate(dt, mode === 1 ? WALK_SPEED : RUN_SPEED)
        } else {
          camera.position.set(0.415, y + 0.085, -1.32)
          who.animate(1, 0)
        }
        camera.lookAt(0, y, 0)
        renderer.render(scene, camera)
        const ctx = contexts[i]
        ctx.clearRect(0, 0, 260, 320)
        ctx.drawImage(renderer.domElement, 0, 0, 260, 320)
      }
    }
    let last = 0
    function tick(now) {
      if (signal.aborted) return
      if (now - last > 1000 / 30 || !mode) {
        render(Math.min(0.085, (now - last) * 0.001))
        last = now
      }
      if (mode) frame = requestAnimationFrame(tick)
    }
    controls.forEach(
      (b, i) =>
        (b.onclick = () => {
          select(i)
          cancelAnimationFrame(frame)
          last = 0
          frame = requestAnimationFrame(tick)
        }),
    )
    frame = requestAnimationFrame(tick)
  } catch (error) {
    signal.removeEventListener('abort', release)
    release()
    if (!signal.aborted) throw error
  }
}
