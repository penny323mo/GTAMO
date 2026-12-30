import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {FootClearance} from '../src/actors/foot-clearance.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {Physics} from '../src/sim/physics.ts'
import {presentSteps} from '../src/sim/presentation.ts'
import {Walker} from '../src/sim/walk.ts'

await Physics.init()
const dt=1/60,ground=()=>0
function glove(root,side){
 const skin=root.getObjectByName('BodySkin'),indices=skin.geometry.attributes.skinIndex,ids=[]
 for(let i=0;i<indices.count;i++)if(skin.skeleton.bones[indices.getX(i)].name===side+'HandMiddle1')ids.push(i)
 assert.ok(ids.length>5)
 const v=new Vector3()
 return ()=>{
  const sum=new Vector3()
  for(const i of ids)sum.add(skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld))
  return sum.divideScalar(ids.length).sub(root.position)
 }
}

// The input tick still sees jump at 85. The first legal jab is 86.
// Offset the 30 Hz draw so that it can skip the first grounded pose.
for(const hz of [30,60,120])for(const [cut,rear] of [[74,false],[86,false],[90,false],[90,true]]){
 test('street jab from '+(cut===74?'sprint':'landing +'+(cut-86))+(rear?' turning back':'')+' at '+hz+' Hz',t=>{
  const world=new Physics(),room=new FootClearance(world),scene=new Group(),p=new Walker(world,0,0)
  const life=new StreetLife(scene,[],[],{floorTake:true,strikeSource:'cmu',response:'brace'})
  const {rig,root}=actor(baseHeight),play=new StreetPlay(world,p,life,rig,scene,()=>false,assert.fail)
  t.after(()=>{play.dispose();life.dispose();rig.dispose();world.dispose()})
  rig.setLocomotion('N');p.yaw=0
  const g=play.encounters,pressed=new Set(),people=[],jump=cut!==74
  const keys={yaw:0,pitch:.08,forward:1,right:0,take:k=>pressed.delete(k),down:k=>k==='ShiftLeft'}
  const hands=['Left','Right'].map(side=>glove(root,side))
  let tick=-62,drawn=tick,remaining=0,prior,hit,guard=0,lead=0,elbow=0
  function step(){
   tick++
   if(tick===cut-1)people.push({id:990,variant:2,x:p.x,y:0,z:p.z+(rear?-.89:1.5),yaw:Math.PI,visible:true,activity:'walk',speed:0})
   if(tick===cut||jump&&tick===85)pressed.add('KeyF')
   keys.attackYaw=rear&&tick===cut?Math.PI:undefined
   play.input(keys)
   p.step({yaw:keys.yaw,forward:play.locked?0:1,run:true,jump:jump&&(tick===0||tick===43),
     groundResponse:play.locked||play.combatFootwork?'combat':'capture'},dt)
   play.advance(dt,undefined,people)
   if(jump&&tick===85)assert.equal(g.playerPose,undefined)
   if(tick>=cut){
    assert.equal(g.playerPose?.action,'strike')
    if(rear){
     assert.ok(g.directedYaw>0)
     if(tick===cut+10)assert.ok(Math.abs(g.directedYaw-Math.PI)<1e-6)
    }else assert.equal(g.directedYaw,0)
    assert.equal(g.hud.targetHp,tick<cut+10?60:46)
    if(g.impactFrame)hit=tick
   }
   return !!g.impactFrame
  }
  function pose(){
   root.position.set(p.x,p.y,p.z);root.rotation.y=play.groundYaw??p.yaw
   rig.pose({time:2+tick*dt,action:p.action,phase:p.action==='jump'?p.phase:undefined,
    speed:p.speed,ground:p.supportPlane??ground,clearance:room.at(p,[]),groundTravel:p.travel,
    ready:play.combatFootwork,reacting:g.directedYaw!==undefined})
  }
  while(tick<cut+10){
   remaining=presentSteps(remaining+1/hz,dt,step,pose,1/hz)
   pose();play.pose((tick-drawn)*dt,root)
   if(tick>=cut-3){
    root.updateMatrixWorld(true)
    const points=[...hands.map(hand=>hand()),...['L','R'].map(s=>rig.joints['elbow.'+s].getWorldPosition(new Vector3()).sub(root.position))]
    if(tick>=cut){
     const d=points.map((v,i)=>v.distanceTo(prior[i]))
     if(tick===drawn)assert.ok(Math.max(...d)<1e-5,'repaint advanced a fixed tick')
     else{
      guard=Math.max(guard,d[0]/(tick-drawn))
      lead=Math.max(lead,d[1]/(tick-drawn))
      elbow=Math.max(elbow,d[2]/(tick-drawn),d[3]/(tick-drawn))
     }
    }
    prior=points
   }
   drawn=tick
  }
  assert.equal(hit,cut+10)
  t.diagnostic(JSON.stringify({hz,cut,rear,guard,lead,elbow,hit}))
  // Include the root's half-turn in the rear attack displacement.
  if(rear)assert.ok(guard<.30&&lead<.41&&elbow<.36,JSON.stringify({guard,lead,elbow}))
  // A runner's bent arm starts a little farther from the guard than the
  // ball carrier's did. That first tick grows from .200 to .238 m at 120 Hz.
  else assert.ok(guard<(jump?.22:.25)&&lead<.24&&elbow<.21,JSON.stringify({guard,lead,elbow}))
 })
}
