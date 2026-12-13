import * as T from 'three'
import { actor, disposeTree } from './actors'
import { kit, bridgePoint } from './landmarks'
import { random } from './terrain'
function car(id, n) {
  const { box, model, build } = kit()
  const bus = id === 4 && n % 3 === 0,
    col = bus
      ? 0xc53932
      : [id === 0 ? 0xfcb82d : 0x944733, 0x264774, 0xf1eee5, 0x40364a][n % 4]
  const l = bus ? 9 : 4.4
  box(col, 0, 0.64, 0, 1.89, 0.8, l)
  box(0x24303f, 0, 1.26, 0, 1.72, 0.58, l - 1.4)
  box(col, 0, 1.58, 0, 1.76, 0.13, l - 1.35)
  if (bus) {
    box(col, 0, 2.08, 0, 1.9, 0.95, l)
    box(0x202c46, 0, 2.95, 0, 1.8, 0.8, l - 0.4)
    box(col, 0, 3.42, 0, 1.91, 0.16, l)
  }
  for (let s of [-1, 1]) {
    box(col, s * 0.85, 1.25, 0, 0.08, 0.6, 0.12)
    model('glow', 0xffe5a9, s * 0.63, 0.65, -l / 2, 0.39, 0.19, 0.13)
    model('glow', 0xff5246, s * 0.63, 0.65, l / 2, 0.39, 0.19, 0.13)
    for (let i of [-1, 1])
      model(
        'pole',
        0x171921,
        s * 0.89,
        0.34,
        i * (l * 0.5 - 0.87),
        0.63,
        0.24,
        0.63,
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(0, 0, 1),
          Math.PI / 2,
        ),
      )
  }
  return build()
}
export function street(scene, data, id, land) {
  let current,
    agents = []
  const people = Array.from({ length: 18 }, (_, i) => actor(i + 3, true))
  const traffic = Array.from({ length: 12 }, (_, i) => car(id, i))
  scene.add(...people, ...traffic)
  function build(x, z) {
    if (current) {
      scene.remove(current)
      disposeTree(current)
    }
    const { box, model, rod, build } = kit()
    const segments = [],
      rnd = random(677 + id)
    if (id === 4) {
      for (let a = 75; a < 320; a += 16)
        for (let s of [-1, 1]) {
          const b = -23 + (a - 75) * 0.046 + s * 12
          lamp(a, b)
          box(0x335c58, a + 8, 0.43, b, 16.15, 0.86, 0.32, -0.046)
          box(0xe7c185, a + 8, 0.9, b, 16.15, 0.064, 0.38, -0.046)
        }
    }
    function tree(a, b, scale) {
      model(
        'pole',
        0x685044,
        a,
        1.85 * scale,
        b,
        0.38 * scale,
        3.7 * scale,
        0.38 * scale,
      )
      const palm = id === 3 || id === 5
      for (let k = 0; k < 6; k++) {
        const theta = 1.0472 * k,
          v = Math.cos(theta),
          u = Math.sin(theta)
        if (palm) {
          rod(
            0x488056,
            [a, 3.5 * scale, b],
            [a + v * 2.6 * scale, 4.5 * scale, b + u * 2.6 * scale],
            0.31 * scale,
          )
          model(
            'leaf',
            k % 2 ? 0x488256 : 0x33794d,
            a + v * 1.6 * scale,
            4.1 * scale,
            b + u * 1.6 * scale,
            1.3 * scale,
            1 * scale,
            3.4 * scale,
            Math.PI / 2 - theta,
          )
        } else {
          const c =
            id === 2 && rnd() < 0.35
              ? 0xf29c9d
              : [0x426944, 0x6c943c, 0x527c49, 0x84994a][k % 4]
          model(
            'leaf',
            c,
            a + v * scale,
            (3.4 + rnd() * 1.7) * scale,
            b + u * scale,
            3.2 * scale,
            3.7 * scale,
            3.1 * scale,
          )
        }
      }
    }
    function lamp(a, b) {
      model('pole', 0x353444, a, 2.17, b, 0.121, 4.35, 0.121)
      model('pole', 0x373341, a, 0.3, b, 0.28, 0.61, 0.28)
      model('glow', 0xffdf9a, a, 4.56, b, 0.38, 0.55, 0.38)
      model('pole', 0x282835, a, 4.87, b, 0.53, 0.12, 0.53)
    }
    function segment(x0, z0, x1, z1, w, bridge, special = false) {
      const len = Math.hypot(x1 - x0, z1 - z0),
        ux = (x1 - x0) / len,
        uz = (z1 - z0) / len
      if (len < 10) return
      const along = (x - x0) * ux + (z - z0) * uz,
        center = Math.max(0, Math.min(along, len))
      const at = (t, h = 0) => [x0 + ux * t - uz * h, z0 + uz * t + ux * h]
      const [a, b] = at(center),
        dist = Math.hypot(a - x, b - z)
      if (dist > 230) return
      if ((w >= 5 || special) && len > 22)
        segments.push({ len, ux, uz, at, w, dist, center, special, bridge })
      if (w < 6 && !special) return
      for (let t = 10; t < len - 3; t += 22) {
        if (Math.abs(t - center) > 205) continue
        const side = rnd() < 0.5 ? 1 : -1
        const p = at(t, (w / 2 + 1.13) * side)
        if (special) {
          for (let s of [-1, 1]) lamp(...at(t, 2.85 * s))
        } else if (!bridge && !land.blocked(...p)) {
          if (rnd() < 0.48) lamp(...p)
          else tree(...p, 0.8 + rnd() * 0.6)
        }
      }
    }
    if (id === 0)
      segment(...bridgePoint(40), ...bridgePoint(1020), 6, true, true)
    for (const [w, r, bridge] of data.r) {
      if (Math.abs(r.x - x) > r.w + 240 || Math.abs(r.z - z) > r.d + 240)
        continue
      for (let j = 2; j < r.length; j += 2)
        segment(r[j - 2], r[j - 1], r[j], r[j + 1], w, bridge)
    }
    for (const r of data.g)
      if (
        Math.abs(r.x - x) < 190 &&
        Math.abs(r.z - z) < 190 &&
        r.w > 6 &&
        r.d > 6
      ) {
        for (let j = 0; j < Math.min(12, (r.w * r.d) / 55); j++) {
          const a = r.x + r.w * (rnd() - 0.5),
            b = r.z + r.d * (rnd() - 0.5)
          if (!land.blocked(a, b)) tree(a, b, 0.95 + 0.6 * rnd())
        }
      }
    current = build()
    scene.add(current)
    segments.sort((a, b) => a.dist - b.dist)
    agents = []
    for (let pool of [people, traffic]) {
      const foot = pool === people
      const routes = segments.filter((o) =>
        foot ? !o.bridge || o.special || id !== 0 : !o.special,
      )
      pool.forEach((obj, i) => {
        obj.visible = false
        if (!routes.length) return
        const route = routes[i % Math.min(routes.length, 10)]
        const { len, center, w, special } = route,
          sign = i % 4 < 2 ? 1 : -1
        let side = foot
          ? (i % 2 ? 1 : -1) * (special ? 0.65 + rnd() * 1.55 : w * 0.5 + 0.83)
          : sign * w * 0.2
        const pos =
          (len +
            center +
            (i % 2 ? -1 : 1) * (8 + i * (foot ? 5.1 : 13.4) + rnd() * 8)) %
          len
        if (foot && land.blocked(...route.at(pos, side))) side *= -1
        agents.push({
          route,
          obj,
          foot,
          side,
          pos,
          sign,
          speed: foot ? 1.2 + rnd() * 0.5 : 8.5,
        })
      })
    }
  }
  function animate(t, dt, x, z) {
    for (const a of agents) {
      const { obj, route, foot, side, speed } = a
      a.pos += a.sign * dt * speed
      if (a.pos < 0 || a.pos > route.len) {
        if (foot) {
          a.sign *= -1
          a.pos = T.MathUtils.clamp(a.pos, 0, route.len)
        } else a.pos = a.sign > 0 ? 0 : route.len
      }
      const [u, v] = route.at(a.pos, side)
      const dist = Math.hypot(u - x, v - z)
      obj.visible = dist > (foot ? 1 : 2.6) && dist < (foot ? 85 : 156)
      if (!obj.visible) continue
      obj.position.set(u, 0.01, v)
      obj.rotation.y = Math.atan2(-route.ux * a.sign, -route.uz * a.sign)
      if (foot) obj.animate(t, t * speed * 4, 0.8)
    }
  }
  return { build, animate }
}
