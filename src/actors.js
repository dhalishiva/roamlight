import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const people = [
  ['Leo', 0xe76726, 0xb77850, 0x281f24],
  ['Mia', 0x46b5a9, 0xd59a76, 0x472936],
  ['Kai', 0xd9c096, 0x784638, 0x201d26],
]
const navy = 0x222936,
  chalk = 0xfff6db
export function actor(index, simple = false) {
  const root = new T.Group(),
    body = new T.Group()
  const [, coat, skin, hair] = people[index % 3],
    color =
      index < 3
        ? coat
        : [0x935585, 0xb8cadb, 0xede2c4, 0x304567, 0xda9b42, 0x9e4451][
            index % 6
          ]
  const slim = index % 3 === 1
  const limbs = []
  const mats = new Map()
  function part(parent, form, c, x, y, z, w, h, d) {
    let geo =
      form === 1
        ? new T.SphereGeometry(0.5, simple ? 6 : 14, simple ? 5 : 10)
        : form === 2
          ? new T.CylinderGeometry(0.55, 0.43, 1, 10)
          : simple
            ? new T.BoxGeometry()
            : new RoundedBoxGeometry(1, 1, 1, 2, 0.19)
    if (!mats.has(c))
      mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.84 }))
    let mesh = new T.Mesh(geo, mats.get(c))
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    mesh.castShadow = true
    return mesh
  }
  root.add(body)
  part(body, 2, color, 0, 1.17, 0, 0.42, 0.57, 0.3)
  part(body, 1, color, 0, 1.405, 0, 0.502, 0.2, 0.338)
  part(body, 1, skin, 0, 1.62, 0, 0.29, 0.36, 0.304)
  part(body, 2, skin, 0, 1.49, 0, 0.164, 0.17, 0.16)
  part(body, 1, hair, 0, 1.707, 0.026, 0.326, 0.242, 0.322)
  part(body, 1, hair, 0, 1.63, 0.092, 0.305, 0.253, 0.184)
  if (slim) part(body, 1, hair, 0, 1.48, 0.185, 0.247, 0.46, 0.193)
  if (!simple) {
    for (let j = 0; j < 16; j++) {
      let theta = j * 2.4
      part(
        body,
        1,
        hair,
        0.115 * Math.sin(theta),
        1.732 + 0.024 * Math.cos(j * 2),
        0.12 * Math.cos(theta),
        0.126,
        0.126,
        0.113,
      )
    }
    for (let s of [-1, 1]) {
      part(body, 1, skin, s * 0.144, 1.596, 0, 0.045, 0.077, 0.052)
      part(body, 1, hair, s * 0.057, 1.618, -0.14, 0.021, 0.029, 0.012)
      part(body, 0, hair, s * 0.058, 1.653, -0.135, 0.05, 0.01, 0.014)
      part(body, 1, navy, s * 0.158, 1.295, -0.006, 0.06, 0.425, 0.37)
      part(
        body,
        0,
        navy,
        s * 0.151,
        1.297,
        -0.14,
        0.055,
        0.34,
        0.036,
      ).rotation.x = -0.11
    }
    part(body, 1, skin, 0, 1.59, -0.15, 0.048, 0.048, 0.037)
    part(body, 0, 0x874938, 0, 1.54, -0.125, 0.056, 0.008, 0.012)
    part(body, 0, navy, 0, 1.169, 0.207, 0.367, 0.448, 0.21)
    part(body, 0, 0x363e4d, 0, 1.1, 0.309, 0.296, 0.211, 0.067)
    part(body, 0, 0xbd8251, 0, 1.279, 0.315, 0.059, 0.053, 0.009).rotation.z =
      0.78
    part(body, 0, navy, 0, 1.15, -0.15, 0.012, 0.45, 0.013)
    part(body, 1, color, 0, 1.434, 0.09, 0.387, 0.143, 0.285)
  }
  part(body, 1, navy, 0, 0.906, 0, 0.37, 0.216, 0.275)
  for (const s of [-1, 1]) {
    const hip = new T.Group(),
      knee = new T.Group(),
      arm = new T.Group(),
      elbow = new T.Group()
    body.add(hip, arm)
    hip.add(knee)
    arm.add(elbow)
    hip.position.set(s * 0.098, 0.9, 0)
    knee.position.y = -0.409
    arm.position.set(s * 0.213, 1.4, 0)
    arm.rotation.z = s * 0.1
    elbow.position.y = -0.326
    part(hip, 2, navy, 0, -0.199, 0, 0.175, 0.473, 0.198)
    part(knee, 2, navy, 0, -0.185, 0, 0.137, 0.423, 0.157)
    part(
      knee,
      0,
      simple ? navy : 0x292b32,
      0,
      -0.411,
      -0.04,
      0.146,
      0.116,
      0.262,
    )
    if (!simple) part(knee, 0, chalk, 0, -0.459, -0.04, 0.149, 0.049, 0.27)
    part(arm, 2, color, 0, -0.15, 0, 0.15, 0.37, 0.174)
    part(elbow, 2, color, 0, -0.111, 0, 0.127, 0.29, 0.144)
    part(elbow, 1, skin, 0, -0.292, 0, 0.087, 0.163, 0.113)
    limbs.push({ hip, knee, arm, elbow, s })
  }
  if (slim) root.scale.set(0.908, 0.966, 0.93)
  root.animate = (t, p, v) => {
    body.position.y =
      0.009 * Math.sin(t * 2.6) + 0.036 * Math.abs(Math.cos(p)) * v
    body.rotation.y = 0.09 * v * Math.sin(p)
    for (const { hip, knee, arm, elbow, s } of limbs) {
      const step = Math.sin(p) * s
      hip.rotation.x = step * 0.62 * v + 0.08 * v
      knee.rotation.x = -0.07 - Math.max(0, -s * Math.cos(p)) * 0.94 * v
      arm.rotation.x = -step * 0.54 * v - 0.095
      elbow.rotation.x = 0.22 + v * 0.35
    }
  }
  root.animate(0, 0, 0)
  return root
}
export function disposeTree(root) {
  const materials = new Set(),
    geos = new Set()
  root.traverse((o) => {
    if (o.geometry) geos.add(o.geometry)
    if (o.material) materials.add(o.material)
  })
  geos.forEach((g) => g.dispose())
  materials.forEach((m) => {
    m.map?.dispose()
    m.dispose()
  })
}
export function portraits(canvases) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(260, 320)
  const cam = new T.PerspectiveCamera(33, 260 / 320, 0.04, 10)
  cam.position.set(0.28, 1.46, -1.25)
  cam.lookAt(0, 1.5, 0)
  for (let i = 0; i < 3; i++) {
    const scene = new T.Scene(),
      light = new T.DirectionalLight(0xffe0c0, 2.5)
    light.position.set(-2, 4, -3)
    scene.add(actor(i), light, new T.HemisphereLight(0xfffafa, 0xb3a5bc, 1.8))
    renderer.render(scene, cam)
    canvases[i].getContext('2d').drawImage(renderer.domElement, 0, 0)
    disposeTree(scene)
  }
  renderer.dispose()
  renderer.forceContextLoss()
}
