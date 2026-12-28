import {test} from 'node:test'
import {actor,baseHeight} from '../tests/height-fixture.mjs'
import {Vector3} from 'three'
import {Walker} from '../src/sim/walk.ts'
import assert from 'node:assert/strict'
const base=-Math.PI*(1-Math.exp(-18*5/60))
const flat={move:(_,d)=>d},ground=()=>0,up=new Vector3(0,1,0)
function trial(height=baseHeight,init=base,hz=60,v=5.4){
 const w=new Walker(flat,0,0),{root,rig,controls}=actor(height)
 w.yaw=init
 const last={},r={height,init,hz,v,slip:0,i:-1,peak:0,flight:0,airborne:0,standing:0,foot:.2,knee:.2,firstSupport:0,loss:0,lock:0}
 let inAir=0
 try{
 for(let i=-hz;i<Math.round(.55*hz);i++){
  w.step({yaw:0,run:v>2.2,forward:i<0?0:v/(v>2.2?5.4:2.2)},1/hz)
  root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
  rig.pose({time:(i+hz+1)/hz,speed:w.speed,action:w.action,ground})
  root.updateMatrixWorld(true)
  if(i< -1)continue
  let floor=Infinity,support=false
  const pelvis=rig.joints.pelvis.getWorldPosition(new Vector3())
  for(const s of ['L','R']){
   const pts=controls[s].outsole(),f=rig.motion[s],prev=last[s]
   for(const k of ['foot','knee'])r[k]=Math.min(r[k],rig.joints[k+'.'+s].getWorldPosition(new Vector3()).sub(pelvis).applyAxisAngle(up,-rig.motion.yaw).x*(s==='L'?1:-1))
   let slip=Infinity
   for(let j=0;j<pts.length;j++){
    const p=pts[j],q=prev?.pts[j]
    floor=Math.min(floor,p.y)
    if(q&&p.y<.012&&q.y<.012)slip=Math.min(slip,Math.hypot(p.x-q.x,p.z-q.z))
    if(q&&prev.plant&&f.planted)r.lock=Math.max(r.lock,p.distanceTo(q))
   }
   if(Number.isFinite(slip)){
    if(i<Math.round(hz/4)&&slip>r.slip){r.slip=slip;r.i=i;r.s=s}
    r.peak=Math.max(r.peak,slip)
    if(slip<.001&&f.planted&&prev?.plant)support=true
   }
   last[s]={pts,plant:f.planted}
  }
  if(i<0)continue
  if(support){r.standing++;if(i<Math.round(hz/4))r.firstSupport++}
  if(floor>.012){inAir++;r.airborne++}else inAir=0
  r.flight=Math.max(r.flight,inAir/hz)
  r.loss=Math.min(r.loss,floor)
 }
 return r
 }finally{rig.dispose()}
}
for(const [h,hz,v] of [[baseHeight,60,5.4],[1.55,30,3.6],[1.98,120,5.4]]){
 for(const a of [base,-base,Math.PI,-Math.PI])test('stationary reverse launch '+[h,hz,v,a].join('/'),t=>{
  const r=trial(h,a,hz,v)
  t.diagnostic(JSON.stringify(r))
  assert.ok(r.slip<.015)
  assert.ok(r.flight<=.22&&r.firstSupport>=1)
  assert.ok(r.knee>.044&&r.foot>.008)
 })
}
