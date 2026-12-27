import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {contacts} from '../src/life/contacts.ts'
import {FootClearance} from '../src/actors/foot-clearance.ts'

await Physics.init()
const flat=()=>0

test('A player stopped by a traffic car, transferred long van or curb bus clears the side panel and gathers both legs',()=>{
 const rows=[]
 for(const height of [1.55,baseHeight,1.98])for(const lane of ['traffic','transferred','curb']){
   const world=new Physics(),w=new Walker(world,0,0),room=new FootClearance(world)
   const {rig,root,controls}=actor(height)
   try{
     const n=lane==='curb'?.71:lane==='traffic'?0:-.94
     const s=Math.sin(n),c=Math.cos(n),side=lane==='traffic'?.935:lane==='curb'?1.21:1.23
     const car=new Motor(world,lane==='curb'?'bus':'car',s*(1.8+side),c*(1.8+side),n+Math.PI/2,
       lane==='transferred'?{width:2.46,length:6.14,wheelbase:3.14}:undefined)
     const sim={cars:lane==='traffic'?[car]:[],people:[]}
     const parked=lane==='traffic'?[]:[car]
     const fleet=lane==='transferred'?[{motor:car}]:[],curb=lane==='curb'?car:undefined
     let contactsSeen=0,support=0,worst=-Infinity
     for(let tick=0;tick<90;tick++){
       const from={x:w.x,z:w.z}
       w.step({yaw:n,forward:1,run:true},1/60)
       if(contacts(sim,parked,w,undefined,from))contactsSeen++
       root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
       rig.pose({time:tick/60,speed:w.speed,action:w.action,ground:flat,clearance:room.at(w,fleet,sim.cars,curb)})
       root.updateMatrixWorld(true)
       for(const foot of ['L','R']){
         const points=controls[foot].outsole()
         let lowest=Infinity
         for(const p of points){
           worst=Math.max(worst,p.x*s+p.z*c-1.8)
           lowest=Math.min(lowest,p.y)
         }
         if(tick>=65&&rig.motion[foot].planted&&Math.abs(lowest)<.004)support++
       }
     }
     rows.push({height,lane,worst,support,contactsSeen})
   }finally{rig.dispose();world.dispose()}
 }
 console.log('vehicles',JSON.stringify(rows))
 assert.ok(rows.every(r=>r.contactsSeen>=45&&r.support===50&&r.worst<=0),JSON.stringify(rows))
})

test('Vehicles above the sole or below this deck do not affect a stride and a removed one leaves no stale plane',()=>{
 const world=new Physics(),w=new Walker(world,0,0),room=new FootClearance(world)
 try{
   const car=new Motor(world,'car',0,2.56,0)
   assert.ok(room.at(w,[{motor:car}]))
   assert.equal(room.at(w),undefined)
   car.y=4.8
   assert.equal(room.at(w,[],[car]),undefined)
   car.y=-4.8
   assert.equal(room.at(w,[],[],car),undefined)
   car.y=0
   assert.ok(room.at(w,[],[car]))
   car.z=23
   assert.equal(room.at(w,[],[car]),undefined)
 }finally{world.dispose()}
})
