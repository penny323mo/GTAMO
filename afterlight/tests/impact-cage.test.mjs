import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {contacts} from '../src/life/contacts.ts'

const mode=process.env.CAGE_RED?'manifold':'cage',dt=1/60
const view={district:{roads:[{id:-21,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},altitude:new Map([[1,2],[2,2]])}
await Physics.init()
function rig(t,bus,kph,obstacle=233.2){
 const p=new Physics(),support=new VehicleSupport(),d=new StreetDrive(support,mode)
 const fleet=createParked([{kind:'car',x:600,y:2,z:230,seed:6601,yaw:0}]),sample=fleet.driveSample()
 const model=fleet.take(6601),root=model.root,m=new Motor(p,'car',600,230,0,model.target)
 const traffic=bus?[{x:600,z:obstacle+4.65,y:2,kind:'bus',speed:0,yaw:0,stoppedFor:'signal'}]:[]
 p.replace(bus?[]:[{x:600,z:obstacle+.5,width:25,depth:1,height:5,yaw:0}])
 t.after(()=>{fleet.dispose();p.dispose()})
 const seat=model.seat,driver=new Group(),foot=new Group()
 driver.add(foot);foot.position.set(-.2,.09,.6);seat.add(driver)
 m.seated=true;m.y=2;m.speed=kph/3.6
 const hubs=[],panels=[],v=new Vector3(),m4=new Matrix4()
 let marks
 root.traverse(o=>{
   if(o.name.endsWith('-knuckle'))hubs.push({node:o,h:o.position.y})
   if(o.name.endsWith('.marks'))marks=o
   if(o.parent===root&&o.isMesh&&!o.isInstancedMesh)panels.push(o)
 })
 const stock=sample.children.find(o=>o.name.endsWith('.coat')).geometry
 const copy=stock.attributes.position.array.slice()
 function observe(){
   model.sync(m);support.apply(m,root);root.updateMatrixWorld(true)
   let nose=-Infinity,gap=0,plate=-Infinity,plateLocal=-Infinity
   for(const mesh of panels){
     for(let i=0;i<mesh.geometry.attributes.position.count;i++){
       mesh.getVertexPosition(i,v)
       if(v.z<1.4)continue
       nose=Math.max(nose,v.applyMatrix4(mesh.matrixWorld).z)
     }
   }
   for(let i=0;i<marks.count;i++){
     marks.getMatrixAt(i,m4);v.setFromMatrixPosition(m4)
     plateLocal=Math.max(plateLocal,v.z);plate=Math.max(plate,v.applyMatrix4(marks.matrixWorld).z)
   }
   for(const {node,h} of hubs){
     v.set(0,-h,0).applyMatrix4(node.matrixWorld)
     gap=Math.max(gap,Math.abs(v.y-m.y))
   }
   const footLocal=seat.worldToLocal(foot.getWorldPosition(new Vector3()))
   assert.ok(footLocal.distanceTo(foot.position)<1e-5)
   const cage=m.ride?.cage
   return {speed:m.speed,damage:m.damage,body:root.position.z,seat:seat.getWorldPosition(v).z,anchor:m.z,
    nose,plate,plateLocal,gap,offset:cage?.offset??0,stroke:cage?.stroke??0,
    velocity:cage?.velocity??0,force:cage?.force??0,work:cage?.work??0,p:cage?.momentum??0,
    canExit:m.stoppedForExit,spin:hubs[0].node.children[0].rotation.x}
 }
 function step(cmd={}){
   const {x,z}=m
   m.step(cmd,dt,view,undefined,d)
   contacts({cars:traffic,people:[]},[],{},m,{x,z})
   support.update(m,view,dt,root)
   return observe()
 }
 return {step,observe,m,root,marks,model,obstacle,stock,copy}
}
for(const bus of [true,false])test('coasting below the yield threshold does not buckle the rails, bus='+bus,t=>{
 const f=rig(t,bus,10,235)
 for(let i=0;i<95;i++){
   const r=f.step()
   assert.equal(r.damage,0);assert.equal(r.stroke,0)
 }
})
for(const bus of [true,false])for(const kph of [10,30,50,70,85])test('real curb model, '+(bus?'red bus':'wall')+' '+kph+' km/h: crush the nose, not the seat',t=>{
 const f=rig(t,bus,kph),rows=[]
 let hit=-1
 for(let k=0;k<130;k++){
   const r=f.step()
   rows.push(r)
   if(hit<0&&r.damage>0)hit=k
   if(hit>=0&&k>=hit+40)break
 }
 assert.ok(hit>0)
 const a=rows[hit-1],trail=rows.slice(hit)
 const max=field=>Math.max(...trail.map(r=>r[field]))
 const stroke=max('stroke'),seat=Math.max(...trail.map(r=>r.seat-r.anchor))-(a.seat-a.anchor)
 const maxGap=max('gap'),d=Math.max(max('nose'),max('plate'))-f.obstacle
 t.diagnostic(JSON.stringify({bus,kph,hit,stroke,seat,d,maxGap,start:trail.slice(0,7)}))
 assert.ok(stroke>(kph>=70?.25:kph>=30?.06:.009)&&stroke<.48)
 assert.ok(d<.001&&maxGap<.001,'no mesh enters the obstacle and all rolling patches stay on the deck')
 assert.ok(trail.every(r=>r.anchor+f.m.length/2<=f.obstacle))
 assert.ok(trail.every(r=>Math.abs(r.plateLocal+r.stroke-a.plateLocal)<.0001))
 assert.ok(trail.every((r,i)=>i===0||r.stroke>=trail[i-1].stroke-1e-8))
 if(kph>=50){
   assert.ok(seat>.13&&trail.filter(r=>r.velocity>0).length>=2)
   assert.ok(trail.some(r=>r.velocity>1&&r.p>100&&r.force>100000&&!r.canExit))
   assert.ok(trail.some(r=>r.speed<-.2),'must unload into a real, swept rebound')
 }
 const held=f.observe()
 assert.deepEqual(f.observe(),held,'draw-only pass must not advance compression')
 assert.deepEqual(f.stock.attributes.position.array,f.copy,'loaned geometry is immutable')
 f.model.doorAngle(.52)
 assert.ok(Math.abs(f.observe().plateLocal-held.plateLocal)<.0001)
 f.model.doorAngle(0)
 for(let i=0;i<100;i++)f.step({forward:-1})
 assert.ok(f.m.speed<-1&&f.m.z<held.anchor-1)
 assert.ok(Math.abs(f.observe().offset)<.001)
})
for(const bus of [true,false])test('controller speed and integrated impulses follow the actual cage and front module, bus='+bus,t=>{
 const f=rig(t,bus,85),samples=[]
 for(let k=0;k<30;k++){
   const r=f.step(),b=f.m.ride,c=b.cage
   if(!c?.incoming)continue
   samples.push({...r,external:b.u,impulse:b.normalImpulse,elapsed:c.elapsed,incoming:c.incoming,
     workJ:b.contact.diagnostics.workJ,reserveJ:b.contact.diagnostics.reserveJ,
     returnedJ:b.contact.diagnostics.returnedJ,absorbedJ:b.contact.diagnostics.absorbedJ})
   if(!c.loading)break
 }
 assert.ok(samples.length>=3)
 let summed=0,previous
 for(const r of samples){
   summed+=r.impulse
   assert.ok(Math.abs(r.speed-r.external-r.velocity)<1e-8,'control telemetry follows the moving cage')
   assert.ok(Math.abs(summed+r.p-1350*r.incoming)<1e-5,'account for nose and cabin impulse once')
   assert.ok(Math.abs(r.workJ-r.reserveJ-r.returnedJ-r.absorbedJ-.5*1170*r.velocity**2)<.001,'no double spending rail energy')
   if(previous&&r.velocity>0){
     const actual=(r.body-previous.body)/(r.elapsed-previous.elapsed)
     assert.ok(actual>r.velocity-.45&&actual<previous.velocity+.45,'measured displacement brackets end velocities')
   }
   previous=r
 }
 t.diagnostic(JSON.stringify({bus,summed,samples}))
})
