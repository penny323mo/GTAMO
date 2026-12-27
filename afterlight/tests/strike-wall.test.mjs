import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounters} from '../src/life/encounters.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {Physics} from '../src/sim/physics.ts'
import {Vector3} from 'three'

await Physics.init()
const wall={x:0,z:.52,width:2.5,depth:.04,height:3,base:0,yaw:0}
for(const move of ['punch','kick'])for(const tick of [0,5]){
  test(move+' checks the visible strike against a wall introduced at '+tick,()=>{
    const physics=new Physics()
    physics.replace([])
    try{
      for(const height of [1.55,baseHeight,1.98]){
        const {rig:a,controls}=actor(height),overlay=createEncounterPose(a)
        const g=createEncounters({physics}),p={x:0,y:0,z:0,yaw:0}
        const n={id:11,x:0,y:0,z:1.1,yaw:Math.PI,visible:true}
        try{
          for(let i=0;i<48;i++){
            if(i===tick)physics.replace([wall])
            g.step(1/60,p,[n],{[move]:i===0})
            const cmd=g.playerPose
            if(i>=tick)assert.equal(cmd?.contact,undefined,'stale cue')
            if(tick&&i===tick-1)assert.ok(cmd.contact)
            a.pose({time:i/60,action:'idle',speed:0})
            overlay.apply(1/60,cmd);a.root.updateMatrixWorld(true)
            assert.equal(g.hud.impact,undefined)
            if(i<tick)continue
            for(const s of ['R','L']){
              const hand=a.root.getObjectByName((s==='L'?'Left':'Right')+'HandMiddle1')
              const reach=hand.getWorldPosition(new Vector3()).z
              const boot=Math.max(...controls[s].contact().map(v=>v.z))
              assert.ok(reach<.472&&boot<.501,JSON.stringify({height,i,s,reach,boot}))
            }
          }
        }finally{a.dispose();physics.replace([])}
      }
    }finally{physics.dispose()}
  })
}
