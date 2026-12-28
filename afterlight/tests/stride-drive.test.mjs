import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'
import {presentSteps} from '../src/sim/presentation.ts'

const sides=['L','R']
function measure(height,speed){
 const {root,rig}=actor(height)
 const point=k=>rig.joints[k].getWorldPosition(new Vector3()).sub(root.position).divideScalar(root.scale.y)
 const data=sides.map(()=>({min:Infinity,max:-Infinity,rise:0,trailing:0,ankle:0}))
 try{
  for(let i=0;i<180;i++){
   root.position.z=speed*i/60
   rig.pose({action:speed>3?'run':'walk',speed,time:i/60})
   if(i<60)continue
   const hips=point('pelvis')
   for(const [j,s] of sides.entries()){
    const a=point('shoulder.'+s),e=point('elbow.'+s),w=point('hand.'+s)
    const foot=point('foot.'+s),arm=Math.atan2(a.z-e.z,a.y-e.y)*180/Math.PI
    const d=data[j]
    d.min=Math.min(d.min,arm);d.max=Math.max(d.max,arm)
    if(w.z>hips.z)d.rise=Math.max(d.rise,w.y-hips.y)
    if(e.z<hips.z)d.trailing=Math.max(d.trailing,Math.abs(e.x-hips.x))
    if(foot.z<hips.z&&!rig.motion[s].planted)d.ankle=Math.max(d.ankle,foot.y)
   }
  }
  return data.map(({min,max,...d})=>({swing:max-min,...d}))
 }finally{rig.dispose()}
}
for(const h of [1.55,baseHeight,1.98]){
 test('both dressed arms swing through the faster walk at '+h,t=>{
  const stroll=measure(h,1.4),brisk=measure(h,2.2)
  t.diagnostic(JSON.stringify({stroll,brisk}))
  for(const [j,d] of brisk.entries())assert.ok(d.swing>27&&d.swing>stroll[j].swing+4)
 })
 test('the sprint drives the elbow back, wrist up and trailing shoe clear at '+h,t=>{
  const run=measure(h,5.4)
  t.diagnostic(JSON.stringify(run))
  for(const d of run)assert.ok(d.trailing>.26&&d.rise>.22&&d.ankle>.43)
 })
}

test('duplicate refreshes during a diagonal sprint or reversal keep long.glb stationary',t=>{
 const {root,rig}=actor(baseHeight),w=new Walker({move:(_,delta)=>delta},0,0),ground=()=>0
 t.after(()=>rig.dispose())
 w.yaw=0
 let tick=0,rest=0,count=0,max=0
 const points=()=>['foot.L','foot.R','knee.L','knee.R','pelvis','head'].map(k=>rig.joints[k].getWorldPosition(new Vector3()))
 function paint(){
  root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
  rig.pose({time:tick/60,action:w.action,speed:w.speed,ground})
 }
 for(let f=0;f<360;f++){
  const prior=tick,previous=points()
  rest=presentSteps(rest+1/120,1/60,()=>{
   tick++
   w.step({forward:1,yaw:tick<=60?0:tick<=120?Math.PI/4:Math.PI,run:tick>60},1/60)
  },paint)
  paint()
  if(tick===prior&&tick>0){
   count++
   max=Math.max(max,...points().map((p,i)=>p.distanceTo(previous[i])))
  }
 }
 t.diagnostic(JSON.stringify({tick,count,max}))
 assert.equal(tick,180);assert.equal(count,179);assert.ok(max<1e-7)
})

test('the sprinter folds the trailing leg before swinging the knee through',t=>{
 for(const height of [1.55,baseHeight,1.98]){
  const {root,rig}=actor(height)
  try{
   const samples=sides.map(()=>[])
   const joint=k=>rig.joints[k].getWorldPosition(new Vector3()).sub(root.position).divideScalar(root.scale.y)
   for(let i=0;i<180;i++){
    root.position.z=5.4*i/60
    rig.pose({action:'run',speed:5.4,time:i/60})
    if(i<60)continue
    for(const [j,side] of sides.entries()){
     const f=rig.motion[side],t=(f.phase-f.stance)/(1-f.stance)
     if(f.planted||t<.2||t>.43)continue
     const ankle=joint('foot.'+side),knee=joint('knee.'+side)
     assert.ok(ankle.z<knee.z)
     samples[j].push(ankle.y)
    }
   }
   const peak=samples.map(a=>Math.max(...a))
   t.diagnostic(JSON.stringify({height,peak}))
   assert.ok(peak.every(v=>v>.53&&v<.63))
  }finally{rig.dispose()}
 }
})
