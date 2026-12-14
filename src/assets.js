import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import transcoder from 'three/addons/libs/basis/basis_transcoder.js?url'
import wasm from 'three/addons/libs/basis/basis_transcoder.wasm?url'

export const people = [
  ['Leo', 'leo'],
  ['Mia', 'mia'],
  ['Kai', 'kai'],
]
export const skies = [
  'belfast_sunset',
  'qwantani_moonrise',
  'kloppenheim_06',
  'qwantani_sunset',
  'kloofendal_overcast',
  'qwantani_dusk_2',
]
export const models = new Map(),
  textures = new Map()
const requests = new Map()
let loader
function once(name, fn) {
  if (!requests.has(name))
    requests.set(
      name,
      fn().catch((e) => {
        requests.delete(name)
        throw e
      }),
    )
  return requests.get(name)
}
function init(renderer) {
  if (loader) return
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) =>
    url === 'basis_transcoder.js'
      ? transcoder
      : url === 'basis_transcoder.wasm'
        ? wasm
        : url,
  )
  const ktx = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(renderer)
  loader = new GLTFLoader(manager)
    .setMeshoptDecoder(MeshoptDecoder)
    .setKTX2Loader(ktx)
}
async function model(name) {
  return once(name, async () => {
    const source = await loader.loadAsync('/models/' + name + '.glb')
    source.scene.updateMatrixWorld(true)
    source.scene.traverse((o) => {
      if (!o.isMesh) return
      const mat = o.material
      // Solid tinted auto glass avoids an extra full-screen transmission pass.
      if (mat.transmission > 0) {
        mat.transmission = 0
        mat.transparent = false
        mat.opacity = 1
        mat.color.set(0x223946)
        mat.metalness = 0.72
        mat.roughness = 0.16
      }
      o.castShadow = true
      o.receiveShadow = true
      mat.userData.cached = true
      if (mat.map) mat.map.userData.cached = true
      o.geometry.userData.cached = true
      if (o.isSkinnedMesh) {
        o.geometry.computeBoundingSphere()
        o.boundingSphere = o.geometry.boundingSphere.clone()
        o.boundingSphere.center.set(0, 1, 0)
        o.boundingSphere.radius = 1.48
      }
    })
    models.set(name, source)
  })
}
function surface(name) {
  return once(name, async () => {
    const tex = await new T.TextureLoader().loadAsync(
      '/surfaces/' + name + '.webp',
    )
    tex.colorSpace = T.SRGBColorSpace
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 4
    tex.userData.cached = true
    textures.set(name, tex)
  })
}
export function loadPeople(renderer) {
  init(renderer)
  return Promise.all([
    ...people.map(([, name]) => model(name)),
    model('hiking-backpack1'),
  ])
}
export function loadWorld(renderer, id, onProgress) {
  const props = [
    'suv1',
    'hatchback1',
    'plane-tree2',
    'city-street-lamp1',
    'park-bench1',
    'fire-hydrant1',
  ]
  if (id === 0) props.push('city-taxi1')
  if (id === 4) props.push('city-bus1')
  if (id === 2 || id === 1) props.push('cherry-blossom-tree2')
  const surfaces = [
    'Asphalt012',
    'Concrete031',
    'Grass001',
    'PavingStones070',
    'Planks013',
    'tenements',
    'stores',
    'Facade001',
    'Facade006',
    'Facade021A',
    'Facade010',
    skies[id],
  ]
  const tasks = [
    loadPeople(renderer),
    ...props.map(model),
    ...surfaces.map(surface),
  ]
  let complete = 0
  return Promise.all(
    tasks.map((task) =>
      task.then(() => onProgress(Math.round((95 * ++complete) / tasks.length))),
    ),
  )
}
// Flatten a prop's full hierarchy once and batch identical mesh primitives.
export function placeInstances(target, placements) {
  for (const [name, transforms] of Object.entries(placements)) {
    const source = models.get(name).scene
    source.traverse((node) => {
      if (!node.isMesh) return
      const mesh = new T.InstancedMesh(
        node.geometry,
        node.material,
        transforms.length,
      )
      const m = new T.Matrix4()
      transforms.forEach((matrix, i) =>
        mesh.setMatrixAt(i, m.multiplyMatrices(matrix, node.matrixWorld)),
      )
      mesh.castShadow = mesh.receiveShadow = true
      target.add(mesh)
    })
  }
}
