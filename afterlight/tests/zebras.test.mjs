import {test} from 'node:test'
import assert from 'node:assert/strict'
import {apart,overlap} from '../src/city/zebras.ts'
const at=(x,z,a,wide=8)=>({x,z,u:Math.cos(a),v:Math.sin(a),deep:2.74,wide})
test('two streets that fork at one crossing get one set of stripes, the wider street\'s',()=>{
 const a=at(0,0,0,7),b=at(0,0,.9,10);assert.ok(overlap(a,b));assert.deepEqual(apart([a,b]),[b])
})
test('crossings side by side, or end to end over a refuge, all stay',()=>{
 const list=[at(0,0,0),at(6,0,0),at(0,8.5,0),at(3,20,1)];assert.equal(apart(list).length,4);assert.ok(!overlap(at(0,0,0),at(2.5,0,0)))
})
