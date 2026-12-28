import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {Physics} from '../src/sim/physics.ts'
import {createThrowableAction} from '../src/life/throwable-action.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
import {assistedThrow} from '../src/life/throwable-aim.ts'

await Physics.init()
const heights=[1.55,baseHeight,1.98]
function turn(kind,height,start,angle,approach,d,wall=false){
 const physics=new Physics(),hits=[],props=createThrowables({physics,ground:()=>.105,onHit:h=>hits.push(h)})
 const {rig,root}=actor(height),overlay=createEncounterPose(rig),action=createThrowableAction(props,overlay)
 const item=props.items.find(i=>i.kind===kind&&i.position.z<0)
 const p={x:item.position.x-d*Math.sin(approach),y:.105,z:item.position.z-d*Math.cos(approach),yaw:approach,speed:0}
 const n={x:p.x+3*Math.sin(angle),y:p.y,z:p.z+3*Math.cos(angle),id:37}
 let centreMin=Infinity;const prev=item.position.clone(),last=item.mesh.quaternion.clone(),at=new Vector3(),hand=root.getObjectByName('RightHandMiddle1')
 let peak=0,rotation=0,wrist=0,release,side=0,finalYaw
 try{
   if(!action.pickup(p)||props.held!==item)return
   if(wall)physics.replace([{x:p.x,yaw:0,z:p.z-1.26,width:6,depth:.02,height:4,base:0}])
   for(let k=1;k<=start+75;k++){
     if(k===start+1){
       const selected=assistedThrow(p,item,[n],physics,angle,-.085)
       assert.equal(selected?.id,wall?undefined:n.id)
       finalYaw=selected?.yaw??angle
       assert.ok(action.throw(p,finalYaw,selected?.pitch??-.085))
     }
     const fired=action.advance(1/60,p,[n])
     root.position.set(p.x,p.y,p.z);root.rotation.y=action.yaw??p.yaw
     rig.pose({action:'idle',speed:0,time:k/60});overlay.apply(1/60,undefined,action.carry);root.updateMatrixWorld(true)
     const finger=hand.getWorldPosition(new Vector3())
     if(fired){
       release=k-start
       assert.ok(Math.abs(Math.sin((root.rotation.y-finalYaw)/2))<1e-7)
     }
     if(!release||fired){
       if(!item.reserved)centreMin=Math.min(centreMin,Math.hypot(item.position.x-p.x,item.position.z-p.z))
       peak=Math.max(peak,prev.distanceTo(item.position))
       rotation=Math.max(rotation,last.angleTo(item.mesh.quaternion))
       if(k>1)wrist=Math.max(wrist,at.distanceTo(finger))
     }
     side=Math.max(side,p.z-item.position.z)
     prev.copy(item.position);last.copy(item.mesh.quaternion);at.copy(finger)
   }
   assert.equal(release,24)
   assert.equal(hits.length,wall?0:1)
   if(wall)assert.ok(side<1.25)
   else assert.equal(hits[0].id,n.id)
   return {kind,height,start,angle,approach,d,peak,rotation,wrist,wall,centreMin}
 }finally{action.cancel();rig.dispose();props.dispose();physics.dispose()}
}


test('A scoop aimed behind the player stays outside the torso as the wrists and object turn together',()=>{
 const rows=[]
 for(const kind of ['can','crate','bin'])for(const h of [1.55,1.98])for(const start of [1,24,32]){
   const [approach,d]=kind==='bin'?[-1.1,1.51]:[.87,1.35]
   for(const offset of [-3.12,3.12]){
     const r=turn(kind,h,start,approach+offset,approach,d)
     assert.ok(r)
     rows.push(r)
   }
 }
 console.log('pivot',JSON.stringify(rows))
 for(const row of rows){
   const clearance=row.kind==='can'?.15:row.kind==='crate'?.27:.435
   assert.ok(row.centreMin>clearance,JSON.stringify(row))
   assert.ok(row.rotation<.35&&row.wrist<.30&&row.peak<.20,JSON.stringify(row))
 }
})
