import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {createParked} from '../src/roma/parked.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {runs,replay} from '../tools/vehicle-lab/roma-route.mjs'

await Physics.init()
const mode=process.env.IMPACT_CLEAR_RED?'exchange':'manifold'
for(const sign of [-1,1])for(const clearance of [.006,-.025])test('full-size safety cast versus material contact '+sign+' at '+clearance+'m',t=>{
 const p=new Physics(),d=new StreetDrive({tyreHeights:(_m,_v,b)=>{b.heights.fill(0);b.sampleCount=4}},mode)
 const lot=createParked([{x:sign*(.91+.884+clearance),z:4.81,yaw:0,seed:11,kind:'van'}]),b=lot.colliders[0]
 p.replace([b],new Set([b]))
 t.after(()=>{lot.dispose();p.dispose()})
 const m=new Motor(p,'car',0,0,0)
 m.seated=true;m.speed=70/3.6
 const old={x:b.x,z:b.z}
 for(let i=0;i<8;i++){
   m.step({},1/60,{},undefined,d)
   if(i===0&&clearance>0){
     assert.ok(m.z<.32,'the 18 mm safety sweep still clips the first step')
     assert.ok(m.speed>18&&m.damage===0,'parallel clearance must not create a high-energy strike')
   }
 }
 const change=Math.hypot(old.x-b.x,old.z-b.z)
 if(clearance>0){assert.equal(m.damage,0);assert.equal(change,0);assert.ok(m.z>1)}
 else {assert.ok(m.damage>0&&change>.01)}
})
test('same Roma driver grazes 6706 without transferring work, then hits the braking bus',async t=>{
 const update=StreetLife.prototype.updateDistrict,replace=Physics.prototype.replace
 let world
 Physics.prototype.replace=function(...args){world=this;return replace.apply(this,args)}
 StreetLife.prototype.updateDistrict=function(...args){
   world.parkingClear=this.parkingClear
   world.onParkingShift=(seed,b)=>this.shiftCurb(seed,b)
   return update.apply(this,args)
 }
 try{
   const {rows,summary}=await replay(runs[0],mode)
   const k=rows.findIndex(r=>r.tick===1417),near=rows[k],before=rows[k-1]
   const bus=rows.find(r=>r.damage>0)
   t.diagnostic(JSON.stringify({summary,entry:before.speed,exit:near.speed,moved:near.x-before.x,impact:bus?.tick}))
   assert.ok(near.x-before.x<.19,'the authoritative safety sweep must remain in effect')
   assert.equal(near.damage,0);assert.equal(near.impulse,0)
   assert.ok(near.speed>23&&bus.tick>1417)
   assert.ok(bus.traffic.some(c=>c.kind==='bus'&&c.separation<.04))
   assert.ok(summary.minStaticGap>=0&&summary.minTrafficGap>=0&&summary.retreat>1&&summary.relaunch>.5)
 }finally{Physics.prototype.replace=replace;StreetLife.prototype.updateDistrict=update}
})
