import { pavement } from './surface'
import * as T from 'three'
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function canvas(n) {
  const c = document.createElement('canvas')
  c.width = c.height = n
  return c.getContext('2d', { willReadFrequently: true })
}
function path(c, r) {
  c.moveTo(r[0], r[1])
  for (let k = 2; k < r.length; k += 2) c.lineTo(r[k], r[k + 1])
}
function fill(c, ring, color) {
  c.fillStyle = color
  c.beginPath()
  path(c, ring)
  c.fill('evenodd')
}
export function unpack(data, id) {
  // Tile extracts use half-metre coordinates, with north along negative Z.
  function scale(l) {
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity
    for (let i = 0; i < l.length; i += 2) {
      let x = (l[i] *= 0.5),
        z = (l[i + 1] *= 0.5)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, z)
      bottom = Math.max(bottom, z)
    }
    l.x = (left + right) * 0.5
    l.z = (top + bottom) * 0.5
    l.w = (right - left) * 0.5
    l.d = (bottom - top) * 0.5
  }
  data.g.forEach(scale)
  data.w.forEach((w) => w.forEach(scale))
  data.r.forEach((r) => scale(r[1]))
  data.n.forEach((n) => {
    n[0] /= 2
    n[1] /= 2
  })
  data.b = data.b.filter(([h, r]) => {
    scale(r)
    return !(
      (id === 0 && h === 417) ||
      (id === 3 && h > 350 && Math.hypot(r.x, r.z) < 90) ||
      (id === 4 && Math.hypot(r.x, r.z) < 12) ||
      (id === 5 && Math.abs(r.x) < 85 && Math.abs(r.z) < 155 && h > 85)
    )
  })
  data.r.sort((a, b) => a[0] - b[0])
}
const near = (r, x, z, d) =>
  Math.abs(r.x - x) < d + r.w && Math.abs(r.z - z) < d + r.d
