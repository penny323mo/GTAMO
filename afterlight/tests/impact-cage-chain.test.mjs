import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {separation} from '../src/sim/parking-impact.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {runs,replay} from '../tools/vehicle-lab/roma-route.mjs'

const dt=1/60
await Physics.init()

// The recorded B1 approach catches the corner of a parked van. The next
// contact arrives one tick later, before the first crease is complete.
test('Roma B1 retains the first panel fold and suspension load across successive strikes',async t=>{
 const apply=VehicleSupport.prototype.apply,frames=[],point=new Vector3()
 let reference
 VehicleSupport.prototype.apply=function(m,root){
   apply.call(this,m,root)
   if(root.name!=='curb.car.6601'||frames.length>=50)return
   const mesh=root.children.find(o=>o.name.endsWith('.coat'))
   const p=mesh.geometry.attributes.position
   if(!m.damage){
     if(!reference)reference=p.array.slice()
     return
   }
   let bend=0
   for(let i=0;i<p.count;i++){
     const k=i*3
     if(reference[k+2]<1.74)continue
     mesh.getVertexPosition(i,point)
     bend=Math.max(bend,Math.abs(point.y-reference[k+1]))
   }
   frames.push({bend,stroke:m.ride.cage.stroke,forward:m.ride.u,speed:m.speed,canExit:m.stoppedForExit,
     movement:Math.hypot(m.speed,m.ride.v),pitch:root.rotation.x*180/Math.PI,roll:root.rotation.z*180/Math.PI,
     rear:root.position.y-m.y+2.2*Math.sin(root.rotation.x)})
 }
 // Use the live parking-clearance callbacks, as in impact-traffic.
 const update=StreetLife.prototype.updateDistrict,replace=Physics.prototype.replace
 let world,result
 Physics.prototype.replace=function(...args){world=this;return replace.apply(this,args)}
 StreetLife.prototype.updateDistrict=function(...args){
   world.parkingClear=this.parkingClear
   world.onParkingShift=(seed,box)=>this.shiftCurb(seed,box)
   return update.apply(this,args)
 }
 try{result=await replay(runs[1],'cage')}finally{
   VehicleSupport.prototype.apply=apply
   Physics.prototype.replace=replace
   StreetLife.prototype.updateDistrict=update
 }
 const {rows,summary}=result
 const changes=frames.slice(1,8).filter((r,i)=>r.bend-frames[i].bend>.002).length
 const pitch100=frames[6].pitch,rear100=frames[6].rear-frames[0].rear
 const early=frames.filter(r=>r.canExit&&r.movement>1).length
 t.diagnostic(JSON.stringify({summary,changes,pitch100,rear100,early,stroke100:frames[6].stroke,strokeFinal:frames.at(-1).stroke,bend:frames.slice(0,8).map(r=>r.bend)}))
 assert.equal(summary.impact,1375)
 assert.ok(frames[6].stroke>.12&&frames.at(-1).stroke<.45,'the parked van must also load the front rails')
 assert.ok(frames.slice(0,6).some(r=>r.speed>r.forward+.18),'the cabin continues ahead of the centre of mass')
 assert.ok(frames.every((r,i)=>!i||r.stroke>=frames[i-1].stroke-1e-10))
 assert.equal(early,0,'an active lateral skid cannot offer a door exit')
 assert.ok(changes>=4,'the second strike cannot finish the first fold in one tick')
 assert.ok(rear100>.105&&pitch100>1.2,'first strike must still load the front springs through the smaller follow-up')
 assert.ok(Math.max(...frames.map(r=>Math.abs(r.pitch)))<4.1)
 assert.ok(Math.min(...frames.slice(15).map(r=>r.pitch))<-.5,'unload the front springs')
 assert.ok(summary.minStaticGap>=0&&summary.minTrafficGap>=0)
 assert.ok(summary.retreat>3&&summary.relaunch>.75)
 assert.ok(rows.flatMap(r=>r.body.patches).every(p=>Math.abs(p.gap)<.001&&p.extension>=-.05&&p.extension<=.13))
})

const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:140,layer:0}]},
 altitude:new Map([[1,2],[2,2]])}
