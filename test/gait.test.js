import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Bone, Vector3 } from 'three'
import { locomotion, WALK_SPEED, RUN_SPEED } from '../src/gait.js'

// Exercise the actual joint layout in each GLB without requiring WebGL.
function skeleton(name) {
  const file = readFileSync(
    new URL('../public/models/' + name + '.glb', import.meta.url),
  )
  const { nodes, skins } = JSON.parse(
    file.subarray(20, 20 + file.readUInt32LE(12)),
  )
  const bones = nodes.map((node) => {
    const bone = new Bone()
    bone.name = node.name
    if (node.translation) bone.position.fromArray(node.translation)
    return bone
  })
  nodes.forEach((node, i) =>
    node.children?.forEach((c) => bones[i].add(bones[c])),
  )
  const hips = bones[skins[0].skeleton]
  assert.equal(hips.name, 'hips')
  return hips
}

for (const [name, height] of [
  ['leo', 1.81],
  ['mia', 1.68],
  ['kai', 1.85],
]) {
  test(
    name +
      ' alternates opposite hands and feet and curls the hands during a run',
    () => {
      const rig = skeleton(name)
      const animate = locomotion(rig, height / 1.8)
      const point = (joint) =>
        rig.getObjectByName(joint).getWorldPosition(new Vector3())
      const curl = () => Math.abs(rig.getObjectByName('tipsL').rotation.z)
      const results = []
      for (const speed of [WALK_SPEED, RUN_SPEED]) {
        for (let i = 0; i < 100; i++) animate(1 / 60, speed)
        let strikes = 0,
          opposite = 0,
          max = 0
        for (let i = 0; i < 240; i++) {
          if (animate(1 / 60, speed)) strikes++
          const dz = point('handL').z - point('handR').z
          const feet = point('footL').z - point('footR').z
          if (feet * dz < 0) opposite++
          max = Math.max(max, Math.abs(dz))
          for (const joint of [
            'footL',
            'footR',
            'handL',
            'handR',
            'thumbL',
            'tipsR',
          ]) {
            const p = point(joint)
            assert.ok(p.toArray().every(Number.isFinite))
            assert.ok(p.y > 0.06 && p.y < 1.6)
          }
        }
        assert.ok(opposite > 210, 'Arms should counterbalance the stride')
        assert.ok(max > 0.4)
        results.push({ max, strikes, curl: curl() })
      }
      const [walk, run] = results
      assert.ok(run.max > walk.max)
      assert.ok(run.curl > walk.curl + 0.5)
      assert.ok(run.strikes > walk.strikes)
      assert.ok(run.strikes >= 14 && run.strikes <= 17)
      for (let i = 0; i < 60; i++) assert.equal(animate(1 / 60, 0), false)
      assert.ok(animate.running < 0.001)
      assert.ok(Math.abs(point('footL').z - point('footR').z) < 0.001)
    },
  )
  test(name + ' keeps the same stride across frame rates', () => {
    const sample = (fps) => {
      const model = skeleton(name)
      const step = locomotion(model, height / 1.8)
      for (let i = 0; i < fps * 2; i++) step(1 / fps, RUN_SPEED)
      return model.getObjectByName('handL').getWorldPosition(new Vector3())
    }
    assert.ok(sample(30).distanceTo(sample(120)) < 0.00001)
  })
}
