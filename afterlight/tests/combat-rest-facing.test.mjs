import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'

await Physics.init()
for(const key of ['KeyQ','KeyF','KeyG'])for(const view of [.76,-2.64]){
 test(key+' after walking toward the camera keeps the visible body on its path at '+view,t=>{
  const world=new Physics(),scene=new Group(),life=new StreetLife(scene,[]),p=new Walker(world,0,0)
  const {rig,root}=actor(baseHeight),play=new StreetPlay(world,p,life,rig,scene,()=>false,assert.fail)
  t.after(()=>{play.dispose();life.dispose();rig.dispose();world.dispose()})
  rig.setLocomotion('N')
  const dt=1/60
  let tick=0
  const keys={yaw:view,pitch:.08,forward:0,right:0,
   down:k=>k==='KeyQ'&&key===k&&tick>=160&&tick<189,take:k=>tick===160&&k===key}
  p.yaw=view
  let pose,held=0,high=0
  for(;tick<230;tick++){
   keys.forward=tick>=30&&tick<139?-1:0
   play.input(keys)
   p.step({yaw:view,forward:play.locked?0:keys.forward,groundResponse:play.combatFootwork?'combat':'capture'},dt)
   play.advance(dt,undefined,[])
   root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
   rig.pose({time:tick*dt,action:p.action,speed:p.speed,ground:()=>0,groundTravel:p.travel,
     ready:play.combatFootwork,reacting:play.encounters.directedYaw!==undefined})
   play.pose(dt,root)
   if(tick===159)assert.ok(Math.abs(wrap(p.yaw-view-Math.PI))<.01)
   if(tick>=160){
    const q=play.encounters.playerPose
    if(q){held++;pose=q.action}
    high=Math.max(high,Math.abs(wrap(root.rotation.y-view-Math.PI)))
    assert.equal(keys.yaw,view)
    assert.ok(!play.encounters.hud.impact)
   }
  }
  assert.equal(pose,{KeyQ:'guard',KeyF:'strike',KeyG:'kick'}[key])
  assert.ok(held>20)
  assert.ok(high<.01,'empty street half-turn '+high*180/Math.PI)
 })
}
