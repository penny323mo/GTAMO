import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const flat={move:(_,d)=>d},ground=()=>0
const up=new Vector3(0,1,0)
for(const groundResponse of ['direct','combat'])for(const hz of [30,60,120]){
 test(groundResponse+' standing pivots transfer weight between the final skinned shoes at '+hz+' Hz',()=>{
  for(const height of [1.55,baseHeight,1.98])for(const speed of [1.4,2.2,3.6,5.4])for(const degrees of [-180,-135,-90,-45,45,90,135,180]){
   const {root,rig,controls}=actor(height),w=new Walker(flat,0,0),prior={}
   const yaw=degrees*Math.PI/180,run=speed>2.2
   w.yaw=0
   let slip=0,air=0,worstAir=0,low=0,knee=1,ankle=1
   try{
    for(let i=-12;i<hz*.62;i++){
     w.step({groundResponse,forward:i<0?0:speed/(run?5.4:2.2),yaw,run},1/hz)
     root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
     rig.pose({time:(i+15)/hz,speed:w.speed,action:w.action,ground});root.updateMatrixWorld(true)
     if(i< -1)continue
     const hip=rig.joints.pelvis.getWorldPosition(new Vector3())
     let floor=1
     for(const s of ['L','R']){
      const v=controls[s].outsole(),prev=prior[s]
      const off=k=>rig.joints[k+'.'+s].getWorldPosition(new Vector3()).sub(hip)
        .applyAxisAngle(up,-rig.motion.yaw).x*(s==='L'?1:-1)
      knee=Math.min(knee,off('knee'));ankle=Math.min(ankle,off('foot'))
      let patch=Infinity
      v.forEach((p,j)=>{
       floor=Math.min(floor,p.y)
       if(prev&&prev[j].y<.012&&p.y<.012)patch=Math.min(patch,Math.hypot(p.x-prev[j].x,p.z-prev[j].z))
      })
      if(Number.isFinite(patch))slip=Math.max(slip,patch)
      prior[s]=v
     }
     low=Math.min(low,floor)
     air=floor>.012?air+1:0
     worstAir=Math.max(worstAir,air/hz)
    }
   }finally{rig.dispose()}
   assert.ok(slip<.015*60/hz&&worstAir<=(run?.22:0)&&low>-.003&&knee>.044&&ankle>.008,
     JSON.stringify({height,hz,speed,degrees,slip,worstAir,low,knee,ankle}))
  }
 })
}
