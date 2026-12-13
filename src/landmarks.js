import * as T from 'three'
import { canvas } from './terrain'
const V = T.Vector3,
  up = new V(0, 1, 0)
export function kit() {
  const elements = {},
    container = new T.Group(),
    o = new T.Object3D()
  function model(type, c, x, y, z, w, h, d, rot) {
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    if (rot?.isQuaternion) o.quaternion.copy(rot)
    else o.rotation.set(0, rot || 0, 0)
    o.updateMatrix()
    ;(elements[type] ??= []).push([o.matrix.clone(), c])
  }
  function box(...args) {
    model('box', ...args)
  }
  function rod(c, a, b, t) {
    const m = new V(...a),
      end = new V(...b),
      p = m.clone().lerp(end, 0.5)
    model(
      'bar',
      c,
      p.x,
      p.y,
      p.z,
      t,
      m.distanceTo(end),
      t,
      new T.Quaternion().setFromUnitVectors(up, end.sub(m).normalize()),
    )
  }
  function build() {
    for (const [type, list] of Object.entries(elements)) {
      const geo =
        type === 'leaf'
          ? new T.DodecahedronGeometry(0.5, 0)
          : type === 'pole'
            ? new T.CylinderGeometry(0.5, 0.5, 1, 12)
            : new T.BoxGeometry()
      const mesh = new T.InstancedMesh(
        geo,
        type === 'glow'
          ? new T.MeshBasicMaterial()
          : new T.MeshLambertMaterial(),
        list.length,
      )
      list.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, new T.Color(color))
      })
      container.add(mesh)
    }
    return container
  }
  return { box, rod, model, build, container }
}
export const bridgeAngle = Math.atan2(735, 769)
export function bridgePoint(t, s = 0) {
  return [
    195 + Math.sin(bridgeAngle) * t + Math.cos(bridgeAngle) * s,
    -12 + Math.cos(bridgeAngle) * t - Math.sin(bridgeAngle) * s,
  ]
}
export function landmark(id) {
  const { box, rod, model, build, container } = kit(),
    beam = 0x554452,
    light = 0xffd385
  if (id === 0) {
    const { box: tower, build: finish } = kit()
    for (let j = 0; j < 64; j++)
      tower(
        0x657d97,
        -860,
        3.25 + j * 6.5,
        -445,
        62 - j * 0.38,
        6.55,
        62 - j * 0.38,
        j * 0.012,
      )
    tower(0xbecfdd, -860, 474, -445, 3, 120, 3)
    const city = finish()
    for (const z of [425, 912]) {
      for (let s of [-1, 1]) {
        for (let i = 0; i < 26; i++)
          box(
            i % 2 ? 0xac8062 : 0xcda47c,
            s * 14,
            i * 2 + 1,
            z,
            6.5 - i * 0.048,
            1.97,
            11,
          )
        box(0xe9bc87, s * 14, 52, z, 6.7, 1.7, 12)
        for (let j = 0; j < 14; j++) {
          const a = j / 14,
            b = (j + 1) / 14
          rod(
            0xc79571,
            [s * 12 * (1 - a), 27 + 15 * Math.sqrt(a), z],
            [s * 12 * (1 - b), 27 + 15 * Math.sqrt(b), z],
            2.8,
          )
        }
        for (let y of [9, 25, 46]) box(0xe9bc87, s * 14, y, z, 7.3, 1, 12)
      }
      box(0xb07f60, 0, 46, z, 26, 7, 10)
      box(0xeaca97, 0, 50, z, 32, 1, 12)
      for (let k = -6; k <= 6; k++) box(0x75574d, k * 1.9, 46, z, 1.2, 4, 10.2)
    }
    for (const s of [-1, 1]) {
      box(beam, s * 3, 0.94, 530, 0.11, 0.12, 990)
      box(beam, s * 3, 0.27, 530, 0.09, 0.1, 990)
      for (let t = 40; t < 1020; t += 2.5)
        box(beam, s * 3, 0.5, t, 0.065, 1, 0.065)
      const h = (t) =>
        t < 425
          ? 2 + 50 * (t / 425) ** 2
          : t < 912
            ? 4 + 48 * ((t - 668.5) / 243.5) ** 2
            : 52 - (t - 912) * 0.17
      for (let t = 100; t < 1030; t += 7) {
        for (const x of [s * 3.3, s * 14]) {
          rod(beam, [x, h(t), t], [x, h(t + 7), t + 7], 0.31)
          rod(beam, [x, 0, t], [x, h(t), t], 0.075)
          model('glow', light, x, h(t) + 0.22, t, 0.27, 0.26, 0.27)
        }
      }
      for (let z of [425, 912])
        for (let q = -9; q <= 9; q++)
          rod(beam, [s * 3.3, 50, z], [s * 3.3, 1, z + q * 13], 0.1)
    }
    const bridge = build()
    bridge.rotation.y = bridgeAngle
    bridge.position.set(195, 0, -12)
    city.add(bridge)
    return city
  }
  if (id === 1 || id === 2) {
    const tokyo = id === 1
    const levels = [
      [0, 58],
      [28, 43],
      [58, 30],
      [115, 16],
      [170, 10],
      [235, 6],
      [276, 5],
      [300, 2],
    ]
    for (let i = 1; i < levels.length; i++) {
      const [a, r] = levels[i - 1],
        [b, R] = levels[i]
      const p = (u, s, l) => [
        s * (r + (R - r) * u),
        a + (b - a) * u,
        l * (r + (R - r) * u),
      ]
      for (const s of [-1, 1])
        for (const l of [-1, 1]) {
          for (let j = 0; j < 6; j++) {
            const m = j / 6,
              n = (j + 1) / 6
            const c = tokyo
              ? a + j * 6 > 140 && Math.floor((a + j * 6) / 34) % 2
                ? 0xffeed9
                : 0xe74b2a
              : 0x674738
            rod(c, p(m, s, l), p(n, s, l), i < 4 ? 4 : 1.7)
            rod(c, p(m, s, l), p(m, -s, l), 1.1)
            if (i > 1 || j >= 4) rod(c, p(m, s, l), p(n, -s, l), 0.85)
            model('glow', light, ...p(m, s, l), 1.4, 1.4, 1.4)
          }
        }
      if (tokyo ? [3, 5].includes(i) : [2, 3, 6].includes(i)) {
        box(0x854231, 0, b, 0, R * 2 + 12, 5, R * 2 + 12)
        model('glow', light, 0, b + 1, 0, R * 2 + 13, 1.6, R * 2 + 13)
      }
    }
    for (let i = 0; i < 7; i++)
      box(i % 2 ? light : 0xc54527, 0, 302 + i * 5, 0, 2.5, 5, 2.5)
    container.rotation.y = tokyo ? -0.14 : -0.76
  }
  if (id === 3) {
    for (let j = 0; j < 31; j++) {
      const r = (32 - j) * 1.4,
        y = 12 + j * 23
      model('pole', 0x7395ac, -22, y, 0, r * 1.6, 23, r * 1.6)
      for (let k = 0; k < 3; k++) {
        const a = k * 2.094 + j * 0.095
        const x = -22 + Math.sin(a) * r * 0.77,
          z = Math.cos(a) * r * 0.77
        model('pole', 0xa1bfca, x, y, z, r, 23, r)
        for (let h = -10; h < 12; h += 4)
          model('pole', 0x536b83, x, y + h, z, r + 0.2, 0.63, r + 0.2)
      }
    }
    box(0xadcad3, -22, 766, 0, 2.5, 124, 2.5)
  }
  if (id === 4) {
    box(0xbf935a, 0, 34, 0, 13, 68, 13)
    for (let s of [-1, 1])
      for (let k = -5; k < 6; k += 2) {
        box(0xf2c684, k, 28, s * 6.6, 0.7, 56, 0.9)
        box(0xf2c684, s * 6.6, 28, k, 0.9, 56, 0.7)
      }
    for (let y of [48, 50, 55, 69, 71, 82])
      box(0xeec075, 0, y, 0, y > 80 ? 7 : 15, 1, y > 80 ? 7 : 15)
    for (let j = 0; j < 23; j++)
      box(0x394044, 0, 72 + j, 0, (23 - j) * 0.54, 1, (23 - j) * 0.54)
    const c = canvas(256)
    c.fillStyle = '#fff9d3'
    c.fillRect(0, 0, 256, 256)
    c.translate(128, 128)
    c.fillStyle = '#241c22'
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6)
      c.fillRect(-4, -122, 8, 21)
    }
    c.fillRect(-4, -92, 8, 97)
    c.rotate(2.1)
    c.fillRect(-6, -68, 12, 73)
    for (let i = 0; i < 4; i++) {
      let a = (i * Math.PI) / 2
      const clock = new T.Mesh(
        new T.CircleGeometry(4.65, 48),
        new T.MeshBasicMaterial({ map: new T.CanvasTexture(c.canvas) }),
      )
      clock.rotation.y = a
      clock.position.set(6.62 * Math.sin(a), 62, 6.62 * Math.cos(a))
      container.add(clock)
    }
    for (let j = 0; j < 27; j++)
      box(0xac7645, 26, 16, 21 + j * 9, 9, 33 + (j % 3 ? 0 : 9), 4)
  }
  if (id === 5) {
    container.rotation.y = -0.52
    container.position.set(-28, 0, -20)
    for (const z of [-114, 0, 114]) {
      box(0x536c93, 0, 98, z, 44, 196, 76)
      for (let k = 0; k < 55; k++) box(0xbeccd6, 0, k * 3.6, z, 45, 0.45, 77)
      for (let s of [-1, 1])
        rod(0xbfccd9, [47, 0, z + s * 33], [13, 197, z + s * 33], 10)
    }
    box(0xe3dcc8, 0, 199, 0, 60, 10, 377)
    box(0x558467, 0, 206, 0, 52, 4, 362)
    for (let s of [-1, 1]) model('pole', 0xe3dcc8, 0, 199, s * 185, 60, 10, 60)
  }
  return build()
}
