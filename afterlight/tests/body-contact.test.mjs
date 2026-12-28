import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'

function measure(height,z,variant){
 const h=actor(height).rig,b=createPerson({variant})
 const swing=createEncounterPose(h),react=createNpcEncounterPose(b)
 const g=createEncounters({physics:{sight:()=>Infinity}})
 const player={x:0,y:0,z:0,yaw:0}
 const n={id:3,x:0,y:0,z,yaw:Math.PI,visible:true,variant}
 b.root.position.z=z
 try{
  for(let k=0;k<=70;k++){
   g.step(1/60,player,[n],{punch:k===0||k%30===19})
   const p=g.playerPose,q=g.npcPose(n.id)
   const a={time:k/60,speed:0,action:'idle'}
   h.pose(a);b.pose(a)
   h.root.rotation.y=p?.yaw??0;b.root.rotation.y=q?.yaw??n.yaw
   swing.apply(1/60,p);react.apply(1/60,q)
   if(k!==70)continue
   h.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
   const hit=strikeProbe(h,b,p,q)
   assert.ok(g.hud.impact.chain===3&&hit.bodyHook&&hit.fold)
   assert.ok(hit.surface.vertices>1000&&hit.surface.triangles>0)
   return hit.surface.gap??Infinity
  }
 }finally{h.dispose();b.dispose()}
}
for(const height of [1.55,baseHeight,1.98])test('shirt contact on the first body hook frame at '+height,t=>{
 const rows=[]
 for(const gap of [.68,.915,1.1,1.37])for(let variant=0;variant<8;variant++)rows.push({gap,variant,d:measure(height,gap,variant)})
 rows.sort((a,b)=>b.d-a.d)
 t.diagnostic(JSON.stringify({height,worst:rows[0],count:rows.length,miss:rows.filter(r=>r.d>=.012).length}))
 assert.ok(rows[0].d<.012)
})
