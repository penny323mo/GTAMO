import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'

function exchange(variant,lod,hz){
  const npc=createPerson({variant,lod}),overlay=createNpcEncounterPose(npc)
  const g=createEncounters({physics:{sight:()=>50}})
  const p={x:0,y:.105,z:0,yaw:Math.PI/2}
  const n={x:.436,y:.105,z:.87,yaw:-Math.PI/2,id:12,visible:true}
  const rows=[],yaw=Math.atan2(n.x,n.z)
  const point=k=>npc.root.worldToLocal(npc.joints[k].getWorldPosition(new Vector3()))
  const dt=1/hz,skip=60/hz
  npc.root.position.set(n.x,n.y,n.z)
  npc.root.rotation.y=yaw-Math.PI
  try{
    for(let k=0;k<146/skip;k++){
      const tick=Math.floor((k+1)*skip)-1
      g.step(dt,p,[n],{yaw,punch:k===0||tick%30===19})
      const pose=g.npcPose(n.id)
      npc.pose({time:k*dt,speed:0,action:'idle'})
      overlay.apply(dt,pose)
      npc.root.updateMatrixWorld(true)
      const L=point('hand.L'),R=point('hand.R'),head=point('head')
      const feet=['L','R'].map(s=>point('foot.'+s))
      rows.push({tick,action:pose?.action,L,R,head,feet,chain:g.hud.impact?.chain})
    }
  }finally{npc.dispose()}
  return rows
}
for(const hz of [30,60,120]){
  test('a resident guards through four alternating impacts then falls on the fifth at '+hz+' Hz',()=>{
    for(const [model,lod] of [[1,'high'],[4,'low'],[7,'high']]){
      const r=exchange(model,lod,hz),rest=r[0]
      const at=t=>r.find(o=>o.tick>=t)
      const where=t=>'variant '+model+', '+lod+', tick '+t
      for(let i=0;i<4;i++){
        const contact=10+30*i,peak=at(contact+6),end=at(contact+16)
        assert.equal(peak.action,'hit')
        assert.equal(peak.chain,i+1)
        assert.ok(peak.head.z<-.108,where(peak.tick)+' no recoil')
        const side=i%2?1:-1
        assert.ok(side*(peak.head.x-rest.head.x)>.025,where(peak.tick)+' wrong side')
        assert.ok(Math.min(end.L.y,end.R.y)>rest.head.y-.355,where(end.tick)+' hands dropped')
      }
      for(const [j,o] of r.entries()){
        if(o.tick<19||o.tick>=130)continue
        assert.ok(Math.max(o.L.y,o.R.y)>rest.head.y-.33,where(o.tick)+' guard vanished')
        for(const key of ['head','L','R'])
          assert.ok(o[key].distanceTo(r[j-1][key])<.162*60/hz,where(o.tick)+' '+key+' jumped')
        for(const [i,v] of o.feet.entries())assert.ok(v.distanceTo(rest.feet[i])<.009,where(o.tick)+' feet moved')
      }
      assert.equal(at(136).action,'down')
      assert.equal(at(136).chain,5)
    }
  })
}
