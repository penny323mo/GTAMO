import {test} from 'node:test'
import assert from 'node:assert/strict'
import {looksOut} from '../src/city/footprint.ts'
const box=(id,x,z,w,d,height)=>({id,height,points:[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]})
const face={x:0,z:0,c:1,s:0,width:12,y:0}
test('a wall over a square has windows; one over a lane keeps its blank side',()=>{
 assert.equal(looksOut(face,24,[box(1,0,-10,12,20,24)],1),true)
 assert.equal(looksOut(face,24,[box(1,0,-10,12,20,24),box(2,0,13,14,20,20)],1),false)
 assert.equal(looksOut(face,24,[box(2,0,45,14,20,20)],1),true,'across a wide open space')
})
test('a tower looks out over low houses, a house of their own height does not',()=>{
 const low=[box(2,0,13,14,20,12)];assert.equal(looksOut(face,70,low,1),true);assert.equal(looksOut(face,15,low,1),false)
})
