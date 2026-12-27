import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'

// Use only vertices on the deforming target torso, including the second
// strike when the resident has already folded into a guard.
function nearest(sole,mesh){
 const ids=mesh.geometry.attributes.skinIndex,point=new Vector3()
 let d=Infinity
 for(let i=0;i<ids.count;i++){
   if(!/^(pelvis|spine|chest)$/.test(mesh.skeleton.bones[ids.getX(i)].name))continue
   mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
   for(const q of sole)d=Math.min(d,q.distanceToSquared(point))
 }
 return Math.sqrt(d)
}
function exchange(height,hz,variant,yaw,rise){
 const {rig:a,controls}=actor(height),b=createPerson({variant})
 const actorPose=createEncounterPose(a),effect=createNpcEncounterPose(b)
 const g=createEncounters({physics:{sight:()=>100},kickScale:()=>a.root.scale.y})
 const distance=1.73,dt=1/hz,origin={x:28.5,y:.105,z:-34.17,yaw}
 const n={x:origin.x+distance*Math.sin(yaw),y:origin.y+rise,z:origin.z+distance*Math.cos(yaw),
   yaw:yaw+Math.PI,id:13,variant,visible:true}
 const hits=[]
 let raised=0,swivel=0,support=0,peak=0,planted=0,end=Infinity,prior
 try{
  for(let i=0;i<Math.ceil(102*hz/60);i++){
    const tick=Math.floor((i+1)*60/hz)-1
    const state={time:i*dt,action:'idle',speed:0}
    g.step(dt,origin,[n],{yaw,kick:i===0||tick>=32&&tick<=34})
    const cmd=g.playerPose,reply=g.npcPose(n.id)
    a.root.position.set(origin.x,origin.y,origin.z);a.root.rotation.y=g.turns.hero??yaw
    b.root.position.set(n.x,n.y,n.z);b.root.rotation.y=g.turns.other(n)??n.yaw
    a.pose(state);b.pose(state)
    actorPose.apply(dt,cmd);effect.apply(dt,reply)
    a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
    const feet=[controls.L.outsole(),controls.R.outsole()]
    const floor=feet.map(ps=>Math.min(...ps.map(v=>v.y-origin.y)))
    support=Math.max(support,Math.abs(Math.min(...floor)))
    if(Math.min(...floor)<.009)planted++
    const point=k=>a.joints[k].getWorldPosition(new Vector3())
    const v=[point('pelvis'),point('foot.L'),point('foot.R')]
    if(prior)peak=Math.max(peak,...v.map((p,i)=>p.distanceTo(prior[i])*Math.min(1,hz/60)))
    prior=v
    if(cmd?.stage==='windup'){
      raised=Math.max(raised,...floor)
      swivel=Math.max(swivel,Math.abs(a.joints.pelvis.rotation.y))
    }
    if(g.hud.impact?.chain>hits.length){
      const foot=cmd.offhand?0:1
      hits.push({tick,foot,damage:g.hud.impact.damage,gap:nearest(feet[foot],b.joints.pelvis.parent),rest:floor[1-foot]})
    }
    end=Math.max(...floor.map(h=>Math.abs(h)))
  }
  return {height,hz,variant,yaw,rise,hits,raised,swivel,support,peak,planted,end}
 }finally{a.dispose();b.dispose()}
}

test('Alternating kicks step in, turn through the hips and return under control on different ground levels',()=>{
 const rows=[]
 for(const [i,h] of [1.55,baseHeight,1.98].entries())for(const [j,hz] of [30,60,120].entries()){
   rows.push(exchange(h,hz,(i*3+j)%8,[-1.34,.41,2.48][j],[0,.105,-.105][(i+j)%3]))
 }
 console.log('exchanges',JSON.stringify(rows))
 for(const r of rows){
   const why=JSON.stringify(r)
   assert.deepEqual(r.hits.map(h=>h.foot),[1,0],why)
   assert.ok(r.hits.every(h=>h.damage===22&&h.gap<.068&&Math.abs(h.rest)<.009),why)
   assert.ok(r.raised>.47&&r.swivel>.17&&r.end<.007&&r.peak<.31,why)
   assert.ok(r.support<.025,why)
 }
})
