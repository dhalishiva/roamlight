import { MathUtils } from 'three'

export const WALK_SPEED = 1.82
export const RUN_SPEED = 7
const { lerp, clamp, damp, smoothstep } = MathUtils
const { sin, cos, atan2, hypot, acos } = Math
const TAU = Math.PI * 2

// One cycle runs from the heel strike of one foot to its next heel strike.
// The model faces +Z. Coordinates below are in metres on the 1.8 m rig.
// Frames contain time, ankle travel, ankle height and toe-down pitch.
const walk = [
  [0, 0.342, 0.12, -0.245],
  [0.08, 0.215, 0.095, 0],
  [0.27, -0.08, 0.095, 0],
  [0.41, -0.297, 0.11, 0.085],
  [0.5, -0.423, 0.18, 0.46],
  [0.58, -0.484, 0.244, 0.91],
  [0.68, -0.257, 0.243, 0.78],
  [0.79, 0.068, 0.17, 0.27],
  [0.9, 0.306, 0.142, -0.125],
  [0.96, 0.37, 0.139, -0.25],
]
const run = [
  [0, 0.35, 0.112, -0.09],
  [0.065, 0.106, 0.097, 0.014],
  [0.125, -0.119, 0.103, 0.045],
  [0.2, -0.389, 0.181, 0.47],
  [0.268, -0.564, 0.253, 1.03],
  [0.36, -0.612, 0.416, 1.39],
  [0.5, -0.374, 0.629, 1.42],
  [0.62, -0.083, 0.559, 1.2],
  [0.74, 0.161, 0.393, 0.73],
  [0.85, 0.366, 0.257, 0.134],
  [0.935, 0.444, 0.186, -0.14],
]

// Periodic cubic interpolation keeps velocity continuous through contact.
function sample(keys, t, k) {
  let i = 0
  while (i + 1 < keys.length && keys[i + 1][0] <= t) i++
  const n = keys.length
  const prev = keys[(i + n - 1) % n],
    a = keys[i],
    b = keys[(i + 1) % n],
    next = keys[(i + 2) % n]
  const span = (b[0] - a[0] + 1) % 1
  const u = (t - a[0]) / span
  const m0 = (span * (b[k] - prev[k])) / ((b[0] - prev[0] + 1) % 1)
  const m1 = (span * (next[k] - a[k])) / ((next[0] - a[0] + 1) % 1)
  return (
    lerp(a[k], b[k], u * u * (3 - 2 * u)) +
    u * (1 - u) * ((1 - u) * m0 - u * m1)
  )
}

