import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const ground=()=>0,direction=new Vector3()
const leading=[[1.98,2.2,66,-180],[1.55,1.4,72,135],[baseHeight,3.6,78,-90],[1.55,5.4,66,180]]
const gathers=[[1.98,3.6,78,-180,8],[1.55,5.4,63,90,2],[baseHeight,5.4,78,135,4],[baseHeight,3.6,42,-90,5]]
function evaluate(height,speed,cut,degrees,hold=Infinity){
 const {rig,root,controls}=actor(height)
 const w=new Walker({move:(_,d)=>d},0,0),hz=60
 w.yaw=0;rig.setLocomotion('E')
 const result={knee:1,ankle:1,span:1,slip:0,air:0,footfall:0,lowest:0,lock:0,lockTicks:0,stance:0}
 let airborne=0,gather=0
 const last={}
 try{
  for(let i=-15;i<cut+60;i++){
   w.step({groundResponse:'direct',forward:i<0||i>=cut+hold?0:speed/(speed>2.2?5.4:2.2),run:speed>2.2,
    yaw:i<cut?0:degrees*Math.PI/180},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({action:w.action,speed:w.speed,time:(i+15)/hz,ground})
   if(i<cut-1)continue
   root.updateMatrixWorld(true)
   // Measure the actual skinned skeleton, independently of the motion
   // channels. The facing follows the root and the displayed yaw offset.
   const yaw=root.rotation.y+rig.motion.yawOffset
   direction.set(Math.cos(yaw),0,-Math.sin(yaw))
   const hip=rig.joints.pelvis.getWorldPosition(new Vector3())
   let floor=Infinity,span=0
   for(const s of ['L','R']){
    const lateral=k=>rig.joints[k+'.'+s].getWorldPosition(new Vector3()).sub(hip).dot(direction)*(s==='L'?1:-1)
    const ankle=lateral('foot')
    result.ankle=Math.min(result.ankle,ankle)
    result.knee=Math.min(result.knee,lateral('knee'))
    span+=ankle
    const v=controls[s].outsole(),previous=last[s],locked=rig.motion[s].locked
    floor=Math.min(floor,...v.map(p=>p.y))
    if(previous){
     let slip=Infinity
     for(const [index,p]of v.entries()){
      const q=previous.v[index]
      if(p.y<.012&&q.y<.012)slip=Math.min(slip,Math.hypot(p.x-q.x,p.z-q.z))
      if(locked&&previous.locked)result.lock=Math.max(result.lock,p.distanceTo(q))
     }
     if(Number.isFinite(slip))result.slip=Math.max(result.slip,slip)
     if(locked&&previous.locked)result.lockTicks++
    }
    last[s]={locked,v}
   }
   result.span=Math.min(result.span,span)
   result.lowest=Math.min(result.lowest,floor)
   airborne=floor>.012?airborne+1:0
   gather=w.action==='idle'&&floor>.012?gather+1:0
   result.air=Math.max(result.air,airborne/hz)
   result.footfall=Math.max(result.footfall,gather)
   if(last.L.locked&&last.R.locked)result.stance++
  }
 }finally{rig.dispose()}
 return result
}
for(const route of [...leading,...gathers])test('E changes support before crossing the centre line '+route.join(' '),t=>{
 const result=evaluate(...route)
 const info=JSON.stringify(result)
 t.diagnostic(info)
 assert.ok(result.lowest>-.003&&result.lock<.001&&result.lockTicks>=8&&result.slip<.015,info)
 assert.ok(result.knee>.044&&result.ankle>.008&&result.span>.045,info)
 assert.ok(result.air<=(route[1]>2.2?.22:.12)&&result.footfall<=4,info)
 if(route.length===5)assert.ok(result.stance>=12,info)
})
