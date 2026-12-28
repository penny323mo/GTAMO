import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {Walker} from '../src/sim/walk.ts'
import {Vector3} from 'three'


/** A separating plane through empty space also separates every triangle
 * whose three vertices lie in the two groups. This is stricter than testing
 * the wrist and knuckle against the approximate chest volume alone. */
function clearance(rig){
 const chest=rig.root.getObjectByName('Polo'),skin=rig.root.getObjectByName('BodySkin')
 const ids=(m,r)=>{
   const k=m.geometry.attributes.skinIndex,out=[]
   for(let j=0;j<k.count;j++)if(r.test(m.skeleton.bones[k.getX(j)].name))out.push(j)
   return out
 }
 const torso=ids(chest,/^Spine[12]?$/),hands=['Left','Right'].map(s=>ids(skin,new RegExp('^'+s+'Hand')))
 const pivot=rig.joints.chest
 const dir=new Vector3(),p=new Vector3(),centre=new Vector3()
 const nodes=['Left','Right'].map(s=>rig.root.getObjectByName(s+'HandMiddle1'))
 assert.ok(torso.length>3500&&hands.every(g=>g.length>1000))
 const coordinates=(m,b,point)=>m.getVertexPosition(b,point).applyMatrix4(m.matrixWorld)
 const minMax=(m,ids,n,sign)=>{
   let d=Infinity
   for(const i of ids)d=Math.min(d,sign*coordinates(m,i,p).dot(n))
   return d
 }
 return ()=>{
   pivot.getWorldPosition(centre)
   return Math.min(...hands.map((h,i)=>{
    nodes[i].getWorldPosition(dir).sub(centre).normalize()
    return minMax(skin,h,dir,1)+minMax(chest,torso,dir,-1)
   }))
 }
}
for(const [height,range] of [[1.55,1.37],[baseHeight,1.10],[1.98,.68]]){
  test('the skinned hands remain beyond the shirt throughout a five-hit sequence '+height,t=>{
    const {rig}=actor(height),layer=createEncounterPose(rig),separation=clearance(rig)
    const g=createEncounters({physics:{sight:()=>Infinity}})
    const player={x:0,y:0,z:0,yaw:0},target={x:0,y:0,z:range,yaw:Math.PI,id:12,visible:true}
    let nearest=Infinity,frame
    t.after(()=>rig.dispose())
    for(let k=0;k<157;k++){
      g.step(1/60,player,[target],{punch:k===0||k%30===19})
      rig.pose({speed:0,action:'idle',time:(k+24)/60})
      layer.apply(1/60,g.playerPose);rig.root.updateMatrixWorld(true)
      const distance=separation()
      if(distance<nearest){nearest=distance;frame=k}
    }
    t.diagnostic(JSON.stringify({height,range,nearest,frame}))
    assert.ok(Number.isFinite(nearest)&&nearest>.012)
  })
}
