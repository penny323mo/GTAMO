import assert from 'node:assert/strict'
import test from 'node:test'
import {Group,Vector3} from 'three'
import {gaitCadence} from '../src/actors/locomotion.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const sides=['L','R']
const ramp=(x,z)=>.743+.105*z-.037*x
for(const h of [1.55,1.98])for(const early of [false,true]){
 test(h+' m applied '+(early?'before':'after')+' binding locks the actual heel, midsole and toe on a tight ramp bend',()=>{
  const {root,rig,controls}=actor(h,early),held={}
  let drift=0,offset=0,terrain=0,support=0,bottom=0
  const hz=60
  for(let i=0;i<=3*hz;i++){
   const yaw=3.82*i/hz,v=2.2,r=v/3.82,x=r*(1-Math.cos(yaw)),z=r*Math.sin(yaw)
   root.position.set(x,ramp(x,z),z)
   root.rotation.y=yaw
   rig.pose({action:'walk',time:i/hz,speed:v,ground:ramp})
   root.updateMatrixWorld(true)
   for(const side of sides){
    const shoe=controls[side],foot=rig.motion[side]
    if(!foot.planted){held[side]=undefined;continue}
    support++
    assert.ok(shoe.n>100)
    const marks=shoe.contact()
    held[side]??=marks.map(p=>p.clone())
    marks.forEach((p,j)=>drift=Math.max(drift,p.distanceTo(held[side][j])))
    offset=Math.max(offset,shoe.sole().distanceTo(foot.anchor))
    for(const z of [-.061,0,.181]){
     const p=shoe.sole(z)
     terrain=Math.max(terrain,Math.abs(p.y-ramp(p.x,p.z)))
    }
    if(i%4===0)bottom=Math.max(bottom,Math.abs(Math.min(...shoe.outsole().map(p=>p.y-ramp(p.x,p.z)))))
   }
  }
  assert.ok(support>hz*2.4,'insufficient contact frames '+support)
  assert.ok(drift<.006,'actual skinned sole drift '+drift)
  assert.ok(terrain<.003 && bottom<.003,'ramp tangent and actual outsole residual '+[terrain,bottom])
  assert.ok(offset<.003,'anchor disagrees with the world-space footprint '+offset)
  rig.dispose()
 })
}
test('combined world size enters cadence, clip time and travelled step length exactly once',()=>{
 for(const h of [1.55,1.68,baseHeight,1.92,1.98]){
  const {root,rig}=actor(h)
  const parent=new Group()
  parent.scale.setScalar(1.032)
  parent.add(root)
  root.scale.divideScalar(1.032)
  const k=h/baseHeight
  for(const [action,v] of [['walk',2.2],['run',5.4]]){
   rig.reset()
   rig.pose({action,speed:v,time:0})
   const cadence=gaitCadence(action,v)/k
   assert.ok(Math.abs(rig.motion.cadence-cadence)<1e-6,'cadence at '+h+' m '+rig.motion.cadence+' expected '+cadence)
   assert.ok(Math.abs(rig.motion.stepLength-v/(2*cadence))<1e-6)
   const clip=rig.clip(action,v,60)
   assert.ok(Math.abs(clip.duration*cadence-1)<1e-6,'loop duration disagrees with the live clock')
   assert.ok(clip.tracks.every(t=>Math.abs(t.times.at(-1)-clip.duration)<1e-6))
   root.position.z=.05
   rig.pose({action,speed:v,time:.05})
   assert.ok(Math.abs(rig.motion.phase-cadence*.05)<1e-6)
  }
  rig.dispose()
 }
})
test('an uphill stop holds the loaded shoe until the gather step instead of adding the grade twice',()=>{
 const {root,rig,controls}=actor(baseHeight)
 let peak=0,holds=0
 for(const sign of [-1,1]){
  const ground=(x,z)=>.5+sign*.104*z+.025*x
  for(let j=0;j<20;j++){
   rig.reset()
   root.position.set(.28,ground(.28,.19),.19)
   const t=(j+.15)/(20*gaitCadence('walk',2.2))
   rig.pose({time:t,speed:2.2,action:'walk',ground})
   const sidesDown=sides.filter(s=>rig.motion[s].planted)
   const prior=sidesDown.map(s=>controls[s].sole())
   rig.pose({time:t+1/120,speed:0,action:'idle',ground})
   for(const [i,s] of sidesDown.entries()){
    holds++
    peak=Math.max(peak,prior[i].distanceTo(controls[s].sole()))
   }
  }
 }
 assert.ok(holds>=36)
 assert.ok(peak<.003,'planted shoe jumped on first stop frame '+peak)
})
test('changing height during a plant preserves the world footprint, gait phase, identical redraw and clean seek',()=>{
 const {root,rig,controls}=actor(1.55)
 const ground=(x,z)=>.12+.04*z-.025*x
 let priorPhase=0,priorCadence=0,priorPoint,priorLocked,steps=0,maxSlide=0
 for(let i=0;i<121;i++){
  const h=1.55+.43*(i/120),z=i/120*5.4
  root.position.set(0,ground(0,z),z)
  root.scale.setScalar(h/baseHeight)
  const state={time:100+i/120,speed:5.4,action:'run',ground}
  rig.pose(state)
  const point=controls.L.sole(),phase=rig.motion.phase,cadence=gaitCadence('run',5.4)*baseHeight/h
  const locked=rig.motion.L.planted
  if(i>0){
    const expected=(priorPhase+(cadence+priorCadence)/240)%1
    assert.ok(Math.abs(expected-phase)<1e-7,'phase jump '+[expected,phase])
    if(locked && priorLocked){maxSlide=Math.max(maxSlide,priorPoint.distanceTo(point));steps++}
  }
  rig.pose(state)
  assert.ok(point.distanceTo(controls.L.sole())<1e-7,'a repeated draw advanced the foot')
  assert.equal(rig.motion.phase,phase)
  priorPoint=point;priorCadence=cadence;priorPhase=phase;priorLocked=locked
 }
 assert.ok(steps>20 && maxSlide<.006,'height slider foot slip '+[steps,maxSlide])
 rig.pose({time:1,action:'idle',speed:0,ground})
 const anchor=controls.L.sole()
 assert.ok(Math.abs(anchor.y-ground(anchor.x,anchor.z))<.003)
 root.position.set(20,ground(20,-18),-18)
 rig.pose({time:8,action:'walk',speed:2.2,ground})
 assert.ok(root.position.distanceTo(controls.L.sole())<.62,'teleport kept an old anchor')
 assert.ok(new Vector3().fromArray(rig.motion.L.anchor.toArray()).toArray().every(Number.isFinite))
})
test('a second render of the same physics tick cannot advance the recovery leg during a 180-degree reversal',()=>{
 let peak=0,count=0
 for(const height of [1.55,1.98])for(const hz of [30,60,120]){
  const {root,rig}=actor(height)
  const ground=(x,z)=>.105*z+.03*x
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  let vx=0,vz=0,x=0,z=0,yaw=0
  for(let i=0;i<4*hz;i++){
   const time=i/hz,angle=time<1.51?0:Math.PI,v=time<.3||time>=3.15?0:5.4
   if(v)yaw+=wrap(angle-yaw)*(1-Math.exp(-18/hz))
   const approach=n=>Math.min(26/hz,Math.max(-26/hz,n))
   vx+=approach(Math.sin(angle)*v-vx);vz+=approach(Math.cos(angle)*v-vz)
   x+=vx/hz;z+=vz/hz
   const speed=Math.hypot(vx,vz)
   const state={time,action:speed>3?'run':speed>.1?'walk':'idle',speed,ground}
   root.position.set(x,ground(x,z),z);root.rotation.y=yaw
   rig.pose(state)
   const points=()=>Object.values(rig.joints).map(j=>j.getWorldPosition(new Vector3()))
   const first=points()
   rig.pose({...state})
   points().forEach((p,k)=>{peak=Math.max(peak,p.distanceTo(first[k]));count++})
  }
  rig.dispose()
 }
 assert.ok(count>30000)
 assert.ok(peak<1e-6,'joint moved on duplicate draw '+peak)
})
