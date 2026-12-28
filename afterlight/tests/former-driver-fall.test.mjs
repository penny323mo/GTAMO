import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {DriverEscape} from '../src/life/driver-escape.ts'
import {FormerDrivers} from '../src/life/former-drivers.ts'
import {presentSteps} from '../src/sim/presentation.ts'

// A camera turn can cull a former driver on the exact simulation tick that
// interrupts a reply. Keep the outgoing arms even if the rig was detached.
function replay(hz,variant,outOfView){
 const scene=new Group(),rig=createPerson({variant}),game=createEncounters({physics:{sight:()=>100}})
 Object.assign(rig.root.userData,{id:10_000_000_123,variant})
 const driver=new DriverEscape({kind:'car',x:0,y:0,z:0,yaw:0},rig,{isClear:()=>true},()=>0)
 const cast=new FormerDrivers(scene,id=>game.holds(id))
 const p={x:0,y:0,z:0,yaw:Math.PI/2,speed:0}
 Object.assign(driver,{x:.94,y:0,z:0,yaw:-Math.PI/2})
 cast.add(driver)
 const dt=1/60,step=1/hz,hits=[],points=new Map(),hidden=[]
 let k=-3,backlog=0
 const draw=driver.draw.bind(driver)
 driver.draw=(time,pose)=>{
  if(!driver.onCamera)hidden.push([k,pose.action,pose.phase])
  return draw(time,pose)
 }
 try{
  while(k<150){
   backlog=presentSteps(backlog+step,dt,()=>{
    k++
    game.step(dt,p,cast.people,{yaw:p.yaw,punch:k===0||k<120&&k%30===19})
    if(game.impactFrame)hits.push([k,game.hud.targetHp])
    return game.impactFrame
   },undefined,step)
   const on=k<130||k>=130+outOfView
   cast.draw(driver,on,16,(k+10)*dt,game.npcPose(driver.id))
   assert.equal(driver.onCamera,on)
   assert.equal(rig.root.parent,on?scene:null)
   if(on&&k>=130)points.set(k,['hand.L','hand.R','head','foot.L','foot.R'].map(key=>rig.joints[key].getWorldPosition(new Vector3())))
  }
  assert.deepEqual(hits,[[10,46],[40,32],[70,18],[100,4],[130,0]])
  return {hidden,points}
 }finally{cast.dispose()}
}

for(const hz of [30,60,120])test('a culled former driver rejoins the same fall at '+hz+' Hz',()=>{
 for(const variant of [1,5]){
  const full=replay(hz,variant,0)
  for(const away of [1,2,5]){
   const {points,hidden}=replay(hz,variant,away)
   assert.ok(points.size>=7)
   let drift=0
   for(const [k,pose] of points)for(const [i,v] of pose.entries())drift=Math.max(drift,v.distanceTo(full.points.get(k)[i]))
   assert.ok(drift<1e-6,'camera changed the displayed fall by '+drift+' m')
   assert.deepEqual(hidden,[[130,'down',0]],'sample impact once without drawing subsequent hidden ticks')
  }
 }
})
