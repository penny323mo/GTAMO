import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {BrakeRoom} from '../src/sim/brake-room.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {FootClearance} from '../src/actors/foot-clearance.ts'
import {KerbSteps} from '../src/render/kerb-step.ts'
import {walkFloor} from '../src/world/walks.ts'
import {createRomaSection} from '../src/roma/section.ts'
import {contacts} from '../src/life/contacts.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
await Physics.init()
const db=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const surface={color:null,normal:null,arm:null}
const roma=createRomaSection(db.buildings,{road:surface,slab:surface})
const input={forward:1,run:true}
function trial(hz,key){
 const scene=new Physics(),room=new FootClearance(scene),preflight=new BrakeRoom(scene)
 const steps=new KerbSteps(),ground=steps.ground
 const {rig,root}=actor(baseHeight)
 rig.setLocomotion('V')
 const lab=key==='lab'
 const duration=1.4,hold=Math.round(hz*duration)
 const flat=new Walker({move:(_,d)=>d},0,0)
 for(let i=0;i<hold;i++)flat.step({...input,groundResponse:'capture'},1/hz)
 const yaw=key==='slope'||key==='step'?Math.PI:Math.PI/2
 const x=key==='slope'?62:key==='step'?45.4:key==='B1'?35.3:42
 const z=key==='slope'?-3.72:key==='step'?-8.06:key==='B1'?-2.87:0
 const w=new Walker(scene,x-Math.sin(yaw)*flat.z,z-Math.cos(yaw)*flat.z)
 w.yaw=yaw;w.y=w.ground=lab?0:walkFloor(w.x,w.z)
 if(key==='B1')scene.replace(roma.colliders)
 if(key==='wall')scene.replace([{x,z:-.88,width:8,depth:.2,height:3,yaw:0}])
 if(key==='ahead'||key==='close')scene.replace([{x:x+(key==='ahead'?1.45:.86),z,width:.2,depth:4,height:3,yaw:0}])
 if(key==='rendered')steps.add(x+.54,z,0,1,4)
 const vehicles=['fleet','traffic','curb','late','fleetAhead']
 const car=vehicles.includes(key)?new Motor(scene,'car',x+(key==='fleetAhead'?3.54:0),key==='late'?-6:key==='fleetAhead'?0:-1.68,Math.PI/2):undefined
 const fleet=key==='fleet'||key==='fleetAhead'?[{motor:car}]:[],cars=key==='traffic'||key==='late'?[car]:[],curb=key==='curb'?car:undefined
 const parked=curb?[curb]:fleet.map(f=>f.motor)
 const sim={cars,people:[]}
 let tick=0
 const bodyRoom=(x,y,z)=>preflight.clear(x,y,z,w.yaw,rig.motion,ground,fleet,cars,curb)
 function step(press,age=0){
   const a=key==='turn'&&tick>hold-Math.round(.1*hz)?yaw+.2:yaw
   const before={x:w.x,z:w.z}
   if(key==='late'&&age===4)car.z=-1.68
   w.step({yaw:a,groundResponse:'capture',bodyTravel:!lab,bodyGround:lab?undefined:walkFloor,bodyRoom,...(press?input:{})},1/hz)
   if(!lab)w.followGround(walkFloor(w.x,w.z)??0)
   contacts(sim,parked,w,undefined,before)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   const clearance=room.at(w,fleet,cars,curb)
   rig.pose({time:++tick/hz,speed:w.speed,action:w.action,ground:lab?undefined:ground,clearance,groundTravel:w.travel})
   root.updateMatrixWorld(true)
   return !!rig.capture.directBrake
 }
 try{
   step(false)
   for(let i=0;i<hold;i++)step(true)
   const start={x:w.x,z:w.z}
   assert.ok(w.speed>5.39,key)
   for(let i=1;i<=Math.round(112/120*hz);i++){
     const pose=step(false,i)
     const active=key==='clear'||key==='late'&&i<4
     assert.equal(w.travel.bodyBraking,active,key+' sweep '+i)
     assert.equal(pose,active,key+' pose '+i)
   }
   const d=Math.hypot(w.x-start.x,w.z-start.z)
   if(key==='clear')assert.ok(Math.abs(d-.785)<1e-6)
   else if(key==='late')assert.ok(d<.24)
   else assert.ok(d>.37&&d<.39,key+' '+d)
 }finally{rig.dispose();scene.dispose()}
}

test('V checks the same shoe space before spending the captured brake distance',()=>{
 try{
   for(const hz of [30,60,120])for(const key of [
     'clear','slope','step','rendered','wall','ahead','close','fleet','traffic','curb','fleetAhead','late','B1','turn','lab'
   ])trial(hz,key)
 }finally{roma.dispose()}
})
