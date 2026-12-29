import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Vector3,Matrix4} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {runs,replay} from '../tools/vehicle-lab/roma-route.mjs'

await Physics.init()
const mode=process.env.EXCHANGE_RED?'articulated':'exchange'
const dt=1/60
// Flat rig. Only the road sampling stub is synthetic. Uses real parked
// meshes, colliders, Rapier casts, motor, chassis and spring integration.
function rig(t,kph,sign=1,wall=false,stop=false){
 const z=sign*5.1,van={kind:'van',seed:11,x:0,z,yaw:0,reversed:sign===1}
 const lot=createParked(wall?[]:[van]),p=new Physics()
 const fixed=wall?[{x:0,z,width:6,depth:4.81,yaw:0}]:[]
 if(stop)fixed.push({x:0,z:sign*8.2,width:8,depth:1,yaw:0})
 const solids=[...lot.colliders,...fixed],slots=new Set(lot.colliders)
 p.replace(solids,slots)
 lot.update(new Vector3(1,1,4),.5,0)
 const driver=new StreetDrive({tyreHeights:(_m,_v,b)=>{b.heights.fill(0);b.sampleCount=4}},mode)
 const m=new Motor(p,'car',0,0,0)
 m.seated=true;m.speed=sign*kph/3.6
 const rows=[],box=solids[0]
 t.after(()=>{p.dispose();lot.dispose()})
 const step=(cmd={})=>{
   m.step(cmd,dt,{},undefined,driver)
   const gap=sign*(box.z-m.z)-m.length/2-box.depth/2
   const r={speed:m.speed,damage:m.damage,impulse:m.ride.normalImpulse,z:m.z,box:box.z,gap,yaw:m.yaw,vanYaw:box.yaw}
   rows.push(r);return r
 }
 return {p,lot,driver,m,box,step,rows,solids,slots}
}
for(const kph of [10,30,50,70])for(const sign of [1,-1])test('two-body centre strike '+kph+' km/h '+(sign>0?'front':'rear'),t=>{
 const f=rig(t,kph,sign)
 for(let i=0;i<200;i++)f.step()
 const hit=f.rows.findIndex(r=>r.impulse>0)
 assert.ok(hit>0)
 const incoming=sign*f.rows[hit-1].speed,out=sign*f.rows[hit].speed
 const moved=sign*(f.box.z-f.rows[0].box)
 const gap=Math.min(...f.rows.map(r=>r.gap))
 t.diagnostic(JSON.stringify({kph,sign,hit,incoming,out,moved,gap,stop:f.rows.at(-1).speed}))
 assert.ok(out>.15*incoming&&out<.7*incoming,'must transfer momentum instead of stopping like a fixed wall')
 assert.ok(moved>.025&&gap>=0,'moving target and intact full-size hulls')
 assert.ok(f.rows.every(r=>Math.abs(r.yaw)<.001&&Math.abs(r.vanYaw)<.001),'centred impacts cannot invent spin')
 const rest=f.m.z
 for(let i=0;i<70;i++)f.step({forward:-sign})
 assert.ok(sign*(rest-f.m.z)>.7,'driver can pull away')
})
test('neighbour behind van blocks its translation and both cars remain outside the wall',t=>{
 const f=rig(t,70,1,false,true)
 for(let i=0;i<100;i++)f.step()
 assert.ok(f.box.z>5.1&&f.box.z+f.box.depth/2<7.7)
 assert.ok(f.rows.every(r=>r.gap>=0))
 for(let i=0;i<90;i++)f.step({forward:-1})
 assert.ok(f.m.speed<-1)
})
test('fixed wall is never treated as a parked van',t=>{
 const f=rig(t,70,1,true)
 for(let i=0;i<100;i++)f.step()
 assert.equal(f.box.z,5.1)
 assert.ok(f.rows.every(r=>r.gap>=0))
 assert.ok(f.rows.some(r=>r.impulse>20000))
})
test('displaced placement, instance, handle and reacquired body share the same transform after stream replacement',t=>{
 const {lot,p,step,box,slots,solids}=rig(t,50)
 for(let i=0;i<170;i++)step()
 assert.ok(box.z>5.6)
 p.replace([]);p.replace(solids,slots)
 assert.equal(p.isClear(box.x,0,box.z),false)
 assert.ok(p.isClear(box.x,0,2.5))
 lot.update(new Vector3(0,1,box.z+2),0,0)
 const target=lot.nearest({x:1.55,z:box.z-.46,y:0},p)
 assert.equal(target?.seed,11)
 assert.ok(Math.abs(target.z-box.z)<1e-6&&target.damage>0)
 const matrix=new Matrix4()
 let found=0
 lot.traverse(node=>{
   if(!node.isInstancedMesh||!node.visible||!node.count||!node.name.includes('coat'))return
   node.getMatrixAt(0,matrix);found++
   assert.ok(Math.abs(matrix.elements[14]-box.z)<1e-4)
 })
 assert.ok(found>0)
 const live=lot.take(11)
 assert.equal(live.target.z,box.z)
 assert.ok(Math.abs(live.target.yaw-Math.PI)<1e-5)
 p.refreshParking()
 assert.equal(p.isClear(target.x,0,target.z),true)
})
for(const scenario of runs)test('Roma '+scenario.name+' releases a real parked van with a second full-size swept body',async t=>{
 const {rows,summary}=await replay(scenario,mode)
 const k=rows.findIndex(r=>r.damage>0),hit=rows[k],prior=rows[k-1],trail=rows.slice(k,k+31)
 const travel=r=>Math.hypot(hit.x-r.x,hit.z-r.z),target=hit.solids[0] // The corner run passes another van first.
 assert.ok(Math.abs(target.x-(scenario.corner?104.945411:91.125987))<1e-4)
 const shifts=trail.flatMap(r=>r.solids.filter(s=>s.height===1.91&&Math.abs(s.x-target.x)<1.6)
  .map(s=>Math.hypot(s.x-target.x,s.z-target.z)))
 t.diagnostic(JSON.stringify({summary,s0:prior.speed,s1:hit.speed,travel100ms:travel(trail[6]),moved:Math.max(...shifts)}))
 assert.equal(summary.impact,scenario.impactTick)
 assert.ok(hit.speed>prior.speed*.2,'the real offset contact must not kill all forward velocity')
 assert.ok(travel(trail[6])>.2&&Math.max(...shifts)>.05)
 assert.ok(summary.minStaticGap>=0&&summary.minTrafficGap>=0)
 assert.ok(summary.retreat>1&&summary.relaunch>.5)
})
