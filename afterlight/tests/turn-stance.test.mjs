import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
const ground=()=>0,flat={move:(_w,d)=>d}
function check(angle,h,hz){
 const {root,rig:a,controls}=actor(h),prev={},w=new Walker(flat,0,0)
 w.yaw=0
 try{
 let worst=0,at=0,min=9,floating=0,far=0,worstFoot='',ticks=0
 for(let i=-40;i<=hz*.62;i++){
   w.step({forward:i>=0?1:0,yaw:angle},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   a.pose({time:(i+40)/hz,speed:w.speed,action:w.action,ground})
   root.updateMatrixWorld(true)
   if(i<-1)continue
   let low=Infinity
   for(const s of ['L','R']){
    const pts=controls[s].outsole()
    let slip=Infinity
    pts.forEach((p,k)=>{const v=prev[s]?.[k];low=Math.min(low,p.y);if(v&&v.y<.012&&p.y<.012)slip=Math.min(slip,Math.hypot(p.x-v.x,p.z-v.z))})
    min=Math.min(min,...pts.map(p=>p.y))
    prev[s]=pts
    if(Number.isFinite(slip)){
     ticks++
     if(slip>worst){worst=slip;at=i;worstFoot=s}
    }
   }
   if(low>.012)floating++
   far=Math.max(far,low)
 }

 return {h,hz,degrees:angle*180/Math.PI,worst,at,worstFoot,floating,far,min,ticks}
 }finally{a.dispose()}
}
for(const h of [1.55,baseHeight,1.98])for(const degrees of [-180,-135,-90,-45,45,90,135,180]){
 test('first steps out of rest, turn '+degrees+' at '+h+' m',()=>{
   const r=check(degrees*Math.PI/180,h,60)
   assert.ok(r.ticks>=32&&r.floating===0&&r.min>-.003,JSON.stringify(r))
   assert.ok(r.worst<.015,JSON.stringify(r))
 })
}
