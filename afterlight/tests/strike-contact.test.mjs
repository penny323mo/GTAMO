import assert from 'node:assert/strict'
import test from 'node:test'
import {actor} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Vector3} from 'three'

// Euclidean distance from the actual middle knuckle to the closest deformed
// vertex on the target. Checking the chest separately avoids a hand near a hand
// being counted as a torso hit. Vertex distance bounds surface distance above.
function skinDistance(mesh,knuckle){
  let minimum=Infinity,torso=Infinity
  const v=new Vector3(),ids=mesh.geometry.attributes.skinIndex
  for(let i=0;i<ids.count;i++){
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
    const d=v.distanceTo(knuckle)
    minimum=Math.min(minimum,d)
    const bone=mesh.skeleton.bones[ids.getX(i)].name
    if(/^(head|chest|spine|pelvis)/.test(bone))torso=Math.min(torso,d)
  }
  return {minimum,torso}
}
function measure(height,x,z,variant,approach=false,hz=60){
  const a=actor(height).rig,b=createPerson({variant})
  const attacker=createEncounterPose(a),defender=createNpcEncounterPose(b)
  const g=createEncounters({physics:{sight:()=>100}})
  const p={x:0,y:.105,z:0,yaw:Math.PI/2},n={x,y:.105,z,yaw:-Math.PI/2,id:123,variant,visible:true}
  const rows=[],steps=[]
  const point=o=>o.getWorldPosition(new Vector3())
  const anchor=p.x,ground=n.y
  let last
  try{
    for(let k=0;k<149*hz/60;k++){
      const tick=Math.floor((k+1)*60/hz)-1,dt=1/hz
      n.x=x+(approach?Math.max(0,10-tick)*.021:0)
      const yaw=Math.atan2(n.x,n.z)
      g.step(dt,p,[n],{yaw,punch:k===0||tick%30===19})
      const pose=g.playerPose,hit=g.npcPose(n.id)
      a.root.position.set(p.x,p.y,p.z);a.root.rotation.y=pose?.yaw??p.yaw
      b.root.position.set(n.x,n.y,n.z);b.root.rotation.y=hit?.yaw??n.yaw
      const state={speed:0,action:'idle',time:k*dt}
      a.pose(state);b.pose(state)
      attacker.apply(dt,pose);defender.apply(dt,hit)
      a.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
      const pelvis=point(a.joints.pelvis)
      const feet=['L','R'].map(side=>point(a.joints['foot.'+side]))
      const hands=['Left','Right'].map(side=>point(a.root.getObjectByName(side+'HandMiddle1')))
      if(last)steps.push({
        tick,hip:pelvis.distanceTo(last.pelvis),
        wrist:Math.max(...hands.map((v,i)=>v.distanceTo(last.hands[i]))),
        foot:Math.max(...feet.map((v,i)=>v.distanceTo(last.feet[i]))),
        support:Math.min(...feet.map(v=>v.y-ground))
      })
      last={pelvis,feet,hands}
      const feedback=g.hud.impact
      if(feedback&&feedback.chain>rows.length){
        assert.equal(pose?.stage,'active')
        const glove=hands[pose.offhand?0:1]
        rows.push({tick,...skinDistance(b.root.children[0],glove),offhand:!!pose.offhand})
      }
      assert.equal(p.x,anchor)
    }
  }finally{a.dispose();b.dispose()}
  return {rows,steps}
}
for(const args of [
  [1.79,.436,.87,1,true],[1.79,1.22,0,1],[1.55,1.35,0,1],[1.98,.436,.87,5],
  [1.79,1.35,0,4],[1.55,1.14,0,7],[1.98,1.24,0,6],[1.79,.436,.87,5,true,30],
  [1.79,1.22,0,1,false,120]
]){
  test('five impacts on the rendered surface '+args.join('/'),()=>{
    const {rows,steps}=measure(...args)
    assert.deepEqual(rows.map(r=>r.offhand),[false,true,false,true,false])
    for(const row of rows){
      assert.ok(row.minimum<.082&&row.torso<.11,'missed surface '+JSON.stringify(row))
    }
    const scale=60/Math.min(60,args[5]??60)
    for(const row of steps){
      assert.ok(row.hip<.159*scale&&row.wrist<.354*scale&&row.foot<.168*scale,'snapped '+JSON.stringify(row))
      assert.ok(row.support<.145,'both feet off the ground '+JSON.stringify(row))
    }
  })
}
