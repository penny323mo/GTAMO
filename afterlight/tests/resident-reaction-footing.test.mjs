import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {residentTread} from './resident-tread.mjs'
import {Resident} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createEncounters} from '../src/life/encounters.ts'

function stance(hz,at,sideHit=false){
 const id=sideHit?20:1181122989
 const route=sideHit?{x:0,z:-2,ux:0,uz:1,length:4}:{x:-5,z:0,ux:1,uz:0,length:10}
 const p=new Resident({kind:'walk',...route,id,min:-1.4,max:1.4})
 const life=new StreetLife(new Group(),[]),cam=new PerspectiveCamera(63,1,.05,100)
 const game=createEncounters({physics:{sight:()=>100}})
 life.traffic={people:[p],cars:[]};life.encounters=game
 cam.position.set(2,2,7);cam.lookAt(0,.95,0);cam.updateMatrixWorld(true)
 const far={x:150,y:0,z:-130,speed:0,yaw:0},stats={hz,locks:0,slip:0,air:0,travel:0,floating:0}
 let player,positions,tread
 try{
  for(let i=0;i<=at+16;i++){
   if(game.holds(id)){p.speed=0;p.action='idle'}
   else p.advance(1/60,i/60,far,[],[],[])
   if(i===at){
    positions=[p.x,p.z]
    player={x:p.x-8*Math.sin(p.yaw),y:p.y,z:p.z-.6,yaw:p.yaw,speed:0}
    if(sideHit)player={x:p.x-1.02,y:p.y,z:p.z+.12,yaw:Math.atan2(1.02,-.12),speed:0}
    game.onHit({id,item:'can',kind:'can',x:p.x,y:p.y+1.12,z:p.z,speed:7.5,impulse:6})
   }
   if(player)game.step(1/60,player,[p])
   if((i+1)%(60/hz))continue
   life.draw(cam,(i+1)/60,.5)
   if(!player)continue
   assert.equal(game.npcPose(id)?.action,'hit')
   assert.deepEqual([p.x,p.z],positions)
   tread??=residentTread(life.residentModel(id))
   const soles=tread(p.y)
   if(soles.every(f=>f.air))stats.floating++
   for(const f of soles){
    if(f.locked)stats.locks++
    if(f.air)stats.air++
    stats.slip=Math.max(stats.slip,f.slip)
    stats.travel=Math.max(stats.travel,f.travel)
   }
  }
 }finally{life.dispose()}
 return stats
}
for(const at of [30,44])for(const hz of [30,60])test('a resident struck from behind turns without skating at '+hz+' Hz after '+at+' ticks',t=>{
 const r=stance(hz,at)
 t.diagnostic(JSON.stringify(r))
 assert.ok(r.locks>0&&r.air>0&&r.slip*hz<.90)
 assert.equal(r.floating,0)
})

test('a side impact gathers the raised shoe without snapping between poses',t=>{
 const r=stance(60,32,true)
 t.diagnostic(JSON.stringify(r))
 assert.ok(r.locks>0&&r.air>0&&r.slip*60<.90&&r.travel<.13)
 assert.equal(r.floating,0)
})

for(const pose of ['talk','guard'])test('a walking resident can stop to '+pose+' without staggering',t=>{
 const id=20,dt=1/60
 const p=new Resident({kind:'walk',x:0,z:-2,ux:0,uz:1,length:4,id,min:-1.4,max:1.4})
 const life=new StreetLife(new Group(),[]),cam=new PerspectiveCamera(63,1,.05,100)
 t.after(()=>life.dispose())
 life.traffic={people:[p],cars:[]}
 const game=createEncounters({physics:{sight:()=>100}})
 life.encounters=game
 cam.position.set(2,2,7);cam.lookAt(0,.95,0);cam.updateMatrixWorld(true)
 const far={x:150,y:0,z:-130,speed:0,yaw:0}
 for(let i=1;i<=32;i++){p.advance(dt,i*dt,far,[],[],[]);life.draw(cam,i*dt,.5)}
 const person=life.residentModel(id)
 assert.ok(person.motion.moving)
 const player={x:p.x-1.02,y:p.y,z:p.z+.12,yaw:Math.atan2(1.02,-.12),speed:0}
 if(pose==='guard')life.encounters={holds:()=>true,npcPose:()=>({action:pose,
  stage:'active',phase:.2,stagePhase:.17,windupEnd:.02,activeEnd:1,yaw:-Math.PI/2})}
 for(let i=33;i<=70;i++){
  if(pose==='guard'||game.holds(id)){p.speed=0;p.action='idle'}
  else p.advance(dt,i*dt,far,[],[],[])
  if(pose==='talk'){
   game.step(dt,player,[p],{talk:i===33})
   assert.equal(game.npcPose(id)?.action,'talk')
  }
  life.draw(cam,i*dt,.5)
  assert.equal(person.motion.staggerAt,-Infinity,'unexpected impact on tick '+i)
 }
 assert.ok(person.motion.standing)
})

test('shoe probes stay on the correct bones when a stationary resident changes detail',t=>{
 const rig=createPerson({variant:2,lod:'low'})
 t.after(()=>rig.dispose())
 const tread=residentTread(rig)
 for(const [i,lod] of ['low','high','high','low','low'].entries()){
  rig.setLod(lod)
  rig.pose({time:i/60,action:'idle',speed:0})
  const soles=tread(0)
  assert.deepEqual(soles.map(f=>f.air),[false,false],'both idle shoes touch the floor at '+lod)
  assert.deepEqual(soles.map(f=>!!f.locked),[i===2||i===4,i===2||i===4])
  assert.ok(soles.every(f=>f.travel<.001))
 }
})
