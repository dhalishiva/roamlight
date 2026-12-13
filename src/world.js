import * as T from 'three'
import { actor, disposeTree } from './actors'
import { street } from './street'
import { terrain, cityBlocks, unpack, canvas } from './terrain'
import { landmark, bridgePoint, bridgeAngle } from './landmarks'
const $ = (s) => document.querySelector(s),
  clamp = T.MathUtils.clamp
const starts = [
  [...bridgePoint(640), -bridgeAngle],
  [121, 252, -0.45],
  [345, 322, -0.82],
  [90, 605, -0.185],
  [207, -5.5, -1.595],
  [-714, -285, 1.94],
]
const palettes = [
  [0x5377bc, 0xffbc8e, 0xff8251],
  [0x151333, 0x68569a, 0xfd6899],
  [0x739ddd, 0xffd4af, 0xfd9584],
  [0x61a7ce, 0xffdb9c, 0xffab55],
  [0x556981, 0xb4c4ce, 0xcdcbcb],
  [0x202362, 0xbb83ad, 0xec647d],
]
function sky(scene, id, night, yaw) {
  const [top, horizon, glow] = palettes[id]
  const H = new T.Color(horizon),
    sun = new T.Vector3(
      Math.sin(yaw - 0.45),
      night ? 0.42 : 0.22,
      -Math.cos(yaw - 0.45),
    ).normalize()
  scene.fog = new T.FogExp2(H, id === 4 ? 0.0027 : 0.00158)
  const dome = new T.Mesh(
    new T.SphereGeometry(3100, 40, 24),
    new T.ShaderMaterial({
      uniforms: {
        zenith: { value: new T.Color(top) },
        horizon: { value: H },
        glow: { value: new T.Color(glow) },
        sun: { value: sun },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 dir; uniform vec3 zenith,horizon,glow,sun;
  float hash(vec2 p){return fract(sin(dot(p,vec2(33.13,51.68)))*3621.731);}
  float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
  void main(){
    vec3 d=normalize(dir);
    float t=clamp(d.y,0.,1.),a=max(0.,dot(sun,d));
    vec3 col=mix(horizon,zenith,pow(t,.55));
    vec2 p=d.xz/(.12+t)*vec2(2.6,5.8);
    float clouds=noise(p)*.55+noise(2.3*p)*.25+noise(4.6*p)*.14+noise(9.2*p)*.06;
    col=mix(col,mix(horizon,glow,.4),smoothstep(.46,.78,clouds)*smoothstep(.015,.28,t)*.54);
    col+=glow*pow(a,14.)*.35+vec3(1.,.72,.4)*pow(a,210.)*.56;
    col=mix(col,vec3(1.,.95,.81),smoothstep(.99958,.9997,a));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`,
    }),
  )
  scene.add(dome)
  scene.add(
    new T.HemisphereLight(
      night ? 0xc7d1ff : 0xfff4eb,
      0xa5a1ba,
      night ? 1.1 : 1.7,
    ),
  )
  const light = new T.DirectionalLight(
    night ? 0xffbebf : 0xffdeab,
    night ? 1.1 : 2.15,
  )
  light.position.set(-0.6, 1, 0.54)
  scene.add(light)
  return dome
}
let renderer
export function createWalk(data, id, prefs, finish, audio) {
  const view = $('#view'),
    home = $('#location small').textContent
  renderer ??= new T.WebGLRenderer({ canvas: view, antialias: true })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(69, 1, 0.07, 3900)
  const night = id === 1 || id === 5
  const dome = sky(scene, id, night, starts[id][2])
  unpack(data, id)
  const land = terrain(data, id, night),
    streets = street(scene, data, id, land),
    hero = actor(prefs.avatar)
  const shade = canvas(64),
    grad = shade.createRadialGradient(32, 32, 1, 32, 32, 32)
  grad.addColorStop(0, '#181123aa')
  grad.addColorStop(1, '#18112300')
  shade.fillStyle = grad
  shade.fillRect(0, 0, 64, 64)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.4, 1.1),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade.canvas),
      transparent: true,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(land.ground, hero, landmark(id), shadow)
  let rain
  if (id === 4) {
    const a = []
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * 40 - 20,
        z = Math.random() * 40 - 20,
        y = Math.random() * 30
      a.push(x, y, z, x + 0.02, y - 0.55, z)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(a, 3))
    rain = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color: 0xd6edff,
        transparent: true,
        opacity: 0.38,
      }),
    )
    scene.add(rain)
  }
  const controller = new AbortController(),
    on = (obj, name, fn) =>
      obj.addEventListener(name, fn, { signal: controller.signal })
  let x,
    z,
    yaw,
    pitch,
    phase = 0,
    t = 0,
    jump = 0,
    vy = 0,
    paused = false,
    fly = prefs.fly ? 0 : 1,
    started = false,
    frame,
    prev = performance.now(),
    lastMap = -1,
    blocks
  const keys = new Set(),
    stick = { x: 0, y: 0 }
  function refresh() {
    if (!land.update(x, z)) return
    if (blocks) {
      scene.remove(blocks)
      disposeTree(blocks)
    }
    blocks = cityBlocks(
      {
        b: data.b.filter(
          ([h, r]) =>
            Math.abs(x - r.x) < r.w + Math.min(1500, 660 + h * 3) &&
            Math.abs(z - r.z) < r.d + Math.min(1500, 660 + h * 3),
        ),
      },
      id,
      night,
    )
    scene.add(blocks)
    streets.build(x, z)
  }
  function teleport(a, b, heading) {
    const oldX = x,
      oldZ = z
    x = a
    z = b
    refresh()
    let best = land.blocked(x, z) ? 65 : 0
    if (best)
      for (const [, line] of data.r) {
        if (
          Math.abs(a - line.x) > line.w + 65 ||
          Math.abs(b - line.z) > line.d + 65
        )
          continue
        for (let j = 2; j < line.length; j += 2) {
          const ax = line[j - 2],
            az = line[j - 1],
            u = line[j] - ax,
            v = line[j + 1] - az
          const s = clamp(
              ((a - ax) * u + (b - az) * v) / (u * u + v * v || 1),
              0,
              1,
            ),
            px = ax + s * u,
            pz = az + s * v
          const d = Math.hypot(px - a, pz - b)
          if (d < best && !land.blocked(px, pz)) {
            best = d
            x = px
            z = pz
          }
        }
      }
    if (best === 65) {
      x = oldX
      z = oldZ
      refresh()
      return false
    }
    if (heading !== undefined) {
      yaw = heading
      pitch = 0
    }
    refresh()
    jump = vy = 0
    lastMap = -1
    return true
  }
  function reset() {
    const [a, b, h] = starts[id]
    yaw = h
    pitch = 0.005
    teleport(a, b)
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      prefs.quality === 'Low'
        ? 0.65
        : prefs.quality === 'High'
          ? Math.min(2, devicePixelRatio)
          : Math.min(1.2, devicePixelRatio),
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  resize()
  reset()
  let drag,
    run = false,
    stickId = null
  const joystick = $('#joystick'),
    thumb = $('#joystick span')
  function stop() {
    keys.clear()
    drag = null
    stickId = null
    stick.x = stick.y = 0
    thumb.style.transform = 'none'
  }
  on(window, 'blur', stop)
  on(window, 'keydown', (e) => {
    if (!started || paused) return
    keys.add(e.code)
    if (e.code === 'Space' && jump === 0 && !e.repeat) vy = 4.6
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(view, 'pointerdown', (e) => {
    view.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY, e.pointerId]
  })
  on(view, 'pointermove', (e) => {
    if (!drag || drag[2] !== e.pointerId || !started || paused) return
    yaw += (e.clientX - drag[0]) * 0.005 * prefs.sensitivity
    pitch = clamp(
      pitch - (e.clientY - drag[1]) * 0.004 * prefs.sensitivity,
      -1.1,
      1.35,
    )
    drag = [e.clientX, e.clientY, e.pointerId]
  })
  on(view, 'lostpointercapture', () => (drag = null))
  function setStick(e) {
    if (e.pointerId !== stickId) return
    const r = joystick.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2
    const n = Math.max(35, Math.hypot(dx, dy))
    stick.x = dx / n
    stick.y = -dy / n
    thumb.style.transform = `translate(${stick.x * 35}px,${-stick.y * 35}px)`
  }
  on(joystick, 'pointerdown', (e) => {
    stickId = e.pointerId
    joystick.setPointerCapture(stickId)
    setStick(e)
  })
  on(joystick, 'pointermove', setStick)
  on(joystick, 'lostpointercapture', () => {
    stickId = null
    stick.x = stick.y = 0
    thumb.style.transform = 'none'
  })
  $('#run').setAttribute('aria-pressed', 'false')
  on($('#run'), 'click', () => {
    $('#run').setAttribute('aria-pressed', (run = !run))
  })
  const down = (a, b) => Number(keys.has(a) || keys.has(b))
  function district() {
    let nearest = '',
      distance = 140
    for (const [a, b, name] of data.n) {
      const d = Math.hypot(x - a, z - b)
      if (d < distance && name.length < 40) {
        distance = d
        nearest = name
      }
    }
    return nearest || 'Free walk'
  }
  function drawMap(c, big) {
    land.drawMap(c, x, z, yaw, big)
  }
  function step(dt) {
    const f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + stick.y,
      r = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + stick.x
    const speed = run || down('ShiftLeft', 'ShiftRight') ? 6.6 : 2.55,
      mag = Math.hypot(f, r),
      delta = (dt * speed) / Math.max(1, mag)
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const dx = (f * sin + r * cos) * delta,
      dz = (r * sin - f * cos) * delta
    if (mag > 0.01) {
      if (!land.blocked(x + dx + Math.sign(dx) * 0.28, z)) x += dx
      if (!land.blocked(x, z + dz + Math.sign(dz) * 0.28)) z += dz
      refresh()
      const old = phase
      phase += dt * (speed > 3 ? 13 : 8) * Math.min(1, mag)
      if (!jump && Math.floor(phase / Math.PI) !== Math.floor(old / Math.PI))
        audio.step()
    }
    vy -= dt * 11
    jump = Math.max(0, jump + vy * dt)
    if (!jump) vy = 0
    hero.visible = !prefs.first || fly < 1
    hero.position.set(x, jump, z)
    hero.rotation.y = -yaw - (mag > 0.1 ? Math.atan2(r, f) : 0)
    hero.animate(t, phase, Math.min(1, mag) * (speed > 3 ? 1.25 : 0.84))
    shadow.position.set(x, 0.026, z)
    streets.animate(t, dt, x, z)
    if (t - lastMap > 0.14) {
      if (Math.hypot(x - starts[id][0], z - starts[id][1]) > 85)
        $('#location small').textContent = district()
      else $('#location small').textContent = home
      drawMap($('#map canvas'), false)
      lastMap = t
    }
    let back = prefs.first ? 0 : 4.4
    if (back) {
      for (let i = 0.2; i <= back; i += 0.25)
        if (land.blocked(x - sin * i, z + cos * i)) {
          back = Math.max(0, i - 0.29)
          break
        }
      if (back < 0.65) hero.visible = false
    }
    const k = 1 - fly,
      cinema = 1 - Math.pow(1 - k, 2)
    const h = prefs.first ? 1.64 : 1.6 + back * 0.19
    const distance = back * Math.cos(pitch) + cinema * 66
    camera.position.set(
      x - sin * distance + cos * 50 * k * k,
      Math.max(0.4, h + jump - back * Math.sin(pitch) + 78 * k * k),
      z + cos * distance + sin * 50 * k * k,
    )
    camera.rotation.order = 'YXZ'
    camera.rotation.y = -yaw + 0.24 * k * k
    camera.rotation.x = pitch - (prefs.first ? 0 : 0.085) - cinema * 0.39
    dome.position.copy(camera.position)
    land.ground.material.userData.time.value = t
    if (rain) {
      rain.position.set(x, -((t * 12) % 9), z)
    }
    renderer.render(scene, camera)
  }
  function loop(now) {
    frame = requestAnimationFrame(loop)
    const elapsed = Math.max(0, (now - prev) * 0.001),
      dt = Math.min(0.1, elapsed)
    prev = now
    if (paused) return
    t += dt
    fly = Math.min(1, fly + elapsed / 6)
    if (fly >= 1 && !started) {
      started = true
      finish()
    }
    step(dt)
  }
  frame = requestAnimationFrame(loop)
  return {
    resize,
    skip() {
      fly = 1
    },
    reset,
    drawMap,
    teleport,
    pause(value) {
      paused = value
      stop()
    },
    destroy() {
      cancelAnimationFrame(frame)
      controller.abort()
      disposeTree(scene)
      renderer.renderLists.dispose()
    },
  }
}
