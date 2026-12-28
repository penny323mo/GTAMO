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
function turn(kind,height,start,angle,wall=false){
 const physics=new Physics(),hits=[],props=createThrowables({physics,ground:()=>.105,onHit:h=>hits.push(h)})
 const {rig,root}=actor(height),overlay=createEncounterPose(rig),action=createThrowableAction(props,overlay)
 const item=props.items.find(i=>i.kind===kind&&i.position.z<0)
 const p={x:item.position.x,y:.105,z:item.position.z-.89,yaw:0,speed:0}
 const n={x:p.x+3*Math.sin(angle),y:p.y,z:p.z+3*Math.cos(angle),id:37}
 const prev=item.position.clone(),last=item.mesh.quaternion.clone(),at=new Vector3(),hand=root.getObjectByName('RightHandMiddle1')
 let peak=0,rotation=0,wrist=0,release,side=0,finalYaw
 try{
   assert.ok(action.pickup(p));assert.equal(props.held,item)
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
   return {kind,height,start,angle,peak,rotation,wrist,wall}
 }finally{action.cancel();rig.dispose();props.dispose();physics.dispose()}
}

test('Camera retargeting during and after lift turns the grip continuously, leaving launch time and collisions intact',()=>{
 const rows=[]
 for(const h of heights)for(const kind of ['can','crate','bin']){
   rows.push(turn(kind,h,60,Math.PI),turn(kind,h,34,-2.74),turn(kind,h,60,Math.PI,true))
 }
 console.log('turns',JSON.stringify(rows))
 for(const r of rows)assert.ok(r.peak<.18&&r.rotation<.24&&r.wrist<.24,JSON.stringify(r))
})