const restAngle = ({ position: p }) => atan2(-p.z, -p.y)
export function locomotion(model, scale, offset = 0) {
  const joint = (name) => model.getObjectByName(name)
  const hips = joint('hips'),
    spine = joint('spine'),
    chest = joint('chest'),
    neck = joint('neck'),
    head = joint('head')
  const sides = ['L', 'R'].map((side, i) => {
    const [
      thigh,
      shin,
      foot,
      toe,
      clavicle,
      arm,
      forearm,
      hand,
      fingers,
      tips,
      thumb,
    ] = [
      'thigh',
      'shin',
      'foot',
      'toe',
      'clavicle',
      'upperArm',
      'forearm',
      'hand',
      'fingers',
      'tips',
      'thumb',
    ].map((n) => joint(n + side))
    return {
      s: i ? -1 : 1,
      thigh,
      shin,
      foot,
      toe,
      clavicle,
      arm,
      forearm,
      hand,
      fingers,
      tips,
      thumb,
      upper: hypot(shin.position.y, shin.position.z),
      lower: hypot(foot.position.y, foot.position.z),
      thighRest: restAngle(shin),
      shinRest: restAngle(foot),
      armRest: restAngle(forearm),
      forearmRest: restAngle(hand),
    }
  })
  let phase = offset,
    t = offset * 4,
    stride = 0,
    sprint = 0,
    flight = 0
  const pose = (dt, speed = 0, jump = 0) => {
    t += dt
    const prev = phase
    const normalized = speed / scale
    const fast = smoothstep(normalized, 2, 5.7)
    const strideLength = lerp(1.55, 3.75, fast)
    phase = (phase + (normalized * dt) / strideLength) % 1
    const strike = Math.floor(2 * prev) !== Math.floor(2 * phase)
    stride = damp(stride, clamp(normalized / 1.3, 0, 1), 18, dt)
    sprint = damp(sprint, fast, 13, dt)
    flight = damp(flight, clamp(jump * 4, 0, 1), 19, dt)
    const angle = phase * TAU,
      breath = sin(t * 2.42)
    // At speed the knee and opposite arm lead heel contact during flight.
    const pump = angle + 0.93 * sprint
    const bob = lerp(
      0.874 - 0.022 * cos(2 * angle - 0.32),
      0.845 - 0.054 * cos(2 * angle - 1.63),
      sprint,
    )
    const hipYaw = -stride * lerp(0.099, 0.148, sprint) * cos(angle - 0.1)
    const chestYaw = stride * lerp(0.123, 0.209, sprint) * cos(pump - 0.23)
    const lean =
      stride * (0.054 + 0.162 * sprint + 0.015 * cos(2 * angle)) +
      0.009 * breath
    hips.position.set(
      0.004 * sin(t * 1.42) + 0.024 * stride * sin(angle + 0.11),
      lerp(0.918, bob, stride),
      -0.024,
    )
    hips.rotation.set(0, hipYaw, -0.035 * stride * sin(angle - 0.05), 'YXZ')
    spine.rotation.set(
      lean * 0.54,
      (chestYaw - hipYaw) * 0.53,
      0.025 * stride * sin(angle),
    )
    chest.rotation.set(
      lean * 0.46,
      (chestYaw - hipYaw) * 0.47,
      0.024 * stride * sin(angle - 0.3),
    )
    chest.scale.set(1 + 0.004 * breath, 1 + 0.005 * breath, 1 + 0.011 * breath)
    neck.rotation.set(-lean * 0.5, -0.46 * chestYaw, 0)
    head.rotation.set(
      -lean * 0.35 + 0.013 * breath,
      -0.38 * chestYaw + 0.04 * sin(t * 0.85) * (1 - stride),
      -0.015 * stride * sin(angle),
    )

    for (const limb of sides) {
      const {
        s,
        thigh,
        shin,
        foot,
        toe,
        clavicle,
        arm,
        forearm,
        hand,
        fingers,
        tips,
        thumb,
        upper,
        lower,
      } = limb
      const p = s === 1 ? phase : (phase + 0.5) % 1
      const z = lerp(sample(walk, p, 1), sample(run, p, 1), sprint)
      const y = lerp(sample(walk, p, 2), sample(run, p, 2), sprint)
      const pitch = lerp(sample(walk, p, 3), sample(run, p, 3), sprint)
      // Solve the two segments from the moving hip to the planted ankle.
      const dz = z - hips.position.z + sin(hipYaw) * thigh.position.x
      const dy = hips.position.y + thigh.position.y - y
      const len = clamp(hypot(dy, dz), 0.05, upper + lower)
      const flex = acos(
        clamp(
          (len * len - upper * upper - lower * lower) / (2 * upper * lower),
          -1,
          1,
        ),
      )
      const hip =
        -atan2(dz, dy) - atan2(lower * sin(flex), upper + lower * cos(flex))
      const a = hip - limb.thighRest,
        b = flex + limb.thighRest - limb.shinRest
      thigh.rotation.set(
        lerp(a * stride, -0.55 + s * 0.23, flight),
        -hipYaw * 0.93,
        -s * stride * 0.066,
        'YXZ',
      )
      shin.rotation.x = lerp(b * stride, 0.98 - s * 0.19, flight)
      foot.rotation.x = lerp((pitch - a - b) * stride, -0.27, flight)
      toe.rotation.x =
        -Math.max(0, pitch - 0.13) *
        stride *
        lerp(0.52, 0.17, smoothstep(p, 0.53, 0.71))

      // The arm trails the opposite leg. Elbows flex on the forward drive,
      // with the wrist and finger curl following a little later.
      const swing = s * cos(pump - 0.24),
        lag = s * cos(pump - 0.53)
      const drive = stride * swing
      const shoulderPitch = lerp(
        0.08,
        0.068 + 0.384 * swing + sprint * (0.262 + 0.384 * swing),
        stride,
      )
      const elbowFlex = lerp(
        0.21,
        lerp(0.315 - 0.109 * lag, 1.57 - 0.155 * lag, sprint),
        stride,
      )
      const inward = 0.5 - 0.5 * drive
      clavicle.rotation.set(
        0.006 * breath,
        0.025 * drive * s,
        0.012 * breath * s + 0.042 * s * stride * sprint * inward,
      )
      arm.rotation.set(
        shoulderPitch - lean - limb.armRest - 0.17 * flight,
        -s * (0.019 + 0.062 * inward * sprint) - chestYaw * 0.59,
        -s * (0.024 - 0.039 * sprint - 0.019 * drive),
        'YXZ',
      )
      forearm.rotation.set(
        -elbowFlex + limb.armRest - limb.forearmRest,
        -s * (0.04 + 0.11 * sprint),
        -s * (0.02 + 0.015 * sprint),
      )
      hand.rotation.set(
        0.056 + 0.077 * stride * s * sin(pump - 0.49),
        s * (0.1 + 0.047 * sprint + 0.058 * lag * stride),
        -0.034 * s,
      )
      const curl = stride * s * sin(pump - 0.73)
      fingers.rotation.z =
        -s * (0.11 + 0.06 * inward + 0.59 * sprint + 0.045 * curl)
      tips.rotation.z =
        -s * (0.23 + 0.072 * inward + 0.74 * sprint + 0.076 * curl)
      thumb.rotation.set(
        0.08 + 0.18 * sprint,
        0.085 * s * inward,
        s * (0.05 + 0.21 * sprint),
      )
    }
    pose.running = sprint
    return strike
  }
  return pose
}
