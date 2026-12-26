import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { createVehicle } from '../src/actors/vehicle.ts'

// Actual street-life car palette. Motifs identify a fleet colour, not an individual registration.
const paints = [0x304b69,0xc0c8c4,0x973e31,0x255957,0xe4b352]

function imprint(body, end) {
  const { normal, color, position } = body.geometry.attributes
  const motif = []
  const centre = end < 0 ? .616 : .405
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * end, y = position.getY(i) - centre
    if (position.getZ(i)*end <= (end < 0 ? 2.185 : 2.283) || Math.abs(x) > .24 || Math.abs(y) > .058) continue
    if (color.getY(i) < .55) continue
    assert.ok(normal.getZ(i)*end > .99, 'glyph must face the outside of the car')
    motif.push([Math.round(x*10000), Math.round(y*10000)])
  }
  assert.ok(motif.length > 30)
  return JSON.stringify(motif)
}

test('street car colours carry five distinct fictional motifs matching at both ends after repairs', () => {
  const marks = new Set()
  for (const colour of paints) {
    const car = createVehicle('car',colour)
    try {
      const meshes = car.root.children.filter(o => o.isMesh)
      const body = car.root.getObjectByName('body')
      const mark = imprint(body,-1)
      assert.equal(mark, imprint(body,1))
      marks.add(mark)
      assert.ok(meshes.reduce((n,m) => n + m.geometry.index.count/3,0) <= 15500)
      for (const damage of [0,.2,1,0]) {
        car.pose({distance: 19, steer: -.4, damage, door: damage, lights: !!damage})
        car.root.updateMatrixWorld(true)
        for (const mesh of meshes) {
          const p = new Vector3()
          for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
            mesh.getVertexPosition(i,p)
            assert.ok(p.lengthSq() < 2.95**2, 'posed geometry stays within the radius at the origin')
            assert.ok(mesh.boundingSphere.containsPoint(p), 'posed geometry stays in the actual culling sphere')
          }
        }
      }
      assert.equal(imprint(body,-1), mark)
      assert.equal(imprint(body,1), mark)
    } finally { car.dispose() }
  }
  assert.equal(marks.size, paints.length)
})
