import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'

await Physics.init()

test('Kicking straight out of a live sprint uses the true contact point even while locomotion is gathering the other foot',()=>{
 let worst=0,at='',count=0,slip=0
 for(const h of [1.55,baseHeight,1.98]){
   const scene=new Physics(),{rig,controls,root}=actor(h),other=createPerson({variant:1})
   const overlay=createEncounterPose(rig),reaction=createNpcEncounterPose(other)
   const mesh=other.joints.pelvis.parent,ids=mesh.geometry.attributes.skinIndex,v=new Vector3()
   const g=createEncounters({physics:scene,kickScale:()=>root.scale.y})
   const dt=1/60,ground=()=>0
   try{
     for(let seed=0;seed<12;seed++){
       const w=new Walker(scene,0,0)
       w.yaw=0
       overlay.reset();reaction.reset();rig.reset();g.reset()
       let n
       for(let i=-30-seed*3;i<43;i++){
         w.step(i<=0?{forward:1,run:true}:{},dt)
         if(i===0)n={x:0,y:0,z:w.z+1.75,id:71,variant:1,visible:true,yaw:Math.PI}
         g.step(dt,w,n?[n]:[],{kick:i===0})
         const state={time:(i+74)*dt,speed:w.speed,action:w.action,ground}
         root.position.set(w.x,0,w.z);root.rotation.y=g.turns.hero??w.yaw
         rig.pose(state)
         overlay.apply(dt,g.playerPose)
         root.updateMatrixWorld(true)
         if(!n)continue
         other.root.position.set(n.x,n.y,n.z);other.root.rotation.y=g.turns.other(n)??n.yaw
         other.pose({time:state.time,speed:0,action:'idle',ground})
         reaction.apply(dt,g.npcPose(n.id));other.root.updateMatrixWorld(true)
         if(i!==17)continue
         assert.equal(g.hud.targetHp,38)
         const sole=controls.R.outsole()
         let d=Infinity
         for(let j=0;j<ids.count;j++){
           if(!/^(pelvis|spine|chest)$/.test(mesh.skeleton.bones[ids.getX(j)].name))continue
           mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld)
           for(const p of sole)d=Math.min(d,p.distanceTo(v))
         }
         if(d>worst){worst=d;at=h+'/'+seed}
         slip=Math.max(slip,Math.abs(Math.min(...controls.L.outsole().map(q=>q.y))))
         count++
       }
     }
   }finally{rig.dispose();other.dispose();scene.dispose()}
 }
 console.log('sprint entry',JSON.stringify({count,worst,at,slip}))
 assert.ok(count===36&&worst<.068&&slip<.01,JSON.stringify({count,worst,at,slip}))
})