function rig(t,kph,angle){
 const p=new Physics(),support=new VehicleSupport(),drive=new StreetDrive(support,'cage')
 const fleet=createParked([
   {kind:'car',x:600,y:2,z:230,seed:6601,yaw:0},
   {kind:'van',x:600,y:2,z:235.65,seed:6701,yaw:angle*Math.PI/180}])
 const car=fleet.take(6601),box=fleet.colliders[1],root=car.root
 p.replace(fleet.colliders,new Set(fleet.colliders))
 const m=new Motor(p,'car',600,230,0,car.target)
 m.seated=true;m.y=2;m.speed=kph/3.6
 const hubs=[],v=new Vector3(),pedals=new Pedals()
 root.traverse(o=>{if(o.name.endsWith('-knuckle'))hubs.push([o,o.position.y])})
 assert.equal(hubs.length,4)
 t.after(()=>{fleet.dispose();p.dispose()})
 function step(forward=0){
   const cmd=pedals.command({right:0,forward:0,down:(...keys)=>keys.includes(forward<0?'BrakeReverse':forward>0?'ShiftLeft':'')},m.speed,dt)
   m.step(cmd,dt,deck,undefined,drive)
   support.update(m,deck,dt,root);car.sync(m);support.apply(m,root);root.updateMatrixWorld(true)
   const b=m.ride,rail=b.cage
   const patch=Math.max(...hubs.map(([o,h])=>Math.abs(v.set(0,-h,0).applyMatrix4(o.matrixWorld).y-m.y)))
   return {speed:m.speed,u:b.u,side:b.v,spin:b.r,yaw:m.yaw,x:m.x,z:m.z,damage:m.damage,
     stroke:rail.stroke,offset:rail.offset,loading:rail.loading,patch,reverse:cmd.forward===-1,
     pitch:root.rotation.x*180/Math.PI,roll:root.rotation.z*180/Math.PI,
     gap:separation({x:m.x,z:m.z,yaw:m.yaw,width:m.width,depth:m.length},box),
     shift:Math.hypot(box.x-600,box.z-235.65),exit:m.stoppedForExit}
 }
 return {step,m}
}

for(const kph of [6,30,50,70,85])for(const angle of [-18,0,18]){
 test('saloon hits a parked van at '+kph+' km/h, '+angle+' degrees, then clears it on the combined pedal',t=>{
   const {step}=rig(t,kph,angle),rows=[]
   for(let i=0;i<125;i++)rows.push(step())
   const hit=rows.findIndex(r=>r.damage>0),before=rows.at(-1)
   let hold=0
   for(let i=0;i<145;i++){
     const r=step(-1)
     if(!r.reverse)hold++
     rows.push(r)
   }
   const last=rows.at(-1)
   const retreat=(before.x-last.x)*Math.sin(before.yaw)+(before.z-last.z)*Math.cos(before.yaw)
   const max=f=>Math.max(...rows.map(f))
   const stats={kph,angle,hit,stroke:max(r=>r.stroke),pitch:max(r=>r.pitch),roll:max(r=>Math.abs(r.roll)),
     peakCarry:max(r=>r.speed-r.u),shift:max(r=>r.shift),gap:Math.min(...rows.map(r=>r.gap)),
     patch:max(r=>r.patch),hold,retreat,reverse:last.speed}
   t.diagnostic(JSON.stringify(stats))
   assert.ok(stats.gap>=-1e-5&&stats.patch<.001,'full swept body and all four patches stay clear')
   assert.ok(hold>=16&&retreat>1&&last.speed< -1)
   assert.ok(rows.every((r,i)=>!i||r.stroke>=rows[i-1].stroke-1e-10))
   assert.ok(rows.every(r=>!r.exit||Math.hypot(r.speed,r.side)<=1))
   if(kph===6){
     assert.equal(hit,-1);assert.equal(stats.stroke,0);assert.equal(stats.shift,0)
   }else{
     assert.ok(hit>0&&stats.shift>.04&&stats.stroke>.02&&stats.stroke<.45)
     assert.ok(stats.pitch>1&&stats.pitch<4.1&&stats.roll<5)
     assert.ok(rows[hit].speed>0&&rows[hit].speed<rows[hit-1].speed)
     assert.ok(rows.slice(hit,hit+10).filter((r,i)=>r.stroke>rows[hit+i-1].stroke+.001).length>=3)
   }
 })
}

test('three separate low-speed approaches and held reversals clear an occupied bay without damage',t=>{
 const {step}=rig(t,6,0)
 for(let cycle=0;cycle<3;cycle++){
   let r=step(),count=0
   while(r.gap>.023&&count++<160)r=step(r.speed<1.1?1:0)
   assert.ok(r.gap>=0&&r.gap<.023)
   for(let i=0;i<15;i++)r=step(1)
   const contact=r.z
   for(let i=0;i<51;i++)r=step(-1)
   assert.ok(contact-r.z>.25&&r.speed< -1)
   for(let i=0;i<60;i++)r=step()
   assert.equal(r.speed,0)
   assert.equal(r.damage,0);assert.equal(r.stroke,0);assert.equal(r.shift,0)
 }
})
