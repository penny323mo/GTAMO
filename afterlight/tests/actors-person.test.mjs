import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createPerson } from '../src/actors/index.ts'

function bounds(root) {
  root.updateMatrixWorld(true)
  return new Box3().setFromObject(root, true)
}
function range(name, value, min, max) {
  assert.ok(Number.isFinite(value) && value >= min && value <= max, name + ' = ' + value + ', expected [' + min + ', ' + max + ']')
}

test('the hero stands on the street in metres and has a single lit, articulated 3D silhouette', () => {
  const actor = createPerson({ hero: true })
  actor.pose({ time: 0, speed: 0 })
  const box = bounds(actor.root)
  const size = box.getSize(new Vector3())
  range('standing height', size.y, 1.68, 1.90)
  range('relaxed width', size.x, .42, .75)
  range('depth', size.z, .24, .55)
  range('shoe contact', box.min.y, -.01, .01)
  const surfaces = []
  actor.root.traverseVisible(o => { if (o.isMesh) surfaces.push(o) })
  assert.equal(surfaces.length, 1)
  const [body] = surfaces
  assert.ok(body.isSkinnedMesh && body.material.isMeshStandardMaterial, 'skin must respond to joint movement and street lighting')
  assert.ok(body.material.vertexColors && body.castShadow && body.receiveShadow)
  const { position, normal, color, skinWeight } = body.geometry.attributes
  assert.ok(position.count > 0 && normal.count === position.count && color.count === position.count)
  const colours = new Set()
  for (let i = 0; i < position.count; i++) {
    range('normal length', new Vector3().fromBufferAttribute(normal, i).length(), .98, 1.02)
    range('skin weights', skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i), .999, 1.001)
    colours.add([color.getX(i), color.getY(i), color.getZ(i)].join('|'))
  }
  assert.ok(colours.size >= 10, 'clothes, skin, hair, trims and footwear')
  actor.dispose()
})

function joint(actor, name) {
  return actor.root.getObjectByName(name).getWorldPosition(new Vector3())
}
function frame(actor, action, phase, speed = 0) {
  actor.pose({ time: 0, speed, phase, action })
  const box = bounds(actor.root)
  return {
    left: joint(actor, 'foot.L'), right: joint(actor, 'foot.R'),
    armL: joint(actor, 'hand.L'), armR: joint(actor, 'hand.R'),
    head: joint(actor, 'head'), hip: joint(actor, 'pelvis'), box
  }
}

test('walking and running alternate planted feet and opposing arms without moving the world root', () => {
  const actor = createPerson({ hero: true })
  for (const [action, speed] of [['walk', 1.45], ['run', 4.8]]) {
    const step = frame(actor, action, 0, speed)
    const next = frame(actor, action, .5, speed)
    assert.ok(step.left.z - step.right.z > .32 && next.right.z - next.left.z > .32, action + ' exchanges feet')
    assert.ok(step.armR.z - step.armL.z > .17 && next.armL.z - next.armR.z > .17, action + ' counters with arms')
    let maxLift = 0
    for (let i = 0; i < 36; i++) {
      const f = frame(actor, action, i / 36, speed)
      range(action + ' floor', f.box.min.y, -.012, action === 'run' ? .21 : .012)
      maxLift = Math.max(maxLift, f.left.y - .092)
      if (i < (action === 'run' ? 12 : 20)) range(action + ' stance', f.left.y, .089, .095)
    }
    assert.ok(maxLift > (action === 'run' ? .17 : .061), action + ' clears the pavement')
    const replay = frame(actor, action, 1, speed)
    assert.ok(replay.left.distanceTo(step.left) < .00001 && replay.armL.distanceTo(step.armL) < .00001)
  }
  assert.deepEqual(actor.root.position.toArray(), [0,0,0])
  assert.deepEqual(actor.root.quaternion.toArray(), [0,0,0,1])
  actor.dispose()
})

