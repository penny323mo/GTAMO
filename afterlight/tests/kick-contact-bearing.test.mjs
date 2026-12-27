import test from 'node:test'
import assert from 'node:assert/strict'
import {actor} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'

test('A last-tick sideways move inside the original aim cone cannot be hit before the actual shoe faces the resident',()=>{
 for(const late of [false,true]){
  const {rig,root,controls}=actor(1.55),overlay=createEncounterPose(rig)
  const game=createEncounters({physics:{sight:()=>100},kickScale:()=>root.scale.y})
  const p={x:0,y:0,z:0,yaw:0},n={id:1,x:0,y:0,z:1.75,yaw:Math.PI,visible:true,variant:1}
  const hit=[]
  try{
   for(let i=0;i<38;i++){
    const angle=i<17?0:late?(i%2===0?-.87:.87):.87
    n.x=1.75*Math.sin(angle);n.z=1.75*Math.cos(angle)
    game.step(1/60,p,[n],{kick:i===0})
    root.rotation.y=game.turns.hero??p.yaw
    rig.pose({time:i/60,speed:0,action:'idle'})
    overlay.apply(1/60,game.playerPose)
    root.updateMatrixWorld(true)
    if(!hit.length&&game.hud.targetHp===38){
      const closest=Math.min(...controls.R.outsole().map(q=>Math.hypot(q.x-n.x,q.z-n.z)))
      hit.push({i,closest,yaw:root.rotation.y})
    }
   }
   if(late)assert.deepEqual(hit,[])
   else assert.ok(hit.length===1&&hit[0].i>=21&&hit[0].i<23&&hit[0].closest<.14,JSON.stringify(hit))
  }finally{rig.dispose()}
 }
})