function paint(data, c, x, z, span, map, night) {
  c.resetTransform()
  const n = c.canvas.width
  c.fillStyle = map ? '#374251' : '#c4bdb3'
  c.fillRect(0, 0, n, n)
  c.translate(n / 2, n / 2)
  c.scale(n / span, n / span)
  c.translate(-x, -z)
  const visible = (r) => map || near(r, x, z, span / 2)
  for (const g of data.g)
    if (visible(g)) fill(c, g, map ? '#466758' : '#799551')
  for (const w of data.w)
    if (visible(w[0])) {
      c.beginPath()
      w.forEach((r) => path(c, r))
      c.fillStyle = map ? '#1c354c' : '#236ca8'
      c.fill('evenodd')
    }
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const roads = data.r.filter(([w, r]) => visible(r))
  function draw(w, r, color) {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    path(c, r)
    c.stroke()
  }
  if (data.london && !map) draw(27, [72, -23, 324, -11.4], '#c4bdb3')
  if (!map) {
    for (const [w, r] of roads) if (w >= 5) draw(w + 4, r, '#dfd6c7')
    for (const [w, r] of roads) if (w >= 5) draw(w + 0.8, r, '#fef0da')
  }
  for (const [w, r] of roads)
    if (!map || w > 4)
      draw(
        map ? w + 2 : w,
        r,
        map ? '#82909a' : w < 4 ? '#e6d5be' : w < 5 ? '#908d88' : '#565663',
      )
  if (map) {
    for (const [, r] of data.b) fill(c, r, '#293141')
    return
  }
  c.lineCap = 'butt'
  for (const [w, r] of roads) {
    if (w < 7) continue
    c.setLineDash([3, 4])
    draw(0.24, r, w > 10 ? '#f6c477' : '#eae0cb')
    c.setLineDash([])
    if (w < 9) continue
    let dx = r[2] - r[0],
      dz = r[3] - r[1]
    if (Math.hypot(dx, dz) > 35) {
      c.save()
      c.translate(r[0], r[1])
      c.rotate(Math.atan2(dz, dx))
      c.fillStyle = '#f5ebd7'
      for (let a = -w / 2 + 0.4; a < w / 2 - 0.4; a += 1.05)
        c.fillRect(7, a, 3, 0.58)
      c.restore()
    }
  }
  // Two sidewalk strips leave a pedestrian promenade on the Brooklyn Bridge.
  if (data.ny) {
    draw(13, [195, -12, 930, 757], '#615963')
    draw(6, [195, -12, 930, 757], '#cdab80')
  }
  for (const [h, r] of data.b)
    if (visible(r)) {
      c.save()
      c.translate(-Math.min(h * 0.46, 28), Math.min(16, h * 0.28))
      fill(c, r, night ? '#11163130' : '#2926444f')
      c.restore()
      c.save()
      c.lineJoin = 'round'
      draw(2, [...r, r[0], r[1]], '#291b2228')
      c.restore()
    }
}
export function terrain(data, id, night) {
  data.ny = id === 0
  data.london = id === 4
  const mini = canvas(2048),
    local = canvas(3072),
    size = 1024
  paint(data, mini, 0, 0, 4000, true, night)
  const texture = new T.CanvasTexture(local.canvas)
  texture.anisotropy = 8
  texture.colorSpace = T.SRGBColorSpace
  const distant = canvas(2048)
  paint(data, distant, 0, 0, 4100, false, night)
  const farTexture = new T.CanvasTexture(distant.canvas)
  farTexture.colorSpace = T.SRGBColorSpace
  const material = pavement(texture, id, night)
  const ground = new T.Mesh(new T.PlaneGeometry(size, size), material)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  const farGround = new T.Mesh(
    new T.PlaneGeometry(4100, 4100),
    new T.MeshBasicMaterial({ map: farTexture, color: material.color }),
  )
  farGround.position.z = -0.6
  ground.add(farGround)
  let X = Infinity,
    Z = Infinity,
    buildings = [],
    pixels
  function update(x, z) {
    if (Math.max(Math.abs(x - X), Math.abs(z - Z)) < 155) return false
    X = Math.round(x)
    Z = Math.round(z)
    ground.position.set(X, 0, Z)
    farGround.position.set(-X, Z, -0.6)
    paint(data, local, X, Z, size, false, night)
    texture.needsUpdate = true
    pixels = local.getImageData(0, 0, 3072, 3072).data
    buildings = data.b.filter(([, r]) => near(r, X, Z, 200))
    return true
  }
  function blocked(x, z) {
    if (Math.abs(x) > 1998 || Math.abs(z) > 1998) return true
    for (const [, r] of buildings) {
      if (!near(r, x, z, 0.1)) continue
      let inside = false
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        if (
          r[i + 1] > z !== r[j + 1] > z &&
          x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]
        )
          inside = !inside
      }
      if (inside) return true
    }
    const idx =
      4 * (Math.floor((x - X + 512) * 3) + 3072 * Math.floor((z - Z + 512) * 3))
    return pixels[idx + 2] - pixels[idx] > 60
  }
  function drawMap(target, x, z, yaw, big) {
    const c = target.getContext('2d'),
      n = target.width,
      scale = n / (big ? 4000 : 235)
    c.resetTransform()
    c.fillStyle = '#182b3c'
    c.fillRect(0, 0, n, n)
    c.translate(n / 2, n / 2)
    if (!big) c.rotate(-yaw)
    const dx = big ? 0 : x,
      dz = big ? 0 : z
    c.drawImage(
      mini.canvas,
      (-2000 - dx) * scale,
      (-2000 - dz) * scale,
      4000 * scale,
      4000 * scale,
    )
    c.translate((x - dx) * scale, (z - dz) * scale)
    c.rotate(yaw)
    c.beginPath()
    c.moveTo(0, -22)
    c.lineTo(15, 17)
    c.lineTo(0, 10)
    c.lineTo(-15, 17)
    c.closePath()
    c.fillStyle = '#ffbc55'
    c.strokeStyle = 'white'
    c.lineWidth = 4
    c.fill()
    c.stroke()
  }
  return { ground, update, blocked, drawMap }
}
