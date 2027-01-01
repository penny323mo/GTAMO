import {test} from 'node:test'
import assert from 'node:assert/strict'
import {joinKerbs} from '../src/render/kerb-corners.ts'
const run=(x,from,to,o={})=>({a:[x,0],u:1,v:0,s:1,edge:3.5,from,to,...o})
test('a street that goes on under another number keeps one kerb',()=>{
 const a=run(0,0,20),b=run(20.3,0,15,{edge:3.7});assert.equal(joinKerbs([a,b]),1)
 assert.deepEqual([a.butt,b.butt],[[false,true],[true,false]]);assert.ok(a.to>=20.3+b.from,'no gap left');assert.ok(a.to-20.3-b.from<.05)
})
test('drawn the other way round it is still the same kerb',()=>{
 const a=run(0,0,20),b={a:[40,0],u:-1,v:0,s:-1,edge:3.5,from:0,to:19.8};assert.equal(joinKerbs([a,b]),1);assert.ok(a.butt[1]&&b.butt[1]);assert.ok(Math.abs(a.to-(40-b.to))<.03)
})
test('a real end, a side street, the far kerb and a much wider road keep their own ends',()=>{
 for(const b of [run(23,0,9),run(20.2,0,9,{u:0,v:1}),run(20.2,0,9,{s:-1}),run(20.2,0,9,{edge:4.4}),run(20.2,0,9,{ta:0})])assert.equal(joinKerbs([run(0,0,20),b]),0)
})
