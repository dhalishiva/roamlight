import { firstPerson } from './firstPerson'
import { WALK_SPEED, RUN_SPEED } from './gait.js'
import { cityBlocks } from './facades'
import { lighting, reflections } from './lighting'
import { loadWorld } from './assets'
import * as T from 'three'
import { actor, disposeTree } from './actors'
import { street } from './street'
import { terrain, unpack, canvas } from './terrain'
import { landmark, bridgePoint, bridgeAngle } from './landmarks'
const $ = (s) => document.querySelector(s),
  clamp = T.MathUtils.clamp
const starts = [
  [...bridgePoint(640), -bridgeAngle],
  [121, 252, -0.45],
  [345, 322, -0.82],
  [90, 605, -0.185],
  [207, -7.9, -1.611],
  [-714, -285, 1.94],
]
let renderer
export function prepare(id, onProgress) {
  renderer ??= new T.WebGLRenderer({ canvas: $('#view'), antialias: true })
  return loadWorld(renderer, id, onProgress)
}
export function createWalk(data, id, prefs, finish, audio) {
  const view = $('#view'),
    home = $('#location small').textContent
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.07, 3900)
  const night = id === 1 || id === 5
  const sky = lighting(scene, id, night, starts[id][2])
  unpack(data, id)
  const land = terrain(data, id, night),
    streets = street(scene, data, id, land),
    hero = actor(prefs.avatar)
  let hands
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
  streets.addShadows(shadow)
  scene.add(land.ground, hero, landmark(id), shadow)
  const mirror = reflections(scene, camera, land, renderer, sky)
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
    pace = 0,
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
      x,
      z,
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
    pace = jump = vy = 0
    lastMap = -1
    return true
  }
  function reset() {
    const [a, b, h] = starts[id]
    yaw = h
    pitch = 0.005
    teleport(a, b)
  }
  let slowFrames = 0,
    renderScale = 1
  function resize() {
    renderer.shadowMap.enabled = prefs.quality !== 'Low'
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      prefs.quality === 'Low'
        ? 0.65
        : prefs.quality === 'High'
          ? Math.min(2, devicePixelRatio)
          : Math.min(1.25, devicePixelRatio) * renderScale,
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
    pace = 0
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
    const mag = Math.min(Math.hypot(f, r), 1)
    const target =
      (run || down('ShiftLeft', 'ShiftRight') ? RUN_SPEED : WALK_SPEED) * mag
    // Accelerate over a few frames. Input release stops at once, even on a ledge.
    pace = mag > 0.01 ? T.MathUtils.damp(pace, target, 17, dt) : 0
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const beforeX = x,
      beforeZ = z
    if (pace > 0) {
      // Sample the path in short steps at high speed and low frame rates.
      const n = Math.ceil((pace * dt) / 0.18) || 1
      const delta = (pace * dt) / (n * Math.hypot(f, r))
      const dx = (f * sin + r * cos) * delta,
        dz = (r * sin - f * cos) * delta
      for (let i = 0; i < n; i++) {
        if (!land.blocked(x + dx + Math.sign(dx) * 0.28, z)) x += dx
        if (!land.blocked(x, z + dz + Math.sign(dz) * 0.28)) z += dz
      }
      refresh()
    }
    const speed = dt > 0 ? Math.hypot(x - beforeX, z - beforeZ) / dt : 0
    vy -= dt * 11
    jump = Math.max(0, jump + vy * dt)
    if (!jump) vy = 0
    hero.visible = !prefs.first || fly < 1
    hero.position.set(x, jump, z)
    const nextYaw = -yaw - (mag > 0.1 ? Math.atan2(r, f) : 0)
    const change = nextYaw - hero.rotation.y
    hero.rotation.y +=
      Math.atan2(Math.sin(change), Math.cos(change)) * (1 - Math.exp(-16 * dt))
    if (hero.animate(dt, speed, jump) && !jump && speed > 0.14) audio.step()
    shadow.position.set(x, 0.026, z)
    streets.animate(t, dt, x, z)
    if (t - lastMap > 0.14) {
      if (Math.hypot(x - starts[id][0], z - starts[id][1]) > 85)
        $('#location small').textContent = district()
      else $('#location small').textContent = home
      drawMap($('#map canvas'), false)
      lastMap = t
    }
    let back = prefs.first ? 0 : 4.13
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
    const h = prefs.first ? hero.eyeHeight : 1.47 + back * 0.169
    const distance = back * Math.cos(pitch) + cinema * 66
    camera.position.set(
      x - sin * distance + cos * 50 * k * k,
      Math.max(0.4, h + jump - back * Math.sin(pitch) + 78 * k * k),
      z + cos * distance + sin * 50 * k * k,
    )
    camera.rotation.order = 'YXZ'
    camera.rotation.y = -yaw + 0.24 * k * k
    camera.rotation.x = pitch - (prefs.first ? 0 : 0.085) - cinema * 0.39
    sky.move(camera, x, z)
    land.ground.material.userData.time.value = t
    if (rain) {
      rain.position.set(x, -((t * 12) % 9), z)
    }
    mirror.draw(
      prefs.quality !== 'Low' && [0, 1, 3, 4, 5].includes(id),
      prefs.quality === 'Auto',
    )
    renderer.render(scene, camera)
    if (prefs.first && fly >= 1) {
      hands ??= firstPerson(hero, scene, night)
      hands.draw(renderer, camera.aspect, pitch)
    }
  }
  function loop(now) {
    frame = requestAnimationFrame(loop)
    const elapsed = Math.max(0, (now - prev) * 0.001),
      dt = Math.min(0.1, elapsed)
    prev = now
    if (paused) return
    if (started && prefs.quality === 'Auto' && renderScale > 0.74) {
      slowFrames =
        elapsed > 0.045 ? slowFrames + 1 : Math.max(0, slowFrames - 1)
      if (slowFrames > 28) {
        renderScale *= 0.84
        slowFrames = 0
        resize()
      }
    }
    t += dt
    fly = Math.min(1, fly + Math.min(elapsed, 0.6) / 6)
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
      hands?.dispose()
      mirror.dispose()
      sky.dispose()
      disposeTree(scene)
      renderer.renderLists.dispose()
    },
  }
}
