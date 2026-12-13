import * as T from 'three'
import { actor, disposeTree } from './actors'
import { kit, bridgePoint } from './landmarks'
import { random } from './terrain'
import { models, placeInstances } from './assets'
function car(id, n) {
  const name =
    id === 0 && n % 3 === 0
      ? 'city-taxi1'
      : id === 4 && n % 4 === 0
        ? 'city-bus1'
        : n % 2
          ? 'suv1'
          : 'hatchback1'
  const container = new T.Group(),
    body = models.get(name).scene.clone()
  body.rotation.y = Math.PI
  container.add(body)
  return container
}
export function street(scene, data, id, land) {
  let current,
    agents = []
  const people = Array.from({ length: 12 }, (_, i) => actor(i + 3, true))
  const traffic = Array.from({ length: 8 }, (_, i) => car(id, i))
  scene.add(...people, ...traffic)
  function addShadows(shadow) {
    for (const ped of people) {
      const contact = shadow.clone()
      contact.position.y = 0.017
      ped.add(contact)
    }
    for (const vehicle of traffic) {
      const contact = shadow.clone()
      contact.position.y = 0.016
      contact.scale.set(2.3, 5, 1)
      vehicle.add(contact)
    }
  }
  function build(x, z) {
    if (current) {
      scene.remove(current)
      disposeTree(current)
    }
    const { box, rod, build } = kit()
    const segments = [],
      rnd = random(677 + id)
    const placements = {},
      transform = new T.Object3D()
    if (id === 4) {
      for (let a = 75; a < 320; a += 16)
        for (let s of [-1, 1]) {
          const b = -23 + (a - 75) * 0.046 + s * 13.35
          lamp(a, b)
          box(0x335c58, a + 8, 0.43, b, 16.15, 0.86, 0.32, -0.046)
          box(0xe7c185, a + 8, 0.9, b, 16.15, 0.064, 0.38, -0.046)
        }
    }

    function prop(name, x, z, angle = 0, scale = 1) {
      transform.position.set(x, 0, z)
      transform.rotation.set(0, angle, 0)
      transform.scale.setScalar(scale)
      transform.updateMatrix()
      ;(placements[name] ??= []).push(transform.matrix.clone())
    }
    function tree(a, b, scale) {
      if (Math.hypot(a - x, b - z) < 5 || Math.hypot(a - x, b - z) > 175) return
      const blossom = (id === 1 || id === 2) && rnd() < 0.32
      prop(
        blossom ? 'cherry-blossom-tree2' : 'plane-tree2',
        a,
        b,
        rnd() * 6.28,
        scale * (blossom ? 0.92 : 0.67),
      )
    }
    function lamp(a, b, angle = 0) {
      prop('city-street-lamp1', a, b, angle, 0.69)
    }
    // Waterfront railings and footpaths follow the sampled shoreline.
    function promenade(x0, z0, x1, z1) {
      const length = Math.hypot(x1 - x0, z1 - z0),
        count = Math.ceil(length / 2)
      for (let j = 0; j <= count; j++) {
        const u = x0 + ((x1 - x0) * j) / count,
          v = z0 + ((z1 - z0) * j) / count
        box(0x404448, u, 0.49, v, 0.075, 1, 0.075)
      }
      for (let y of [0.19, 0.43, 0.66, 1])
        rod(
          y === 1 ? 0x83654b : 0x6a7178,
          [x0, y, z0],
          [x1, y, z1],
          y === 1 ? 0.092 : 0.035,
        )
    }
    if (id === 5) {
      promenade(-696.6, -330, -752, -174)
      segment(-703, -329, -755, -178, 3, false, true)
      for (let k = 0; k < 6; k++)
        prop('park-bench1', -704 - k * 9.16, -327 + k * 26, 1.22)
    }
    if (id === 3) {
      promenade(78.5, 594, 114, 581.5)
      promenade(114, 581.5, 133, 641)
      segment(75, 598, 111, 586, 3, false, true)
      prop('park-bench1', 83, 600, -0.32)
      lamp(79, 596)
      lamp(112, 584)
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
      if (len > 22)
        segments.push({ len, ux, uz, at, w, dist, center, special, bridge })
      if ((w < 6 && !special) || (special && id !== 0)) return
      for (let t = 10; t < len - 3; t += 22) {
        if (Math.abs(t - center) > 205) continue
        const side = rnd() < 0.5 ? 1 : -1
        const p = at(t, (w / 2 + 1.13) * side)
        if (special) {
          lamp(...at(t, 2.83 * (t % 44 < 22 ? 1 : -1)), Math.atan2(ux, uz))
        } else if (!bridge && !land.blocked(...p)) {
          const chance = rnd(),
            angle = Math.atan2(ux, uz) + (side * Math.PI) / 2
          if (chance < 0.35) lamp(...p, angle)
          else if (chance < 0.47) prop('park-bench1', ...p, angle)
          else if (chance < 0.54) prop('fire-hydrant1', ...p, angle)
          else tree(...p, 0.8 + rnd() * 0.5)
        }
      }
    }
    if (id === 2) {
      for (let i = 0; i < 9; i++) {
        const a = 335 - i * 14,
          b = 312 - i * 13.1
        for (let s of [-1, 1]) {
          if (i % 2 === 0)
            prop('park-bench1', a + s * 6.8, b - s * 6.8, s > 0 ? -0.82 : 2.32)
          else lamp(a + s * 6.8, b - s * 6.8)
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
        Math.abs(r.x - x) < 155 &&
        Math.abs(r.z - z) < 155 &&
        r.w > 6 &&
        r.d > 6
      ) {
        for (let j = 0; j < Math.min(5, (r.w * r.d) / 110); j++) {
          const a = r.x + r.w * (rnd() - 0.5),
            b = r.z + r.d * (rnd() - 0.5)
          if (!land.blocked(a, b)) tree(a, b, 0.95 + 0.6 * rnd())
        }
      }
    current = build()
    placeInstances(current, placements)
    scene.add(current)
    segments.sort((a, b) => a.dist - b.dist)
    agents = []
    for (let pool of [people, traffic]) {
      const foot = pool === people
      const routes = segments.filter((o) =>
        foot ? !o.bridge || o.special || id !== 0 : !o.special && o.w >= 5,
      )
      const near = routes.filter((r) => r.dist < (foot ? 56 : 115))
      const choices = near.length ? near : routes
      pool.forEach((obj, i) => {
        obj.visible = false
        if (!routes.length) return
        // Distribute walkers in both directions along the closest usable path.
        // Avoid spending the whole pool on other streets beyond the viewing radius.
        const lane = foot && i < 4 ? 0 : foot ? i - 3 : i
        const route = choices[lane % Math.min(choices.length, 9)]
        const { len, center, w, special } = route,
          sign = !foot && route.bridge && id === 0 ? 1 : i % 4 < 2 ? 1 : -1
        let side = foot
          ? (i % 4 === 1 || i % 4 === 2 ? 1 : -1) *
            (special && id === 0
              ? 0.65 + rnd() * 1.55
              : w < 5
                ? 0.3 + rnd() * 0.55
                : w * 0.5 + 0.83)
          : sign * w * 0.2
        const pos =
          (len * 8 +
            center +
            (i % 2 ? -1 : 1) * (7 + i * (foot ? 5.1 : 13.4) + rnd() * 5)) %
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
      obj.visible =
        dist > (foot ? 1 : 2.6) &&
        dist < (foot ? 67 : 148) &&
        !land.blocked(u, v)
      if (!obj.visible) continue
      obj.position.set(u, 0.01, v)
      obj.rotation.y = Math.atan2(-route.ux * a.sign, -route.uz * a.sign)
      if (foot) obj.animate(dt, speed)
    }
  }
  return { build, animate, addShadows }
}
