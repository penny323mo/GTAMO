import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'

await Physics.init()
const dt=1/60,cut=147
for(const guard of [false,true])for(const bearing of [-1.1,1.1]){
 test((guard?'hostile guard':'stop into jab')+' plants the final skinned shoe through a '+bearing+' rad turn',t=>{
  const world=new Physics(),scene=new Group(),life=new StreetLife(scene,[]),p=new Walker(world,0,0)
  const {rig,root,controls}=actor(baseHeight),play=new StreetPlay(world,p,life,rig,scene,()=>false,assert.fail)
  t.after(()=>{play.dispose();life.dispose();rig.dispose();world.dispose()})
  rig.setLocomotion('N')
  const npc={id:990,variant:2,x:0,y:0,z:0,yaw:Math.PI,visible:true,activity:'walk',speed:0}
  const people=[],pressed=new Set(),g=play.encounters
  let tick=0,prior,peak=0
  const keys={yaw:0,pitch:.08,forward:0,right:0,down:k=>guard&&k==='KeyQ'&&tick>=cut,take:k=>pressed.delete(k)}
  p.yaw=keys.yaw
  function place(a){
   npc.x=p.x+Math.sin(a)*1.1;npc.z=p.z+Math.cos(a)*1.1;npc.y=p.y
  }
  for(;tick<=cut+10;tick++){
   // Start 350 ms into a real B2 stop. For guard, earn hostility with an actual jab.
   keys.forward=+(!guard&&tick>=30&&tick<126)
   if(tick===cut-(guard?42:1)){place(guard?0:bearing);people.push(npc)}
   if(tick===cut-(guard?41:0))pressed.add('KeyF')
   if(tick===cut&&guard){assert.equal(g.hud.hostiles,1);place(bearing)}
   play.input(keys)
   p.step({yaw:keys.yaw,forward:play.locked?0:keys.forward,groundResponse:play.locked||play.combatFootwork?'combat':'capture'},dt)
   play.advance(dt,undefined,people)
   root.position.set(p.x,p.y,p.z);root.rotation.y=play.groundYaw??p.yaw
   rig.pose({time:tick*dt,action:p.action,speed:p.speed,ground:()=>0,groundTravel:p.travel,
     ready:play.combatFootwork,reacting:g.directedYaw!==undefined})
   play.pose(dt,root)
   if(tick<cut-1)continue
   root.updateMatrixWorld(true)
   const feet=['L','R'].map(s=>({planted:rig.motion[s].planted,sole:controls[s].outsole()}))
   if(tick===cut-1&&!guard)assert.equal(rig.capture.clip,'CMUStopWalk')
   if(tick>=cut){
    assert.equal(g.playerPose.action,guard?'guard':'strike')
    assert.equal(keys.yaw,0);assert.equal(p.yaw,0)
    assert.deepEqual(root.position.toArray(),[p.x,p.y,p.z])
    assert.equal(g.hud.targetId,npc.id)
    assert.equal(g.hud.targetHp,guard||tick===cut+10?46:60)
    assert.equal(g.impactFrame,!guard&&tick===cut+10)
    if(tick>=cut+6)assert.ok(Math.abs(wrap(root.rotation.y-bearing))<1e-5)
    // Measure the pivot before the jab steps through. Compare identical low
    // vertices on a continuously loaded shoe, after the complete overlay.
    if(tick<=cut+6){
     const drift=feet.flatMap((foot,i)=>!foot.planted||!prior[i].planted?[]:foot.sole.flatMap((v,j)=>{
      const u=prior[i].sole[j]
      return v.y<.012&&u.y<.012?[Math.hypot(v.x-u.x,v.z-u.z)]:[]
     }))
     assert.ok(drift.length,'lost the planted shoe during the pivot')
     peak=Math.max(peak,...drift)
    }
   }
   prior=feet
  }
  assert.ok(peak<.001,'loaded outsole slid '+(1000*peak).toFixed(3)+' mm in one tick')
 })
}
