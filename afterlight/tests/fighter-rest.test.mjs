import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'

await Physics.init()

function face(t,change='wait',height=baseHeight){
 const world=new Physics(),scene=new Group(),life=new StreetLife(scene,[]),p=new Walker(world,0,0)
 const {rig,root,controls}=actor(height)
 const play=new StreetPlay(world,p,life,rig,scene,()=>false,assert.fail)
 t.after(()=>{play.dispose();life.dispose();rig.dispose();world.dispose()})
 p.yaw=0;rig.setLocomotion('N')
 const other={id:990,variant:2,x:0,y:0,z:1.11,yaw:Math.PI,visible:true,activity:'walk',speed:0}
 const keys={yaw:0,pitch:.08,forward:0,right:0,take:k=>k==='KeyF'&&i===0,down:k=>k==='KeyQ'&&change==='block'&&i>=31}
 const hands=['L','R'].map(s=>rig.joints['hand.'+s]),pt=new Vector3()
 const frames=[],dt=1/60,g=play.encounters
 let i
 for(i=-28;i<=68;i++){
  if(i===31){
   if(change==='move')keys.right=1
   if(change==='look')keys.yaw=.65
   if(change==='leave')other.visible=false
   if(change==='cancel')play.cancelActions()
  }
  play.input(keys)
  p.step({yaw:keys.yaw,right:play.locked?0:keys.right,groundResponse:play.combatFootwork?'combat':'capture'},dt)
  play.advance(dt,undefined,[other])
  root.position.set(p.x,p.y,p.z);root.rotation.y=play.groundYaw??p.yaw
  rig.pose({time:(i+29)*dt,action:p.action,speed:p.speed,ground:()=>0,groundTravel:p.travel,ready:play.combatFootwork})
  play.pose(dt,root);root.updateMatrixWorld(true)
  const y=hands.map(b=>root.worldToLocal(b.getWorldPosition(pt)).y)
  const sole=i>=30&&i<38?Math.min(...controls.L.outsole().concat(controls.R.outsole()).map(v=>v.y)):0
  frames[i]={y,sole,power:g.hud.hp,opponent:g.hud.targetHp,locked:play.locked,block:g.hud.canCounter,pose:g.playerPose?.action,x:p.x}
 }
 return frames
}

test('hands stay up between a landed jab and the reply without granting a block',t=>{
 for(const height of [1.55,baseHeight,1.98]){
  const f=face(t,'wait',height),window=f.slice(31,38)
  const hands=window.flatMap(v=>v.y)
  const hit=f.findIndex(x=>x.power<100)
  t.diagnostic(JSON.stringify({height,hit,low:Math.min(...hands),high:Math.max(...hands),idle:f[-1].y}))
  assert.equal(f[10].opponent,46)
  assert.ok(window.every(v=>!v.locked&&!v.pose&&!v.block&&Math.abs(v.sole)<.003))
  assert.ok(Math.min(...hands)>1.09,'dropped both hands before the opponent hit')
  assert.ok(Math.max(...hands)<1.47,'same height as a held block')
  assert.ok(hit>37&&hit<55&&f[hit].power===88)
 }
})

test('movement, disengagement and explicit guard own the next pose',t=>{
 for(const input of ['move','look','leave','cancel','block']){
  const f=face(t,input)
  if(input==='block'){
   assert.ok(f.slice(37,60).every(v=>v.power===100&&v.pose==='guard'))
   assert.ok(f.some(v=>v.block))
  }else{
   if(input==='move')assert.ok(f[39].x<-.05)
   assert.ok(Math.max(...f[39].y)<1.05,input+' retained a raised fist')
  }
 }
})
