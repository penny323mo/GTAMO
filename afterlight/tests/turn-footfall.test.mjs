import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {figure} from './figure-ground-sample.mjs'
import {Walker} from '../src/sim/walk.ts'
import {verify} from './pivot-sample.mjs'

const flat=()=>0
const level={move:(_,v)=>v}
const turns=[[30,1.55,5.4,42,180],[60,1.55,1.4,66,-135],[60,1.98,1.4,84,-135],
 [120,baseHeight,1.4,120,-180]]
for(const [hz,height,speed,cut,degrees]of turns)test('F replant follows real ground travel '+[hz,height,speed,degrees].join(' '),()=>{
 const {rig,root,controls}=actor(height),w=new Walker(level,0,0)
 const r={hz,height,speed,cut,degrees,low:1,peak:0,slip:0,lock:0,air:0,support:0,knee:1,ankle:1}
 let air=0
 const prior={}
 w.yaw=0;rig.setLocomotion('F')
 try{
  for(let i=-15;i<cut+Math.ceil(.9*hz);i++){
   w.step({forward:i<0?0:speed/(speed>2.2?5.4:2.2),run:speed>2.2,yaw:i<cut?0:degrees*Math.PI/180,groundResponse:'capture'},1/hz)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   rig.pose({time:(i+15)/hz,speed:w.speed,action:w.action,ground:flat,groundTravel:w.travel})
   if(i<cut-1)continue
   root.updateMatrixWorld(true)
   const yaw=root.rotation.y+rig.motion.yawOffset
   const across=new Vector3(Math.cos(yaw),0,-Math.sin(yaw))
   const hip=rig.joints.pelvis.getWorldPosition(new Vector3())
   let low=1,support=false
   for(const s of ['L','R']){
    const lateral=k=>rig.joints[k+'.'+s].getWorldPosition(new Vector3()).sub(hip).dot(across)*(s==='L'?1:-1)
    r.knee=Math.min(r.knee,lateral('knee'));r.ankle=Math.min(r.ankle,lateral('foot'))
    const pts=controls[s].outsole(),old=prior[s],down=rig.motion[s].planted
    let slip=Infinity
    for(const [j,p] of pts.entries()){
     low=Math.min(low,p.y)
     const q=old?.pts[j]
     if(!q)continue
     if(old.down&&down)r.lock=Math.max(r.lock,p.distanceTo(q))
     if(p.y<.012&&q.y<.012)slip=Math.min(slip,Math.hypot(p.x-q.x,p.z-q.z))
    }
    if(Number.isFinite(slip))r.slip=Math.max(r.slip,slip)
    if(slip<.001&&old?.down&&down)support=true
    prior[s]={pts,down}
   }
   if(i<cut)continue
   r.low=Math.min(r.low,low);r.peak=Math.max(r.peak,low)
   air=low>.012?air+1:0;r.air=Math.max(r.air,air/hz)
   if(support)r.support++
  }
  verify(r)
 }finally{rig.dispose()}
})

for(const [name,grade,run]of [['natural',-.18,false],['tee',.18,true],['casual',.18,true]])
 test('F retains visible '+name+' ramp clearance and knee continuity',async t=>{
  const {hero,root,mesh,ids}=await figure(name,1.98),w=new Walker(level,0,0),last={}
  const ground=(x,z)=>grade*(z+x*.055/.18)
  const out={low:1,drift:0,knee:0,held:0}
  const up=new Vector3(0,1,0)
  w.yaw=0;hero.setLocomotion('F')
  try{
   for(let i=-12;i<125;i++){
    w.step({forward:i>=0&&i<89?1:0,yaw:i<66?0:Math.PI/2,run,groundResponse:'capture'},1/60)
    root.position.set(w.x,ground(w.x,w.z),w.z);root.rotation.y=w.yaw
    hero.pose({time:(i+12)/60,action:w.action,speed:w.speed,ground,groundTravel:w.travel})
    root.updateMatrixWorld(true)
    for(const s of ['L','R']){
     const knee=hero.joints['knee.'+s].getWorldPosition(new Vector3()).sub(root.position).applyAxisAngle(up,-w.yaw)
     const pts=ids[s].map(j=>mesh.getVertexPosition(j,new Vector3()).applyMatrix4(mesh.matrixWorld))
     const old=last[s],down=hero.motion[s].planted
     if(old)out.knee=Math.max(out.knee,knee.distanceTo(old.knee))
     for(const [j,p]of pts.entries()){
      out.low=Math.min(out.low,p.y-ground(p.x,p.z))
      if(old?.down&&down)out.drift=Math.max(out.drift,p.distanceTo(old.pts[j]))
     }
     if(old?.down&&down)out.held++
     last[s]={pts,knee,down}
    }
   }
   const info=JSON.stringify(out)
   t.diagnostic(info)
   assert.ok(out.low>-.003&&out.knee<.20&&out.drift<.001&&out.held>12,info)
  }finally{hero.dispose()}
 })
