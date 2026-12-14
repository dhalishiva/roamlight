import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { disposeTree } from './actors'

// Render only the visible sleeves and hands. Both views follow the same bone
// transforms, including the transition between a stroll and a sprint.
function sleeves(mesh) {
  const source = mesh.geometry
  const { skinIndex, skinWeight } = source.attributes
  const arm = mesh.skeleton.bones.map((b) =>
    /^(forearm|hand|fingers|tips|thumb)/.test(b.name),
  )
  const selected = new Uint8Array(skinIndex.count)
  for (let i = 0; i < selected.length; i++) {
    let amount = 0
    for (let j = 0; j < 4; j++)
      if (arm[skinIndex.getComponent(i, j)])
        amount += skinWeight.getComponent(i, j)
    selected[i] = amount > 0.47
  }
  const points = source.index.array,
    indices = []
  for (let i = 0; i < points.length; i += 3) {
    const a = points[i],
      b = points[i + 1],
      c = points[i + 2]
    if (selected[a] && selected[b] && selected[c]) indices.push(a, b, c)
  }
  const geo = source.clone()
  geo.userData = { cached: false }
  geo.setIndex(indices)
  return geo
}

export function firstPerson(avatar, world, night) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.038, 3)
  const body = avatar.children[0],
    model = clone(body)
  const joints = []
  const chest = model.getObjectByName('chest')
  for (const c of [...chest.children]) if (!c.isBone) chest.remove(c)
  model.traverse((o) => {
    if (o.isBone) joints.push([body.getObjectByName(o.name), o])
    if (o.isSkinnedMesh) {
      o.geometry = sleeves(o)
      o.castShadow = o.receiveShadow = false
      o.frustumCulled = false
    }
  })
  const fill = new T.HemisphereLight(
    night ? 0xb2c6ff : 0xfffafa,
    0xffd2ba,
    night ? 1 : 1.85,
  )
  const sun = new T.DirectionalLight(
    night ? 0xffc597 : 0xffe4cf,
    night ? 1.9 : 2.85,
  )
  sun.position.set(-1, 2, 2)
  scene.environment = world.environment
  scene.environmentIntensity = world.environmentIntensity
  scene.add(fill, sun, model)
  function draw(renderer, aspect, pitch) {
    for (const [source, dest] of joints) {
      dest.position.copy(source.position)
      dest.quaternion.copy(source.quaternion)
      dest.scale.copy(source.scale)
    }
    const run = avatar.animate.running
    // Set the shoulders a little wider for a comfortable near-camera framing.
    const reach = Math.min(1, aspect / 1.6)
    model.getObjectByName('upperArmL').position.x += reach * 0.11
    model.getObjectByName('upperArmR').position.x -= reach * 0.11
    const tilt = T.MathUtils.lerp(0.78, 0.17, run) - Math.min(0, pitch) * 0.075
    // Rotate the view around shoulder height, compensating for different builds.
    const anchor = 1.417 * model.scale.y
    model.rotation.set(tilt, Math.PI, 0, 'XYZ')
    model.position.set(
      0,
      -anchor * Math.cos(tilt) - 0.122 - 0.009 * run,
      -anchor * Math.sin(tilt) + 0.077 - 0.164 * run,
    )
    camera.aspect = aspect
    camera.fov = 62 + Math.max(0, 1 - aspect) * 50
    camera.updateProjectionMatrix()
    const clear = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.autoClear = clear
  }
  return {
    draw,
    dispose() {
      disposeTree(scene)
    },
  }
}
