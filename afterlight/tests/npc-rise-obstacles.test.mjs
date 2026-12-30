import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {pose} from '../src/life/encounters-pose.ts'

// Rua de Roma post dimensions. Clearance is measured along the box axes,
// as in the resident route planner. Rotate and translate the whole setup.
function replay(floorRise,{bearing,clear,skew=0,half=.093,variant=6,lod='high'}){
  const yaw=.59,rad=Math.PI/180,angle=yaw+bearing*rad,turn=angle+skew*rad
  const distance=(clear+half)/Math.cos(skew*rad),c=Math.cos(turn),s=Math.sin(turn)
  const box={x:2-distance*Math.sin(angle),z:-3-distance*Math.cos(angle),
    width:half*2,depth:half*2,yaw:turn,base:.105,height:half>.1?2.2:.742}
  const a=createPerson({variant,lod}),mesh=a.joints.pelvis.parent,p=new Vector3()
  const o=createNpcEncounterPose(a,{floorTake:true,floorRise,floorObstacles:()=>[box]})
  a.root.position.set(2,box.base,-3);a.root.rotation.y=yaw
  const r={early:Infinity,rise:Infinity,step:0,turn:0}
  const bones=mesh.skeleton.bones,points=bones.map(()=>new Vector3()),rotations=bones.map(b=>b.quaternion.clone())
  try{
    for(let t=0;t<=170;t++){
      a.pose({time:t/60,action:'idle',speed:0,reacting:true})
      o.apply(1/60,pose('down',yaw,t,0,110,60))
      a.root.updateMatrixWorld(true)
      let low=Infinity
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){
        mesh.getVertexPosition(i,p)
        assert.ok(p.distanceTo(mesh.boundingSphere.center)<=mesh.boundingSphere.radius+.0001)
        p.applyMatrix4(mesh.matrixWorld)
        low=Math.min(low,p.y-box.base)
        if(p.y<box.base||p.y>box.base+box.height)continue
        const dx=p.x-box.x,dz=p.z-box.z
        const d=Math.max(Math.abs(dx*c-dz*s),Math.abs(dx*s+dz*c))-half
        if(t<98)r.early=Math.min(r.early,d)
        else r.rise=Math.min(r.rise,d)
      }
      assert.ok(low>=-1e-6&&low<.002,'lost street contact at '+t)
      for(const [i,b] of bones.entries()){
        b.getWorldPosition(p)
        if(t>130){
          r.step=Math.max(r.step,p.distanceTo(points[i]))
          r.turn=Math.max(r.turn,b.quaternion.angleTo(rotations[i]))
        }
        points[i].copy(p);rotations[i].copy(b.quaternion)
      }
    }
    return r
  }finally{o.dispose();a.dispose()}
}

test('the late arm swing clears a side post, a rotated post and both corner approaches',t=>{
  for(const b of [{bearing:-70,clear:.5},{bearing:-100,clear:.38,skew:23},
    {bearing:-30,clear:.42,skew:45,half:.5},{bearing:160,clear:.38,skew:45,half:.5,variant:0,lod:'low'}]){
    const prior=replay('prior',b),now=replay('planted',b)
    t.diagnostic(JSON.stringify({b,prior,now}))
    assert.ok(prior.early>0&&prior.rise>0,'control must be clear throughout')
    assert.equal(now.early,prior.early,'changed the fall before the rise')
    assert.ok(now.rise>.012,'a skinned vertex entered the obstacle')
    assert.ok(now.step<(b.lod==='low'?.14:.132)&&now.turn<.5,'abrupt limb correction')
  }
})