test('air, driving and hand-to-hand clips have usable poses and return cleanly to idle', () => {
  const actor = createPerson({ hero: true })
  const idle = frame(actor, 'idle', 0)
  const jump = frame(actor, 'jump', .5)
  assert.ok(Math.min(jump.left.y, jump.right.y) > .2, 'jump tucks both feet above simulation origin')
  const vault = frame(actor, 'vault', .5)
  assert.ok(vault.head.y < jump.head.y - .19, 'vault folds torso')
  assert.ok(Math.max(vault.left.z, vault.right.z) > .34, 'lead leg clears the rail')
  assert.ok(Math.max(vault.armL.z, vault.armR.z) > .31, 'reaching arm meets rail')
  const seated = frame(actor, 'drive', .5)
  range('seat height', seated.hip.y, .45, .68)
  assert.ok(seated.armL.z > .3 && seated.armR.z > .3 && seated.left.z > .36 && seated.right.z > .36)
  const guard = frame(actor, 'guard', .5)
  assert.ok(guard.armL.y > 1.27 && guard.armR.y > 1.27 && guard.armL.z > .1)
  const strike = frame(actor, 'strike', .5)
  assert.ok(strike.armR.z > guard.armR.z + .16 && strike.armL.z < strike.armR.z)
  const counter = frame(actor, 'counter', .5)
  assert.ok(counter.armL.z > guard.armL.z + .13 && counter.armR.z < counter.armL.z)
  const dodge = frame(actor, 'dodge', .5)
  assert.ok(Math.abs(dodge.head.x) > .16 && dodge.head.y < idle.head.y - .14)
  for (const action of ['guard', 'strike', 'dodge', 'counter', 'drive']) {
    for (let i = 0; i <= 10; i++) {
      const f = frame(actor, action, i / 10)
      range(action + ' planted sole', f.box.min.y, -.012, .012)
    }
  }
  const reset = frame(actor, 'idle', 0)
  for (const key of ['head','armL','armR','left','right','hip']) {
    assert.ok(reset[key].distanceTo(idle[key]) < .00001, key + ' resets')
  }
  actor.dispose()
})

function skin(actor) {
  const items = []
  actor.root.traverseVisible(o => { if (o.isMesh) items.push(o) })
  assert.equal(items.length, 1)
  return items[0]
}

test('pedestrian LOD preserves posed landmarks, fits a one-draw crowd budget and varies the cast', () => {
  const cast = new Set()
  for (let variant = 0; variant < 8; variant++) {
    const npc = createPerson({ variant })
    const before = frame(npc, 'walk', .17, 1.3)
    const detail = skin(npc).geometry.index.count / 3
    const high = bounds(npc.root)
    range('detailed pedestrian', detail, 1000, 6200)
    npc.setLod('low')
    const low = skin(npc)
    const count = low.geometry.index.count / 3
    range('distant walker triangles', count, 150, 1450)
    assert.ok(count < detail * .45)
    const coarse = bounds(npc.root)
    range('height delta', Math.abs(high.max.y - coarse.max.y), 0, .065)
    range('ground delta', Math.abs(high.min.y - coarse.min.y), 0, .012)
    const after = frame(npc, 'walk', .17, 1.3)
    for (const key of ['head','armL','armR','left','right','hip']) {
      assert.ok(before[key].distanceTo(after[key]) < .001)
    }
    const palette = new Set()
    const colours = low.geometry.getAttribute('color')
    for (let i = 0; i < colours.count; i++) palette.add([colours.getX(i),colours.getY(i),colours.getZ(i)].join(','))
    cast.add([...palette].sort().join('/'))
    npc.setLod('high')
    assert.equal(skin(npc).geometry.index.count / 3, detail)
    npc.dispose()
  }
  assert.equal(cast.size, 8, 'eight visually distinct outfits')
})

test('crowd members share surfaces but never poses and only the last release frees GPU geometry', () => {
  const a = createPerson({ variant: 5, lod: 'low' })
  const b = createPerson({ variant: 5, lod: 'low' })
  const first = skin(a), second = skin(b)
  assert.equal(first.geometry.uuid, second.geometry.uuid)
  assert.equal(first.material.uuid, second.material.uuid)
  assert.notEqual(first.skeleton.uuid, second.skeleton.uuid)
  frame(a, 'run', .1, 4)
  frame(b, 'run', .6, 4)
  assert.ok(joint(a,'foot.L').distanceTo(joint(b,'foot.L')) > .28)
  let geometryReleases = 0, materialReleases = 0
  first.geometry.addEventListener('dispose', () => geometryReleases++)
  first.material.addEventListener('dispose', () => materialReleases++)
  a.dispose()
  a.dispose()
  assert.deepEqual([geometryReleases, materialReleases], [0,0])
  b.dispose()
  b.dispose()
  assert.deepEqual([geometryReleases, materialReleases], [1,1])
})

test('a planted foot stays on its patch of pavement at the simulation walking and running speeds', () => {
  for (const options of [{hero:true},{variant:1,lod:'low'},{variant:4}]) {
    const actor = createPerson(options)
    for (const [action,speed,dt] of [['walk',1.4,.12],['walk',2.2,.12],['run',5.4,.09]]) {
      const planted = t => {
        actor.root.position.z = t*speed
        actor.pose({action,time:t,speed})
        actor.root.updateMatrixWorld(true)
        return joint(actor,'foot.L')
      }
      const start = planted(0)
      const end = planted(dt)
      range('stance slip '+action+' at '+speed, start.distanceTo(end), 0, .018)
    }
    actor.dispose()
  }
})
