import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createVehicle } from '../src/actors/index.ts'

function bounds(root) {
  root.updateMatrixWorld(true)
  return new Box3().setFromObject(root, true)
}
function check(name, value, min, max) {
  assert.ok(Number.isFinite(value) && value >= min && value <= max, name + ': ' + value + ', expected [' + min + ', ' + max + ']')
}
function inspect(vehicle, expected) {
  vehicle.pose({ distance: 0, steer: 0 })
  const b = bounds(vehicle.root)
  const size = b.getSize(new Vector3())
  check('minimum Y', b.min.y, -.005, .005)
  check('width incl mirrors', size.x, ...expected.width)
  check('length', size.z, ...expected.length)
  check('height', size.y, ...expected.height)
  const wheels = [], surfaces = []
  vehicle.root.traverseVisible(node => {
    if (node.name.startsWith('wheel.')) wheels.push(node)
    if (node.isMesh) surfaces.push(node)
  })
  assert.equal(wheels.length, expected.wheels)
  check('draw budget', surfaces.length, 1, 3)
  assert.ok(surfaces.some(s=>s.castShadow && s.receiveShadow && s.material.isMeshStandardMaterial))
  let total = 0
  const n = new Vector3()
  for (const s of surfaces) {
    total += s.geometry.index.count / 3
    const a = s.geometry.attributes.normal
    for(let i = 0; i < a.count; i++) check('unit normal', n.fromBufferAttribute(a, i).length(), .98, 1.02)
  }
  check('useful detail, bounded', total, 1200, expected.max)
  vehicle.dispose()
}

test('the original right-hand-drive saloon sits on four tyres and fits a compact street stall', () => {
  inspect(createVehicle('car'), {width:[1.82,2.18], length:[4.1,4.62], height:[1.35,1.63], wheels:4, max:15500})
})

function driveChecks(kind) {
  const v = createVehicle(kind)
  const front = v.root.getObjectByName(kind === 'bike' ? 'wheel.front' : 'wheel.front.R')
  const rear = v.root.getObjectByName(kind === 'bike' ? 'wheel.rear' : 'wheel.rear.R')
  const light = v.root.getObjectByName('lights')
  const nose = v.root.getObjectByName('nose')
  const door = v.root.getObjectByName('door')
  const initial = bounds(v.root)
  const before = light.material.color.r
  const travel = front.parent.position.y * Math.PI / 2
  const forward = { distance: travel, steer: .36, lights: true, damage: .9, door: 1 }
  v.pose(forward)
  check('quarter-turn front', front.rotation.x, 1.569, 1.572)
  check('quarter-turn rear', rear.rotation.x, 1.569, 1.572)
  check('steered axle', front.parent.rotation.y, .35, .37)
  check('fixed rear axle', rear.parent.rotation.y, -.001, .001)
  assert.ok(light.material.color.r > before * 2, 'lamps illuminate')
  assert.ok(Math.abs(nose.rotation.x) + Math.abs(nose.rotation.z) > .035, 'damage crushes front panels')
  if (kind === 'car') {
    assert.ok(door.rotation.y > .82)
    assert.ok(bounds(v.root).min.x < initial.min.x - .4, 'right door swings clear of its sill')
  }
  if (kind === 'bus') {
    assert.ok(door.position.z < 3.14, 'boarding door slides along the left flank')
    assert.ok(door.position.x > 1.17)
  }
  v.pose({ distance: -travel, steer: -.3 })
  check('reverse spin', front.rotation.x, -1.572, -1.569)
  v.pose({ distance: 0, steer: 0 })
  const restored = bounds(v.root)
  assert.ok(initial.min.distanceTo(restored.min) < .001 && initial.max.distanceTo(restored.max) < .001)
  assert.equal(light.material.color.r, before)
  assert.equal(nose.rotation.x, 0)
  assert.deepEqual(v.root.position.toArray(), [0,0,0])
  v.dispose()
}
test('the saloon turns, reverses, lights up and opens its right-hand door, with reversible damage', () => driveChecks('car'))

