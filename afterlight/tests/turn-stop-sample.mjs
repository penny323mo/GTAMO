import assert from 'node:assert/strict'
import {Walker} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const ground=()=>0
export function brake(height,speed,cut,degrees,hold=5,hz=60){
 const {rig,root,controls}=actor(height),w=new Walker({move:(_,v)=>v},0,0)
 const prior={},m=rig.motion
 let knee=1,ankle=1,span=1,anchor=0,shoe=0,slip=0,held=0,settled=0,air=0,flight=0
 w.yaw=0
 try{
  // Observe the entire turn, then the same 900 ms after each stick release.
  // Longer holds cannot occupy the interval used to observe the settled stance.
  for(let i=-15;i<cut+hold+Math.ceil(hz*.9);i++){
   const forward=i>=0&&i<cut+hold?speed/(speed>2.2?5.4:2.2):0
   w.step({forward,yaw:i<cut?0:degrees*Math.PI/180,run:speed>2.2},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:(i+15)/hz,speed:w.speed,action:w.action,ground})
   if(i<cut-1)continue
   root.updateMatrixWorld(true)
   let floor=Infinity,plants=0
   for(const side of ['L','R']){
    const points=controls[side].outsole(),f=m[side],last=prior[side]
    const locked=f.planted&&f.locked
    if(locked)plants++
    const pos=n=>{
     const p=rig.joints[n+'.'+side].getWorldPosition(f.sole.clone())
     p.sub(rig.joints.pelvis.getWorldPosition(f.sole.clone()))
     return (side==='L'?1:-1)*(p.x*Math.cos(m.yaw)-p.z*Math.sin(m.yaw))
    }
    knee=Math.min(knee,pos('knee'))
    ankle=Math.min(ankle,pos('foot'))
    span=Math.min(span,(m.L.previous.x-m.R.previous.x)*Math.cos(m.yaw)-(m.L.previous.z-m.R.previous.z)*Math.sin(m.yaw))
    const down=locked&&last?.locked
    if(down){
     held++
     anchor=Math.max(anchor,f.anchor.distanceTo(last.anchor))
    }
    let step=Infinity
    for(let j=0;j<points.length;j++){
     const p=points[j],q=last?.points[j]
     floor=Math.min(floor,p.y)
     if(down)shoe=Math.max(shoe,p.distanceTo(q))
     if(p.y<.012&&q?.y<.012)step=Math.min(step,Math.hypot(q.x-p.x,q.z-p.z))
    }
    if(Number.isFinite(step))slip=Math.max(slip,step)
    prior[side]={points,locked,anchor:f.anchor.clone()}
   }
   if(w.action==='idle'){
    settled=plants===2&&floor<.004?settled+1:0
    air=floor>.012?air+1:0;flight=Math.max(flight,air)
   }
  }
  return {knee,ankle,span,height,speed,cut,degrees,hold,hz,anchor,shoe,slip,held,settled,flight}
 }finally{rig.dispose()}
}


export function verifyStop(r){
 const reason=JSON.stringify(r)
 assert.ok(r.anchor<.001&&r.shoe<.001,reason)
 assert.ok(r.slip<.012&&r.slip<.015*60/r.hz,reason)
 assert.ok(r.knee>.044&&r.ankle>.008&&r.span>.045,reason)
 assert.ok(r.flight/r.hz<=4/60&&r.held>=r.hz*.5&&r.settled>=r.hz*.2,reason)
}

if(import.meta.main){
 for(const hz of [30,60,120]){
  const rows=[]
  for(const height of [baseHeight,1.55,1.98])for(const speed of [3.6,5.4]){
   for(const degrees of [-180,-135,-90,90,135,180])for(const cut of [42,63,78])for(const hold of [2,4,5,8]){
    const r=brake(height,speed,Math.round(cut*hz/60),degrees,Math.round(hold*hz/60),hz)
    verifyStop(r);rows.push(r)
   }
  }
  const max=k=>Math.max(...rows.map(x=>x[k])),min=k=>Math.min(...rows.map(x=>x[k]))
  console.log(JSON.stringify({hz,samples:rows.length,worstSlip:max('slip'),lockedDrift:max('shoe'),
   anchorDrift:max('anchor'),minKnee:min('knee'),minAnkle:min('ankle'),minSeparation:min('span'),
   longestFlight:max('flight')/hz,minimumStanding:min('settled')/hz}))
 }
}
