import {test} from 'node:test'
import assert from 'node:assert/strict'
import {StreetPlan} from '../src/city/street-placement.ts'

function district(points){
 return {x:0,z:0,district:{buildings:[],roads:[],water:[],stops:[],crossings:[],land:[{id:1,points}]}}
}

test('placing a row of lamps does not rescan the full coastline for every candidate',()=>{
 const ring=[]
 for(let i=0;i<512;i++)ring.push([0,i])
 for(let i=511;i>=0;i--)ring.push([100,i])
 let reads=0
 const points=new Proxy(ring,{get(array,key){
   if(typeof key==='string'&&Number.isInteger(Number(key)))reads++
   return Reflect.get(array,key)
 }})
 const view=district(points),plan=new StreetPlan(view)
 const lamps=Array.from({length:128},(_,i)=>({x:50,z:i*4,yaw:0,road:{id:i}}))
 plan.collect(view,lamps,[],[])
 assert.deepEqual(plan.poles,lamps)
 assert.equal(plan.lamps.length,128)
 assert.equal(plan.obstacles.length,128)
 // Include construction. Fewer than one full pass for every four sites.
 assert.ok(reads<=32*ring.length,'coastline point reads: '+reads)
})

test('lamp placement agrees with the original ray test on corners, shared vertices and concave coasts',async()=>{
 const {contains}=await import('../src/world/index.ts')
 const ring=[]
 for(const [a,b] of [
  [[-64,-64],[64,-64]],[[64,-64],[64,64]],[[64,64],[0,64]],
  [[0,64],[0,0]],[[0,0],[-64,64]],[[-64,64],[-64,-64]]
 ]){
  for(let j=0;j<40;j++)ring.push([a[0]+(b[0]-a[0])*j/40,a[1]+(b[1]-a[1])*j/40])
 }
 const lamps=[]
 for(let x=-68;x<=68;x+=4)for(let z=-68;z<=68;z+=4)lamps.push({x,z,yaw:0,road:{id:1}})
 const zigzag=Array.from({length:128},(_,i)=>[i-64,i%2?64:-64])
 for(const points of [ring,[...ring,ring[0]],[...ring].reverse(),zigzag,[[0,0],[0,8],[8,8],[8,0]]]){
  const view=district(points),plan=new StreetPlan(view)
  plan.collect(view,lamps,[],[])
  assert.deepEqual(plan.poles,lamps.filter(({x,z})=>contains(x,z,points)))
 }
})

test('remote rail headings are unnecessary when testing a local pole footprint',()=>{
 const view=district([[-40,-40],[-40,40],[40,40],[40,-40]]),plan=new StreetPlan(view)
 let remoteReads=0
 const guards=Array.from({length:120},(_,i)=>({
  x:70+i*10,z:0,width:7,depth:.22,height:.91,
  get yaw(){remoteReads++;return Math.PI/4}
 }))
 const barrier={x:0,z:0,width:10,depth:.22,height:.91,yaw:Math.PI/4}
 const lamps=[[0,0],[3,-3],[3,3]].map(([x,z])=>({x,z,yaw:0,road:{id:1}}))
 plan.collect(view,lamps,[],[...guards,barrier])
 assert.deepEqual(plan.poles,[lamps[2]])
 assert.equal(remoteReads,0)
})