test('the street motorcycle has two free wheels, a narrow handlebars envelope and steerable forks', () => {
  inspect(createVehicle('bike'), {width:[.67,.95], length:[1.9,2.3], height:[1.02,1.43], wheels:2, max:11000})
  driveChecks('bike')
})

test('the low-floor city bus leaves kerbside access on its left and carries a full-height cabin', () => {
  inspect(createVehicle('bus'), {width:[2.4,2.92], length:[8.7,9.8], height:[2.88,3.55], wheels:4, max:24000})
  driveChecks('bus')
})

test('riders remain inside each vehicle at steering lock, with hands at control points and feet above the floor', async () => {
  const { createPerson } = await import('../src/actors/index.ts')
  const actor = createPerson({ hero: true })
  for (const kind of ['car','bike','bus']) {
    const vehicle = createVehicle(kind)
    assert.ok(vehicle.seat, kind + ' exposes the driver mounting point')
    vehicle.root.position.set(71, .867, -54)
    vehicle.root.rotation.y = .84
    vehicle.seat.add(actor.root)
    for (const steer of [-.44,0,.44]) {
      vehicle.pose({distance:1,steer})
      actor.pose({action:'drive',vehicle:kind,steer,time:3,speed:2})
      vehicle.root.updateMatrixWorld(true)
      const limits = new Box3().setFromObject(actor.root,true)
      const floor = kind==='bike'?.251:kind==='bus'?.417:.335
      check(kind+' shoes',limits.min.y-.867,floor,floor+.135)
      const roof = kind==='bike'?1.967:kind==='bus'?2.53:1.414
      assert.ok(limits.max.y-.867 < roof, kind + ' headroom ' + (limits.max.y-.867))
      for(const side of ['L','R']) {
        const grip = actor.root.getObjectByName('grip.'+side).getWorldPosition(new Vector3())
        const control = vehicle.root.getObjectByName('control.'+side).getWorldPosition(new Vector3())
        check(kind + ' grip.'+side+' distance at '+steer,grip.distanceTo(control),0,.065)
      }
      if(kind==='bike')assert.equal(actor.root.getObjectByName('helmet')?.visible,true)
    }
    actor.root.removeFromParent()
    vehicle.dispose()
  }
  actor.pose({time:0,speed:0})
  assert.ok(!actor.root.getObjectByName('helmet')?.visible)
  actor.dispose()
})

test('at full lock the motorcyclist follows both grips without stretching past the handlebars', async () => {
  const { createPerson } = await import('../src/actors/index.ts')
  const v = createVehicle('bike')
  const actor = createPerson({hero:true})
  v.seat.add(actor.root)
  for (const steer of [-.67,-.55,.55,.67]) {
    v.pose({distance:4,steer})
    actor.pose({time:0,speed:2,action:'drive',vehicle:'bike',steer})
    v.root.updateMatrixWorld(true)
    for (const side of ['L','R']) {
      const point = name => v.root.getObjectByName(name+'.'+side).getWorldPosition(new Vector3())
      check('wrist contact at '+steer,point('grip').distanceTo(point('control')),0,.035)
    }
  }
  actor.dispose()
  v.dispose()
})

test('the motorcycle steering head stays connected to its front spindle throughout a turn', () => {
  const bike = createVehicle('bike')
  const separation = yaw => {
    bike.pose({ distance: 0, steer: yaw })
    bike.root.updateMatrixWorld(true)
    const axle = bike.root.getObjectByName('wheel.front').getWorldPosition(new Vector3())
    const end = bike.root.getObjectByName('control.R').getWorldPosition(new Vector3())
    return axle.distanceTo(end)
  }
  const neutral = separation(0)
  for (const angle of [-.55,-.25,.25,.55]) check('rigid fork',Math.abs(separation(angle)-neutral),0,.001)
  bike.dispose()
})
