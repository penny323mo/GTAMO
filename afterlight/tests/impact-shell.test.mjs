import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {StreetDrive,resolveSweep} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {contacts} from '../src/life/contacts.ts'

const dt=1/60
const sky={district:{roads:[{id:-21,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
 altitude:new Map([[1,2],[2,2]])}
const owner=romaParking(romaCurb).find(o=>o.seed===6601)
const paint=root=>root.children.find(o=>o.name.endsWith('.coat'))
const pos=new Vector3()
function snapshot(mesh){
 return Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>mesh.getVertexPosition(i,new Vector3()))
}
function displacement(mesh,base){
 let near=0,far=0,other=0,cabin=0,peak=0
 for(let i=0;i<base.length;i++){
  const {x,z}=base[i],d=mesh.getVertexPosition(i,pos).distanceTo(base[i])
  peak=Math.max(peak,d)
  if(z<0)other=Math.max(other,d)
  if(Math.abs(z)<1.54)cabin=Math.max(cabin,d)
  if(z>1.65&&x>.4)near=Math.max(near,d)
  if(z>1.65&&x<-.4)far=Math.max(far,d)
 }
 return {near,far,other,cabin,peak}
}
await Physics.init()
function rig(t,mode='crush'){
 const physics=new Physics(),support=new VehicleSupport(),driver=new StreetDrive(support,mode)
 const fleet=createParked([owner]),sample=fleet.driveSample(),model=fleet.take(owner.seed)
 const root=model.root,m=new Motor(physics,'car',600,230,0,model.target),view=sky
 const before=snapshot(paint(root)),shared=paint(sample).geometry
 m.seated=true;m.y=2
 const rolls=[]
 root.traverse(o=>{if(o.name.endsWith('-knuckle'))rolls.push({o,rest:o.position.y})})
 t.after(()=>{fleet.dispose();physics.dispose()})
 const stage=(door=0)=>{
   support.update(m,view,dt,root);model.sync(m);model.doorAngle(door);support.apply(m,root);root.updateMatrixWorld(true)
   return displacement(paint(root),before)
 }
 const step=(cmd={brake:true},traffic=[],door=0)=>{
   const from={x:m.x,z:m.z}
   m.step(cmd,dt,view,undefined,driver)
   contacts({cars:traffic,people:[]},[],{},m,from)
   return stage(door)
 }
 stage()
 return {model,fleet,stage,step,driver,root,m,rolls,shared,sample,before,support}
}
test('a frontal bus impact forms a crease over several fixed steps and leaves the opposite end undamaged',t=>{
 const {step,m,root,stage,shared,sample,before}=rig(t)
 m.speed=18
 const bus={kind:'bus',x:600,y:2,z:239.35,yaw:0,speed:0}
 let first
 for(let i=0;i<40;i++){const f=step({},[bus]);if(m.damage){first=f;break}}
 assert.ok(first&&m.damage>0)
 const frames=[first,...Array.from({length:14},()=>step())]
 t.diagnostic(JSON.stringify(frames.slice(0,8)))
 const last=frames.at(-1)
 assert.ok(first.peak<last.peak*.7&&last.peak>.07)
 assert.ok(frames.filter((f,i)=>i&&f.peak>frames[i-1].peak+.002).length>=3)
 assert.ok(frames.every(f=>f.other<1e-6&&f.cabin<1e-6))
 assert.ok(Math.abs(last.near-last.far)<.004)
 assert.deepEqual(displacement(paint(sample),before),{near:0,far:0,other:0,cabin:0,peak:0})
 assert.equal(paint(sample).geometry,shared)
 const held=stage()
 assert.deepEqual(stage(),held,'rendering again must not advance plastic flow')
 assert.ok(Math.abs(stage(1).peak-last.peak)<1e-6,'opening a door retains bonnet deformation')
 assert.deepEqual(stage(),held,'closing the door restores the same full shell')
 m.damage=0;assert.equal(stage().peak,0);assert.equal(paint(root).geometry,shared)
})
test('a left and right corner concentrate crush on the struck side, including through a prepared hinge',t=>{
 const pair=[]
 for(const sign of [1,-1]){
  const {m,driver,stage,step,root}=rig(t)
  stage(1);stage()
  step()
  const b=driver.body;b.u=23.67
  const along=-.95635412168,side=-sign*.29221018796,dz=b.u*dt
  const loss=.6*dz
  resolveSweep(b,0,m.width,m.length,0,dz,{x:loss*side,z:dz+loss*along,normalLoss:dz},dt)
  m.damage=1;m.impact=.44
  const first=stage()
  for(let i=0;i<12;i++)step()
  const last=stage()
  t.diagnostic(JSON.stringify({sign,first,last}))
  assert.ok(last.other<1e-6&&last.cabin<1e-6)
  assert.ok(sign>0?last.near>last.far*1.65:last.far>last.near*1.65)
  assert.ok(first.peak<last.peak*.7&&last.peak>.075)
  assert.ok(Math.abs(stage(.5).peak-last.peak)<1e-6)
  assert.ok(Math.abs(stage().peak-last.peak)<1e-6)
  assert.ok(root.getObjectByName('curb-door'))
  pair.push(last)
 }
 assert.ok(Math.abs(pair[0].near-pair[1].far)<.003)
})
test('stock saloon nose is measured on the final skinned vertices, not only on its bone',async t=>{
 const {createVehicle}=await import('../src/actors/vehicle.ts')
 const model=createVehicle('car'),body=model.root.getObjectByName('body')
 const {driver,m,step}=rig(t)
 t.after(()=>model.dispose())
 const sample=()=>{
   model.pose(m);model.root.updateMatrixWorld(true);body.skeleton.update()
   return snapshot(body)
 }
 const base=sample()
 let frames=[]
 m.speed=18
 const bus={kind:'bus',x:600,y:2,z:239.35,yaw:0,speed:0}
 for(let i=0;i<35;i++){
  step(m.damage?{brake:true}:{},[bus])
  if(!m.damage)continue
  const v=sample()
  let depth=0,tail=0
  for(let j=0;j<v.length;j++){
   if(base[j].z>2.05)depth=Math.max(depth,base[j].z-v[j].z)
   if(base[j].z< -2)tail=Math.max(tail,base[j].distanceTo(v[j]))
  }
  frames.push({depth,tail})
 }
 t.diagnostic(JSON.stringify(frames.slice(0,8)))
 assert.ok(driver.body.sprung.pulse)
 assert.ok(frames.length>8&&frames[0].depth<.015&&frames.at(-1).depth>.10)
 assert.ok(frames.every(v=>v.tail<1e-6))
 assert.ok(frames.filter((v,i)=>i&&v.depth-frames[i-1].depth>.005).length>=3)
 m.damage=0
 assert.ok(sample().every((v,i)=>base[i].z<2.05||v.distanceTo(base[i])<1e-6))
})
