import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createVehicle } from '../src/actors/vehicle.ts'

function saloon(t) {
  const car = createVehicle('car', 0x304b69)
  t.after(() => car.dispose())
  return car
}

function vertices(mesh) {
  const { position, normal, color, skinIndex } = mesh.geometry.attributes
  return Array.from({ length: position.count }, (_, i) => ({
    x: position.getX(i), y: position.getY(i), z: position.getZ(i),
    n: new Vector3().fromBufferAttribute(normal, i), c: new Vector3().fromBufferAttribute(color, i),
    bone: mesh.skeleton.bones[skinIndex.getX(i)].name, i
  }))
}

test('saloon keeps original dimensions, shared geometry, three indexed draws and skin budget', t => {
  const a = saloon(t), b = saloon(t)
  const meshes = a.root.children.filter(o => o.isMesh)
  assert.deepEqual(meshes.map(o => o.name), ['body', 'glazing', 'lights'])
  const bounds = new Box3().setFromObject(a.root, true)
  assert.ok(bounds.min.distanceTo(new Vector3(-1.073364, 0, -2.195)) < .006)
  assert.ok(bounds.max.distanceTo(new Vector3(1.073364, 1.459, 2.285)) < .006)
  let triangles = 0
  for (const mesh of meshes) {
    const other = b.root.getObjectByName(mesh.name)
    assert.equal(mesh.geometry, other.geometry)
    assert.notEqual(mesh.skeleton, other.skeleton)
    assert.equal(mesh.geometry.groups.length, 0)
    assert.equal(mesh.material.map, null)
    triangles += mesh.geometry.index.count / 3
    const { normal, skinWeight: w } = mesh.geometry.attributes
    const n = new Vector3()
    for (let i = 0; i < normal.count; i++) {
      assert.ok(Math.abs(n.fromBufferAttribute(normal, i).length() - 1) < .001)
      assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < .00001)
      assert.ok(w.getX(i) >= 0 && w.getY(i) >= 0)
    }
  }
  assert.ok(triangles <= 15500, String(triangles))
})

test('saloon windscreens curve across the car and show graduated tint with distinct normals', t => {
  const glass = saloon(t).root.getObjectByName('glazing')
  const v = vertices(glass)
  for (const end of [-1, 1]) {
    const row = v.filter(p => p.z * end > .6 && p.y > 1.14 && p.y < 1.21)
    const mid = row.filter(p => Math.abs(p.x) < .01)
    const edge = row.filter(p => Math.abs(p.x) > .72)
    assert.ok(mid.length && edge.length, 'missing mid-height cross section')
    const crown = Math.max(...mid.map(p => p.z * end))
    const rim = Math.max(...edge.map(p => p.z * end))
    assert.ok(crown - rim >= .03, 'glass camber in metres ' + (crown - rim))
    assert.ok(mid.every(p => p.n.z * end > .35 && p.n.y > .35), 'outward crown normals')
  }
  assert.ok(glass.geometry.index.count / 3 >= 120)
  assert.ok(new Set(v.map(p => p.c.toArray().join(','))).size >= 8)
  assert.ok(new Set(v.map(p => p.n.toArray().map(x => x.toFixed(3)).join(','))).size >= 64)
})

test('saloon moving side window follows just the driver hinge through the full arc', t => {
  const a = saloon(t), glass = a.root.getObjectByName('glazing')
  const points = vertices(glass)
  assert.ok(points.filter(p => p.bone === 'door').length >= 12)
  for (const door of [.3, .75, 1, 0]) {
    a.pose({ distance: 1.1, steer: .19, door })
    a.root.updateMatrixWorld(true)
    for (const { i, x, y, z, bone } of points) {
      const before = new Vector3(x, y, z)
      if (bone === 'door') {
        assert.ok(x < 0 && z > -.1)
        const hinge = a.root.getObjectByName('door')
        before.sub(hinge.position).applyQuaternion(hinge.quaternion).add(hinge.position)
      }
      assert.ok(before.distanceTo(glass.getVertexPosition(i, new Vector3())) < .00001)
    }
  }
})

test('saloon rear lamp tiers turn onto each quarter panel below the high stop', t => {
  const lights = vertices(saloon(t).root.getObjectByName('lights'))
  for (const side of [-1, 1]) {
    const lamp = lights.filter(p => p.x * side > .44 && p.z < -1.7 && p.c.x > p.c.y * 2)
    assert.ok(Math.max(...lamp.map(p => p.z)) - Math.min(...lamp.map(p => p.z)) > .14)
    assert.ok(lamp.some(p => p.y > .8 && p.x * side > .83))
    const centre = lamp.filter(p => Math.abs(p.x) > .5 && Math.abs(p.x) < .7)
    assert.ok(centre.some(p => p.y > .8) && centre.some(p => p.y < .75))
    assert.ok(lamp.every(p => p.bone === 'chassis'))
  }
  assert.ok(lights.some(p => Math.abs(p.x) < .2 && p.z < -.7 && p.y > 1.25))
})

test('saloon fantasy plates have relief strokes and deform with the correct panel', t => {
  const car = saloon(t), body = car.root.getObjectByName('body')
  const points = vertices(body)
  car.pose({ distance: 0, steer: 0, damage: .95 })
  car.root.updateMatrixWorld(true)
  for (const end of [-1, 1]) {
    const plate = points.filter(p => Math.abs(p.x) < .24 && p.z * end > (end < 0 ? 2.169 : 2.274)
      && p.y > (end < 0 ? .54 : .34) && p.y < (end < 0 ? .70 : .475)
      && p.c.x > .49 && p.c.y > .54 && p.c.z > .5)
    assert.ok(new Set(plate.map(p => p.x.toFixed(3))).size > 12, 'multiple distinct marks')
    assert.ok(new Set(plate.map(p => p.y.toFixed(3))).size > 5, 'relief stroke profiles')
    for (const { i, x, y, z, bone } of plate) {
      const d = body.getVertexPosition(i, new Vector3()).distanceTo(new Vector3(x, y, z))
      assert.equal(bone, end === 1 ? 'nose' : 'chassis')
      assert.ok(end === 1 ? d > .1 : d < .0001)
    }
  }
})
