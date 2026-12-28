import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from 'three'
import {createEncounters} from '../src/life/encounters.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {presentSteps} from '../src/sim/presentation.ts'
import {residentTread} from './resident-tread.mjs'

// The first return step can overlap the last step of a recoil if the
// resident walked across the attack. Check the skinned tread of both shoes.
function reply(hz,variant,distance){
 const dt=1/60,id=1181122989,life=new StreetLife(new Group(),[])
 const n={id,variant,x:27.1055,y:.105,z:-9.69,yaw:-Math.PI/2,visible:true,
  activity:'walk',speed:0,action:'idle'}
 const yaw=Math.atan2(.3555,.87),p={x:n.x-Math.sin(yaw)*.94,y:n.y,z:n.z-Math.cos(yaw)*.94,yaw:Math.PI/2,speed:0}
 const game=createEncounters({physics:{sight:()=>100}}),cam=new PerspectiveCamera(63,1,.05,100)
 life.traffic={people:[n],cars:[]};life.encounters=game
 cam.position.set(p.x+2,2,p.z+7);cam.lookAt(n.x,.95,n.z);cam.updateMatrixWorld(true)
 let k=-33,backlog=0,tread,previous,air=[],jump=0,slip=0,lift=0
 const hits=[]
 try{
  while(k<55){
   backlog=presentSteps(backlog+1/hz,dt,()=>{
    k++
    if(!game.holds(id)){n.x=27.1055+(10-k)*.026;n.speed=1.56;n.action='walk'}
    else{n.speed=0;n.action='idle'}
    if(k<0)return false
    if(k>10){
     const retreat=.94+(distance-.94)*Math.min(1,(k-10)/16)
     p.x=n.x-Math.sin(yaw)*retreat;p.z=n.z-Math.cos(yaw)*retreat
    }
    game.step(dt,p,[n],{yaw:Math.atan2(n.x-p.x,n.z-p.z),punch:k===0})
    if(game.impactFrame)hits.push([k,game.hud.targetHp,game.hud.hp])
    return game.impactFrame
   },undefined,1/hz)
   life.draw(cam,(k+122)*dt,.5)
   if(k<25)continue
   const rig=life.residentModel(id)
   tread??=residentTread(rig)
   const feet=tread(n.y)
   if(feet.every(f=>f.air))air.push(k)
   if(feet.some(f=>f.air))lift++
   if(k===previous)assert.ok(feet.every(f=>f.travel<1e-7))
   if(previous!==undefined&&k>previous)for(const f of feet){
    jump=Math.max(jump,f.travel/(k-previous));slip=Math.max(slip,f.slip/(k-previous))
   }
   previous=k
  }
  assert.deepEqual(hits,[[10,46,100],[49,46,88]])
  return {hz,variant,distance,air,jump,slip,lift}
 }finally{life.dispose()}
}
for(const hz of [30,60,120])test('the last stagger landing supports the first reply step at '+hz+' Hz',t=>{
 const rows=[1,5].flatMap(variant=>[.94,1.34].map(distance=>reply(hz,variant,distance)))
 t.diagnostic(JSON.stringify(rows))
 for(const r of rows){
  assert.deepEqual(r.air,[],'both shoes lifted '+JSON.stringify(r))
  assert.ok(r.lift>0&&r.jump<.157&&r.slip<.015,JSON.stringify(r))
 }
})
