import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {Resident} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {presentSteps} from '../src/sim/presentation.ts'

function run(hz){
 const id=20,dt=1/60
 const p=new Resident({kind:'walk',x:0,z:-2,ux:0,uz:1,length:4,id,min:-1.4,max:1.4})
 const life=new StreetLife(new Group(),[]),cam=new PerspectiveCamera(63,1,.05,100)
 const game=createEncounters({physics:{sight:()=>100}})
 life.traffic={people:[p],cars:[]};life.encounters=game
 cam.position.set(2,2,7);cam.lookAt(0,.95,0);cam.updateMatrixWorld(true)
 const far={x:150,y:0,z:-130,speed:0,yaw:0}
 let backlog=0,tick=0,repaints=0,drift=0,worst=0,hits=0
 const poses=new Map()
 try{
  // Both schedules see the same initial position before the first step.
  life.draw(cam,0,.5)
  for(let frame=1;frame<=hz*1.5;frame++){
   backlog=presentSteps(backlog+1/hz,dt,()=>{
    tick++
    if(game.holds(id)){p.speed=0;p.action='idle'}
    else p.advance(dt,tick*dt,far,[],[],[])
    const {x,y,z}=p,player={x,y,z:z-8,yaw:0,speed:0}
    if(tick===32)game.onHit({id,item:'can',kind:'can',x,y:y+1.12,z,speed:7.5,impulse:6})
    if(tick>=32)game.step(dt,player,[p])
    if(game.impactFrame)hits++
    return game.impactFrame
   })
   life.draw(cam,tick*dt,.5)
   const actor=life.residentModel(id)
   const points=['foot.L','foot.R','knee.L','knee.R','pelvis','head'].map(
    name=>actor.joints[name].getWorldPosition(new Vector3()))
   const prior=poses.get(tick)
   if(prior){
    repaints++
    const delta=Math.max(...points.map((p,i)=>p.distanceTo(prior[i])))
    if(delta>drift){drift=delta;worst=tick}
   }else poses.set(tick,points)
  }
  assert.equal(p.action,'walk')
  assert.equal(hits,1)
  return {poses,drift,repaints,worst}
 }finally{life.dispose()}
}
test('repainting the same simulation tick at 120 Hz preserves every resident support and the next step',t=>{
 const once=run(60),twice=run(120)
 assert.equal(once.poses.size,90)
 assert.equal(twice.repaints,89)
 let deviation=0
 for(const [tick,points] of once.poses){
  const same=twice.poses.get(tick)
  for(const [i,p] of points.entries())deviation=Math.max(deviation,p.distanceTo(same[i]))
 }
 t.diagnostic(JSON.stringify({repaints:twice.repaints,drift:twice.drift,worst:twice.worst,deviation}))
 assert.ok(twice.drift<1e-6)
 assert.ok(deviation<1e-6)
})

test('a distant walking resident keeps the last distant pose into the first close hit',t=>{
 const id=20,dt=1/60
 const p=new Resident({kind:'walk',x:0,z:-2,ux:0,uz:1,length:4,id,min:-1.4,max:1.4})
 const life=new StreetLife(new Group(),[]),cam=new PerspectiveCamera(63,1,.05,100)
 t.after(()=>life.dispose())
 const game=createEncounters({physics:{sight:()=>100}})
 life.traffic={people:[p],cars:[]};life.encounters=game
 cam.position.set(2,2,52);cam.lookAt(0,.95,0);cam.updateMatrixWorld(true)
 const far={x:150,y:0,z:-130,speed:0,yaw:0}
 let attacker,previous,maxHead=0,maxAnkle=0
 for(let k=1;k<=67;k++){
  if(game.holds(id)){p.speed=0;p.action='idle'}
  else p.advance(dt,k*dt,far,[],[],[])
  if(k===41)attacker={x:p.x-1.02,y:p.y,z:p.z+.12,yaw:Math.atan2(1.02,-.12),speed:0}
  if(attacker)game.step(dt,attacker,[p],{yaw:attacker.yaw,punch:k===41})
  life.draw(cam,k*dt,.5)
  const rig=life.residentModel(id)
  const positions=['head','foot.L','foot.R'].map(key=>rig.joints[key].getWorldPosition(new Vector3()))
  if(k===50)assert.equal(life.stats.nearPeople,0)
  if(k>=51){
   assert.equal(life.stats.nearPeople,1)
   assert.equal(game.npcPose(id)?.action,'hit')
   maxHead=Math.max(maxHead,positions[0].distanceTo(previous[0]))
   maxAnkle=Math.max(maxAnkle,positions[1].distanceTo(previous[1]),positions[2].distanceTo(previous[2]))
  }
  previous=positions
 }
 t.diagnostic(JSON.stringify({maxHead,maxAnkle}))
 assert.ok(maxAnkle<.13&&maxHead<.2)
})
