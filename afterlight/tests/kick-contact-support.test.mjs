import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'

// The feet exchange support in the pre-step and again during recovery.
// Looking only at the instant of contact misses a short double lift.
test('The approaching shoe takes weight before its partner rises, on both the first kick and a buffered follow-up',()=>{
 let highest=0,at='',count=0
 for(const h of [1.55,baseHeight,1.98])for(const rise of [-.105,0,.105]){
   const {rig,root,controls}=actor(h),overlay=createEncounterPose(rig)
   try{
     const g=createEncounters({physics:{sight:()=>100},kickScale:()=>root.scale.y})
     const p={x:0,y:0,z:0,yaw:0},n={x:0,y:rise,z:1.79,yaw:Math.PI,id:51,variant:1,visible:true}
     for(let i=0;i<96;i++){
       g.step(1/60,p,[n],{kick:i===0||i===35})
       rig.pose({time:i/60,speed:0,action:'idle'})
       overlay.apply(1/60,g.playerPose)
       root.updateMatrixWorld(true)
       const y=Math.abs(Math.min(...controls.L.outsole().map(p=>p.y),...controls.R.outsole().map(p=>p.y)))
       if(y>highest){highest=y;at=[h,rise,i].join('/')}
       count++
     }
     assert.equal(g.hud.targetHp,16)
   }finally{rig.dispose()}
 }
 console.log('contact handover',JSON.stringify({count,highest,at}))
 assert.ok(highest<.006,JSON.stringify({highest,at}))
})
