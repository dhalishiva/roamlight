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
      mesh.castShadow = mesh.receiveShadow = type !== 'glow'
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
      for (let t = 40; t < 1020; t += 0.32)
        box(0x41363a, s * 3, 0.58, t, 0.032, 0.74, 0.033)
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
    if (!tokyo) {
      // Champ de Mars arches, repeated on each face.
      for (const s of [-1, 1]) {
        const arch = (t, axis) => {
          const u = t * 2 - 1,
            y = 5 + 40 * Math.sqrt(Math.max(0, 1 - u * u)),
            d = s * (55 - y * 0.44)
          return axis ? [u * 51, y, d] : [d, y, u * 51]
        }
        for (let i = 0; i < 32; i++)
          for (let axis = 0; axis < 2; axis++) {
            const a = arch(i / 32, axis),
              b = arch((i + 1) / 32, axis)
            rod(0x61483e, a, b, 1.7)
            if (a[1] > 21)
              rod(0x674738, a, [a[0] * 0.72, 57, a[2] * 0.72], 0.46)
          }
      }
    }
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
            if (a >= 57 || (tokyo && (i > 1 || j >= 4))) {
              rod(c, p(m, s, l), p(m, -s, l), 1.1)
              rod(c, p(m, s, l), p(m, s, -l), 1.1)
              rod(c, p(m, s, l), p(n, -s, l), 0.85)
              rod(c, p(m, s, l), p(n, s, -l), 0.85)
            }
            if (i < 4) {
              const side = (u, k) =>
                p(u, s, l).map((v, idx) => (idx === 1 ? v : v * k))
              rod(c, side(m, 0.79), side(n, 0.79), 1.55)
              rod(c, side(m, 0.79), p(n, s, l), 1.13)
              rod(c, p(m, s, l), side(n, 0.79), 1.13)
            }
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
    for (const s of [-1, 1]) {
      for (const l of [-1, 1]) {
        box(0xf2ca79, 7 * s, 36, 7 * l, 0.95, 72, 0.95)
        rod(0xd7a556, [7 * s, 70, 7 * l], [7 * s, 78, 7 * l], 0.55)
      }
      for (let k = -5; k <= 5; k += 2)
        for (let y = 9; y < 49; y += 8) {
          box(0x47352d, k, y, s * 6.55, 0.81, 6, 0.1)
          box(0x47352d, s * 6.55, y, k, 0.1, 6, 0.81)
        }
    }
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
    c.strokeStyle = '#837558'
    for (const r of [55, 87, 94, 116]) {
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.stroke()
    }
    c.font = 'bold 22px serif'
    c.textAlign = 'center'
    c.fillStyle = '#162544'
    for (const n of [
      'XII',
      'I',
      'II',
      'III',
      'IV',
      'V',
      'VI',
      'VII',
      'VIII',
      'IX',
      'X',
      'XI',
    ]) {
      c.fillText(n, 0, -91)
      c.rotate(Math.PI / 6)
    }
    c.fillStyle = '#241c22'
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6)
      c.fillRect(-3, -122, 6, 10)
    }
    for (let i = 0; i < 60; i++) {
      c.rotate(Math.PI / 30)
      c.fillRect(-1.5, -118, 3, 7)
    }
    c.beginPath()
    c.arc(0, 0, 123, 0, Math.PI * 2)
    c.strokeStyle = '#594129'
    c.lineWidth = 8
    c.stroke()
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
    // Stone window bays and spires along the Thames frontage of the Palace.
    const stone = 0xb5936e,
      trim = 0xe2c093
    function bay(x, z, a, width, depth, tower) {
      const h = tower ? 34 : 24
      function piece(c, u, y, v, w, b, d) {
        box(
          c,
          x + u * Math.cos(a) + v * Math.sin(a),
          y,
          z - u * Math.sin(a) + v * Math.cos(a),
          w,
          b,
          d,
          a,
        )
      }
      piece(stone, 0, h / 2, 0, width, h, depth)
      const edge = depth * 0.5
      for (const y of [4, 10, 17, 23, h])
        piece(trim, 0, y, 0, width + 0.4, 0.54, depth + 0.7)
      for (const y of [7, 13.6, 20, ...(tower ? [26, 31] : [])])
        for (const k of [-1, 1]) {
          const u = k * width * 0.205
          piece(0x323136, u, y, edge + 0.08, width * 0.29, 4.28, 0.16)
          piece(trim, u, y, edge + 0.23, 0.14, 4.28, 0.16)
          piece(stone, u, y + 0.35, edge + 0.23, width * 0.28, 0.17, 0.16)
          piece(trim, u, y + 2.25, edge + 0.24, width * 0.35, 0.23, 0.22)
        }
      for (let k of [-1, 1]) {
        piece(trim, k * (width * 0.5 - 0.4), h / 2, edge, 0.62, h + 2, 0.81)
        piece(stone, k * (width * 0.5 - 0.4), h + 1.55, edge, 0.45, 1.9, 0.5)
        piece(trim, k * (width * 0.5 - 0.4), h + 3, edge, 0.23, 1.35, 0.27)
      }
      for (let k = 0; k < 6; k++)
        piece(
          0x525054,
          0,
          h + 0.34 + k * 0.72,
          0,
          width * (tower ? 1 - k * 0.14 : 1),
          0.76,
          depth * (0.92 - k * 0.14),
        )
    }
    for (let j = 0; j < 10; j++)
      bay(10 + j * 5.64, 21 + j * 0.57, Math.PI - 0.1, 5.72, 14, j === 9)
    for (let j = 0; j < 47; j++) {
      const z = 23 + j * 5.6,
        corner = j < 5 || j >= 42
      bay(
        (corner ? 62 : 52) - 0.115 * (z - 20),
        z,
        Math.PI / 2 - 0.115,
        5.72,
        12,
        corner || j % 8 === 0,
      )
    }
    // Additional tiers and gilded trim on the clock tower.
    for (const s of [-1, 1])
      for (const l of [-1, 1]) {
        for (let i = 0; i < 7; i++)
          box(
            0x404453,
            s * 6.8,
            73 + i,
            l * 6.8,
            1.5 - i * 0.2,
            1,
            1.5 - i * 0.2,
          )
        box(0xf4bf69, s * 6.8, 80, l * 6.8, 0.19, 3, 0.19)
      }
    for (const j of [74, 79, 82, 89])
      box(0xe0b47b, 0, j, 0, (96 - j) * 0.57, 0.48, (96 - j) * 0.57)
    box(0xdda954, 0, 96, 0, 0.4, 5, 0.4)
  }
  if (id === 5) {
    container.rotation.y = -0.52
    container.position.set(-28, 0, -20)
    for (const z of [-114, 0, 114]) {
      box(0x536c93, 0, 98, z, 44, 196, 76)
      for (let row = 0; row < 54; row++) {
        for (let col = -34; col < 36; col += 4) {
          if (Math.sin(112 * row + 494 * col + z + row * col * 4) > 0.41)
            model(
              'glow',
              row % 2 ? 0xf4be77 : 0xf6dfa9,
              -22.18,
              2 + row * 3.6,
              z + col,
              0.4,
              2.02,
              2.05,
            )
        }
      }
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
