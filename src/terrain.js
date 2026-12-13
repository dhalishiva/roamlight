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
  const material = new T.MeshBasicMaterial({
    map: texture,
    color: night ? 0x8185b8 : id === 4 ? 0xced2da : 0xffe3d1,
  })
  const time = { value: 0 }
  material.userData.time = time
  material.onBeforeCompile = (s) => {
    s.uniforms.motion = time
    s.vertexShader =
      'varying vec3 world;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nworld=(modelMatrix*vec4(position,1.)).xyz;',
      )
    s.fragmentShader =
      'varying vec3 world; uniform float motion;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
   #include <map_fragment>
   vec2 uvM=world.xz;
   float grain=fract(sin(dot(floor(uvM*25.),vec2(.155,2.74)))*43758.54);
   vec3 texel=texture2D(map,vMapUv).rgb;
   if(texel.b > texel.r*2.5 && texel.b>texel.g){
    float wave=sin(uvM.x*.95+motion+cos(uvM.y*2.)+grain*2.)+sin(uvM.y*5.+motion*1.7+grain*1.82+2.*sin(uvM.x*.21));
    float glint=smoothstep(1.35,2.,wave);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.62,.58),glint*.26+.08);
   }else{
    float dist=distance(cameraPosition,world);
    if(texel.r>.4&&texel.r<.92){
     vec2 edge=abs(fract(uvM/1.8)-.5);
     diffuseColor.rgb*=1.-.18*smoothstep(.487,.5,max(edge.x,edge.y))*(1.-smoothstep(7.,35.,dist));
    }
    diffuseColor.rgb*=.94+.12*grain;
   }`,
      )
  }
  const ground = new T.Mesh(new T.PlaneGeometry(size, size), material)
  ground.rotation.x = -Math.PI / 2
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
// Batch all façades and roofs into one mesh per district.
export function cityBlocks(data, id, night) {
  const rnd = random(1515 + id),
    c = canvas(1024)
  const labels = [
    ['DELI', 'BROOKLYN', 'MARKET', 'COFFEE'],
    ['TOKYO', 'RAMEN', 'CAFE', 'KARAOKE'],
    ['CAFÉ', 'FLEURS', 'BISTRO', 'MAISON'],
    ['OASIS', 'DUBAI', 'MALL', 'SOUK'],
    ['THE PUB', 'BOOKS', 'TEA', 'HOTEL'],
    ['KOPI', 'MARINA', 'FOOD', 'MART'],
  ][id]
  const palettes = [
    ['#ad8067', '#978682', '#607485', '#455871'],
    ['#817482', '#505c70', '#804b58', '#494675'],
    ['#e6d4b8', '#daa986', '#f1d4a8', '#a09086'],
    ['#dfc3a0', '#b29e89', '#7296a8', '#446376'],
    ['#926558', '#967664', '#b39670', '#93867e'],
    ['#bed7cb', '#b9a88f', '#436784', '#506289'],
  ]
  const walls = palettes[id]
  // Four 256px strips, the bottom row contains storefronts.
  for (let s = 0; s < 4; s++) {
    const x = s * 256
    c.fillStyle = walls[s]
    c.fillRect(x, 0, 256, 1024)
    for (let row = 0; row < 15; row++) {
      const y = row * 64
      c.fillStyle = '#24192d33'
      c.fillRect(x, y, 256, 4)
      for (let i = 0; i < 4; i++) {
        const wide = id !== 2 && s > 1,
          wx = x + i * 64 + (wide ? 2 : 12),
          ww = wide ? 60 : 40
        c.fillStyle = '#252031'
        c.fillRect(wx, y + 7, ww, 49)
        const lit = rnd() < (night ? 0.64 : 0.25)
        const g = c.createLinearGradient(0, y + 9, 0, y + 54)
        g.addColorStop(0, lit ? '#fff0ac' : night ? '#344778' : '#8196ad')
        g.addColorStop(1, lit ? '#ea803e' : night ? '#151328' : '#26384a')
        c.fillStyle = g
        c.fillRect(wx + 2, y + 9, ww - 4, 44)
        c.fillStyle = '#182132bb'
        c.fillRect(wx + ww / 2, y + 7, 2, 48)
        c.fillRect(wx, y + 19, ww, 2)
        if (!wide) {
          c.fillStyle = '#ffe0ba'
          c.fillRect(wx - 3, y + 53, ww + 6, 3)
        }
      }
    }
    c.fillStyle = ['#31615d', '#a04737', '#3e4766', '#624050'][s]
    c.fillRect(x, 960, 256, 64)
    c.fillStyle = id === 1 ? '#ff83bb' : '#ffe095'
    c.font = 'bold 15px sans-serif'
    c.textAlign = 'center'
    c.fillText(labels[s], x + 128, 976)
    for (let j = 0; j < 6; j++) {
      c.fillStyle = j === 3 ? '#51372a' : j % 2 ? '#ca8651' : '#ffd584'
      c.fillRect(x + 5 + j * 42, 982, 36, 41)
      c.fillStyle = '#302933'
      c.fillRect(x + 5 + j * 42, 990, 36, 2)
    }
  }
  const map = new T.CanvasTexture(c.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const pos = [],
    uv = [],
    colors = []
  function v(x, y, z, u, v, tint) {
    pos.push(x, y, z)
    uv.push(u, v)
    colors.push(...tint)
  }
  const roofColor = night ? [0.12, 0.15, 0.24] : [0.65, 0.63, 0.57]
  for (let [h, r] of data.b) {
    let s = Math.floor(rnd() * 4)
    if (h < 5) h = 5 + Math.floor(rnd() * (id === 0 ? 12 : 5)) * 3.4
    if (h > 65) s = 2 + Math.floor(rnd() * 2)
    if (id === 2 && h < 55) s = Math.floor(rnd() * 3)
    const shade = 0.75 + rnd() * 0.38
    const points = []
    for (let j = 0; j < r.length; j += 2) {
      const x = r[j],
        z = r[j + 1],
        dx = r[(j + 2) % r.length] - x,
        dz = r[(j + 3) % r.length] - z,
        len = Math.hypot(dx, dz)
      points.push(new T.Vector2(x, z))
      const nx = Math.ceil(len / 16),
        ny = Math.ceil(h / 60)
      const light = (0.7 + (0.28 * (dx + dz)) / (len || 1)) * shade
      const col = night
        ? [light * 0.5, light * 0.54, light * 0.86]
        : [light * 1.17, light, light * 0.94]
      for (let a = 0; a < nx; a++)
        for (let b = 0; b < ny; b++) {
          const x0 = x + (dx * a) / nx,
            x1 = x + (dx * (a + 1)) / nx,
            z0 = z + (dz * a) / nx,
            z1 = z + (dz * (a + 1)) / nx,
            y0 = (h * b) / ny,
            y1 = (h * (b + 1)) / ny
          const u0 = s * 0.25 + 0.001,
            u1 = u0 + Math.max(1, Math.round(len / nx / 4)) * 0.062 - 0.001,
            v0 = b === 0 ? 0.001 : 0.063,
            v1 = Math.min(
              0.999,
              v0 + Math.max(1, Math.round(h / ny / 3.65)) * 0.062,
            )
          for (const [p, q] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [0, 1],
            [1, 0],
            [1, 1],
          ])
            v(
              p ? x1 : x0,
              q ? y1 : y0,
              p ? z1 : z0,
              p ? u1 : u0,
              q ? v1 : v0,
              col,
            )
        }
    }
    for (const tri of T.ShapeUtils.triangulateShape(points, []))
      for (const idx of tri)
        v(points[idx].x, h, points[idx].y, 0.004, 0.998, roofColor)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, map, side: T.DoubleSide }),
  )
}
