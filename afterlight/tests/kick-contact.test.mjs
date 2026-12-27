import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Triangle,Box3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'

function separation(sole,npc){
 const mesh=npc.joints.pelvis.parent,{index,attributes:{skinIndex:ids}}=mesh.geometry
 const body=[],used=[]
 const square=new Box3().setFromPoints(sole),bounds=new Box3(),tri=new Triangle(),point=new Vector3()
 let nearest=Infinity,gap=Infinity
 for(let i=0;i<ids.count;i++){
   const name=mesh.skeleton.bones[ids.getX(i)].name
   used.push(/^(chest|spine|pelvis)$/.test(name))
   const v=mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld)
   body.push(v)
   if(used[i]&&square.distanceToPoint(v)<nearest)for(const p of sole)nearest=Math.min(nearest,p.distanceTo(v))
 }
 for(let k=0;k<index.count;k+=3){
   const i=index.getX(k),j=index.getX(k+1),l=index.getX(k+2)
   if(!used[i]||!used[j]||!used[l])continue
   tri.set(body[i],body[j],body[l])
   if(!bounds.setFromPoints([tri.a,tri.b,tri.c]).expandByScalar(Math.min(nearest,gap)).intersectsBox(square))continue
   for(const p of sole)gap=Math.min(gap,tri.closestPointToPoint(p,point).distanceTo(p))
 }
 return {nearest,gap}
}
function attempt(height,distance,variant=1,yaw=0,rise=0,hz=60){
 const {rig:a,controls}=actor(height),b=createPerson({variant})
 const overlay=createEncounterPose(a),response=createNpcEncounterPose(b)
 const game=createEncounters({physics:{sight:()=>100},kickScale:()=>a.root.scale.y})
 const p={x:0,y:.105,z:0,yaw},n={id:7,x:distance*Math.sin(yaw),z:distance*Math.cos(yaw),y:.105+rise,yaw:yaw+Math.PI,variant,visible:true}
 const dt=1/hz,hit=[],row={height,distance,variant,yaw,rise,hz,hit}
 let prior,knee=-Infinity,support=0,peak=0,planted,drift=0
 const joint=k=>a.joints[k].getWorldPosition(new Vector3())
 try{
   for(let k=0;k<Math.ceil(54*hz/60);k++){
     const age=Math.floor((k+1)*60/hz)-1
     game.step(dt,p,[n],{yaw,kick:k===0})
     const cmd=game.playerPose,other=game.npcPose(n.id)
     a.root.position.set(p.x,p.y,p.z);a.root.rotation.y=game.turns.hero??p.yaw
     b.root.position.set(n.x,n.y,n.z);b.root.rotation.y=game.turns.other(n)??n.yaw
     const pose={time:k*dt,speed:0,action:'idle'}
     a.pose(pose);b.pose(pose)
     overlay.apply(dt,cmd);response.apply(dt,other)
     a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
     const lead=joint('foot.R'),plant=joint('foot.L'),hip=joint('pelvis')
     if(prior)peak=Math.max(peak,lead.distanceTo(prior.lead),plant.distanceTo(prior.plant),hip.distanceTo(prior.hip))
     prior={lead,plant,hip}
     if(age>=10&&age<17)knee=Math.max(knee,joint('knee.R').y-p.y)
     if(cmd?.stage==='active'){
       planted??=plant
       drift=Math.max(drift,plant.distanceTo(planted))
       const y=Math.min(...controls.L.outsole().map(v=>v.y))
       support=Math.max(support,Math.abs(y-p.y))
     }
     if(game.hud.impact&&!hit.length){
       assert.equal(cmd?.stage,'active')
       assert.equal(game.hud.impact.damage,22)
       assert.equal(game.hud.targetHp,38)
       const sole=controls.R.outsole()
       assert.equal(sole.length,188)
       hit.push({age,...separation(sole,b)})
     }
     if(hit.length)assert.equal(game.hud.targetHp,38)
     assert.deepEqual([p.x,p.y,p.z,n.x,n.y,n.z],[0,.105,0,distance*Math.sin(yaw),.105+rise,distance*Math.cos(yaw)])
   }
   return {...row,knee,support,peak,drift}
 }finally{a.dispose();b.dispose()}
}

test('The active kick reaches the actual shirt or waist in the damage frame at short, middle and edge distance',()=>{
 const rows=[]
 for(const height of [1.55,baseHeight,1.98])for(const d of [1,1.35,1.75,1.79])rows.push(attempt(height,d))
 console.log('straight kicks',JSON.stringify(rows))
 for(const r of rows){
   const h=r.hit[0],why=JSON.stringify(r)
   assert.ok(h&&h.age===17&&h.nearest<.058&&h.gap<.022,why)
   assert.ok(r.knee>.71&&r.support<.009&&r.drift<.011&&r.peak<.31,why)
 }
})
