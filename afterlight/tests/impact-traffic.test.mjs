import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {createParked} from '../src/roma/parked.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {contacts} from '../src/life/contacts.ts'
import {replay,runs} from '../tools/vehicle-lab/roma-route.mjs'

await Physics.init()
const dt=1/60
function rig(t){
 const p=new Physics(),life=new StreetLife(new Group(),[])
 const d=new StreetDrive({tyreHeights:(_m,_v,b)=>{b.heights.fill(0);b.sampleCount=4}},'exchange')
 const m=new Motor(p,'car',0,0,0)
 m.seated=true;m.speed=50/3.6
 const sim=life.traffic={cars:[],people:[]}
 t.after(()=>{life.traffic=undefined;life.dispose();p.dispose()})
 const step=cmd=>{
   const {x,z}=m
   m.step(cmd??{},dt,{},undefined,d)
   return contacts(sim,[],{x:35,y:0,z:0,yaw:0},m,{x,z})
 }
 return {p,life,d,m,sim,step}
}
for(const kind of ['car','bus'])test('rear-ending a moving '+kind+' transfers impulse into its lane rather than freezing both',t=>{
 const {m,sim,step}=rig(t)
 const other={kind,x:0,y:0,z:kind==='car'?4.65:7.04,yaw:0,speed:3,stoppedFor:null}
 sim.cars.push(other)
 const hit=step()
 assert.ok(hit?.damage>0)
 assert.ok(other.speed>3&&m.speed>0&&m.speed<other.speed)
 const kg=kind==='bus'?11000:1350
 const pre=1350*13.870833847736625+kg*3
 assert.ok(Math.abs(pre-1350*m.speed-kg*other.speed)<.02)
 assert.ok(1350*m.speed**2+kg*other.speed**2<1350*(50/3.6)**2+kg*9)
})
test('a braked red-light bus stays behind the stop line and unloads the saloon through its tyres',t=>{
 const {m,sim,step}=rig(t)
 const bus={kind:'bus',x:0,y:0,z:7.04,yaw:0,speed:0,stoppedFor:'signal'}
 sim.cars.push(bus)
 assert.ok(step()?.damage>0)
 const hit=m.z
 for(let i=0;i<9;i++)step()
 assert.ok(m.z<hit-.025)
 assert.equal(bus.speed,0);assert.equal(bus.z,7.04)
 for(let i=0;i<100;i++)step({forward:-1})
 assert.ok(m.z<hit-1)
})
test('projected parked body stops before people, prior drivers, vehicles and a kerb',t=>{
 const {life,sim}=rig(t)
 const box={x:44,z:-5,yaw:0,width:1.78,depth:4.81,base:0,height:1.91}
 assert.equal(life.parkingClear(11,box),true)
 assert.equal(life.parkingClear(11,{...box,z:-7}),false)
 sim.people.push({x:44,z:-2.44,y:0})
 assert.equal(life.parkingClear(11,box),false)
 sim.people[0].y=4
 assert.equal(life.parkingClear(11,box),true)
 sim.cars.push({x:44,z:-.4,y:0,yaw:0,kind:'car'})
 assert.equal(life.parkingClear(11,box),false)
 sim.cars.length=0
 life.formerDrivers.push({x:44,z:-5,y:0})
 assert.equal(life.parkingClear(11,box),false)
 life.formerDrivers.length=0
 life.shiftCurb(11,box)
 assert.equal(life.parkingClear(11,box),true)
 assert.equal(life.parkingClear(12,box),false)
 life.parkCurb(11)
 assert.equal(life.parkingClear(12,box),true)
})
test('a moving van cannot clip the pedestrian that blocks its actual swept path',t=>{
 const {m,life,p,sim,step}=rig(t)
 const lot=createParked([{x:0,z:5.1,yaw:0,seed:11,kind:'van'}])
 t.after(()=>lot.dispose())
 p.replace(lot.colliders,new Set(lot.colliders))
 p.parkingClear=life.parkingClear
 p.onParkingShift=(seed,box)=>life.shiftCurb(seed,box)
 sim.people.push({x:0,y:0,z:8.2,yaw:0,speed:0})
 for(let i=0;i<120;i++)step()
 const box=lot.colliders[0]
 assert.ok(box.z>5.1&&box.z+box.depth/2<=8.2-.315)
 assert.ok(m.z+m.length/2<box.z-box.depth/2)
})
test('Roma corner strike retains a safe chain when the next vehicle is a stationary bus',async t=>{
 const update=StreetLife.prototype.updateDistrict,replace=Physics.prototype.replace
 let world
 Physics.prototype.replace=function(...args){world=this;return replace.apply(this,args)}
 StreetLife.prototype.updateDistrict=function(...args){
   world.parkingClear=this.parkingClear
   world.onParkingShift=(seed,box)=>this.shiftCurb(seed,box)
   return update.apply(this,args)
 }
 try{
   for(const scenario of runs){
     const {rows,summary}=await replay(scenario,'exchange')
     const i=rows.findIndex(r=>r.damage>0),first=rows[i]
     const j=rows.findIndex((r,k)=>k>i&&r.traffic.some(c=>c.kind==='bus'&&c.separation<.04)&&r.impulse>3000)
     t.diagnostic(JSON.stringify({summary,first:first.speed,second:j>=0?rows[j].tick:null}))
     assert.equal(summary.impact,scenario.impactTick)
     assert.ok(first.speed>rows[i-1].speed*.2)
     assert.ok(summary.minStaticGap>=0&&summary.minTrafficGap>=0&&summary.retreat>1&&summary.relaunch>.5)
     if(j>=0){
       const hit=rows[j]
       assert.ok(rows[j+9].x<hit.x-.02)
       assert.ok(hit.traffic.find(c=>c.kind==='bus').speed===0)
     }
   }
 }finally{Physics.prototype.replace=replace;StreetLife.prototype.updateDistrict=update}
})

test('Roma curb carries normal reaction while preserving along-kerb motion after the first corner arrives',async t=>{
 const update=StreetLife.prototype.updateDistrict,replace=Physics.prototype.replace
 let world
 Physics.prototype.replace=function(...args){world=this;return replace.apply(this,args)}
 StreetLife.prototype.updateDistrict=function(...args){
   world.parkingClear=this.parkingClear
   world.onParkingShift=(seed,box)=>this.shiftCurb(seed,box)
   return update.apply(this,args)
 }
 try{
   const {rows,summary}=await replay(runs[1],'exchange')
   const i=rows.findIndex(r=>r.damage>0)
   const parked=rows[i].solids[0]
   const points=rows.slice(i,i+15).flatMap(r=>r.solids.filter(s=>s.height===1.91&&Math.abs(s.x-parked.x)<1.2))
   const distance=Math.max(...points.map(p=>p.x-parked.x))
   const follow=Math.hypot(rows[i+6].x-rows[i].x,rows[i+6].z-rows[i].z)
   t.diagnostic(JSON.stringify({distance,follow,summary}))
   assert.ok(distance>.15&&follow>.5,'must not treat a kerb under one corner as total longitudinal arrest')
   assert.ok(summary.minStaticGap>=0&&summary.minTrafficGap>=0&&summary.retreat>1)
 }finally{Physics.prototype.replace=replace;StreetLife.prototype.updateDistrict=update}
})
