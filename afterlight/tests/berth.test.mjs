import test from 'node:test'
import assert from 'node:assert/strict'
import {berth,standing} from '../src/life/berth.ts'
const at={x:0,y:0,z:0,yaw:0},open=()=>true
test('a car with a clear way ahead stays where it stopped',()=>assert.deepEqual(berth(at,open,[]),at))
test('a car boxed in by a post and another car is put where it can drive away',()=>{
 const post=(x,y,z)=>Math.hypot(x-.3,z-4)>.5,other={x:0,z:-6,yaw:0,length:4.5,width:1.8}
 const p=berth(at,post,[other]);assert.notDeepEqual(p,at);assert.ok(Math.hypot(p.x,p.z)<7)
 const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
 for(let f=-2;f<9;f+=.3)for(const g of [-.9,0,.9]){const x=p.x+c*g+s*f,z=p.z-s*g+c*f;assert.ok(Math.hypot(x-.3,z-4)>.4);assert.ok(!(Math.abs(x)<.9&&Math.abs(z+6)<2.25))}
})
test('nobody is set down inside a car, and a hopeless corner keeps the original place',()=>{
 assert.equal(standing(0,0,0,open,[{x:.4,z:1,yaw:0}]),false);assert.equal(standing(4,0,0,open,[{x:.4,z:1,yaw:0}]),true)
 assert.equal(berth(at,()=>false,[]),at)
})
test('a mapped garden beyond the old shoreline is ground, open water is not',async()=>{
 const {surface}=await import('../src/world/street.ts')
 const box=(a,b,c,d)=>({id:1,points:[[a,b],[c,b],[c,d],[a,d],[a,b]]})
 const d={roads:[],land:[box(5000,5000,5050,5050)],parks:[box(5000,5050,5050,5080)],water:[box(5010,5060,5020,5070)]}
 assert.equal(surface(d,new Map(),5030,5060,0).kind,'land');assert.equal(surface(d,new Map(),5015,5065,0).kind,'sea');assert.equal(surface(d,new Map(),5030,5090,0).kind,'sea')
})
test('a retried car waits in a lane with a long way out, never against a post',async()=>{
 const {onward}=await import('../src/life/berth.ts')
 const post=(x,y,z)=>Math.hypot(x-.3,z-11)>.5,spots=[{...at,id:1},{...at,x:5,id:2}]
 assert.equal(onward(spots,post,[]).id,2);assert.equal(onward(spots,open,[]).id,1);assert.equal(onward(spots,()=>false,[]),undefined)
})
test('lane places near a point face the traffic and keep left',async()=>{
 const {Traffic}=await import('../src/life/traffic.ts')
 const road={id:1,points:[[0,-50],[0,50]],nodes:[1,2],width:8,oneway:false,tunnel:false,kind:'residential'}
 const list=Traffic.prototype.curbside.call({district:{roads:[road]},altitude:new Map()},{x:12,y:0,z:0},30)
 assert.ok(list.length>=2)
 for(const p of list)assert.ok(p.x*Math.cos(p.yaw)>1.9,'left of its own direction')
})
