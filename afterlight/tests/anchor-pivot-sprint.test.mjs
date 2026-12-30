import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Walker,wrap} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const ground=()=>0
const radius=.34/.345
const back={forward:-radius,yaw:Math.PI/2}
function fixture(hz,mode='T',height=baseHeight,angle=Math.PI/2,startTime=3.55){
 const {rig,root,controls}=actor(height)
 let calls=0,tick=0,wall=-Infinity
 const p=new Walker({move(p,d){
  calls++
  return {...d,x:Math.max(d.x,wall-p.x)}
 },railAhead:()=>null},angle?31.3316:0,angle?-10.56:0)
 p.yaw=angle;rig.setLocomotion(mode)
 const point=k=>rig.joints[k].getWorldPosition(new Vector3())
 const step=(input={})=>{
  p.step({anchor:mode==='T',groundResponse:'capture',...input},1/hz)
  assert.equal(calls,++tick)
  root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
  rig.pose({time:startTime+(tick-1)/hz,action:p.action,speed:p.speed,groundTravel:p.travel,ground})
  root.updateMatrixWorld(true)
  assert.deepEqual(root.position.toArray(),[p.x,p.y,p.z])
 }
 step()
 return {p,rig,controls,step,point,block:()=>{wall=p.x-.001}}
}

// The street 'brake' turn has two separate touches. The pad is 43.52 px
// from centre with a .345*128 radius. The second finger presses ShiftLeft
// after two 60 Hz sweeps. Hold the camera and change only the run button.
function turn(hz,lead,mode='T',sign=1,strength=radius,height=baseHeight){
 const {rig,p,controls,point,step}=fixture(hz,mode,height,sign*Math.PI/2)
 const stick={forward:-sign*strength,yaw:Math.PI/2}
 const start=p.x
 const prior={},sides=[]
 let hip=point('pelvis'),peak=0,ankle=0,drift=0,locked=0,firstRun=Infinity,full=Infinity
 let highest=0,phase=0,pivotTicks=0,flight=0,seenSprint=false,exit=0,runTime=0
 let pushed=false,toeOff=false
 try{
  for(let i=0;i<hz*.9;i++){
   const event=p.travel.anchor?.event,prev=p.x,before=p.yaw
   const run=i>=lead
   step({...stick,run})
   assert.ok(Math.abs(wrap(p.yaw-before))*hz<=16.301)
   const t=(i+1)/hz,e=p.travel.anchor?.event
   if(mode==='T'&&i===lead){
    assert.equal(e?.kind,'pivot','sprint dropped the standing turn')
    if(lead)assert.equal(e,event,'sprint restarted the clock')
   }
   if(mode==='T'&&e&&e.phase<1){
    assert.equal(rig.capture.clip,'CMUPivot')
    assert.ok(e.phase>phase,'clock reversed')
    assert.ok(Math.abs(e.progress-rig.capture.progress)<1e-6)
    assert.ok(Math.abs(e.achievedX-(p.x-prev))<1e-7)
    phase=e.phase;pivotTicks++
    const {L,R}=rig.capture.contact
    if(L!==R){
     const stance=L?'L':'R'
     if(sides.at(-1)!==stance)sides.push(stance)
    }
   }
   if(e&&e.phase===1){
    assert.equal(p.travel.pivoting,false)
    assert.notEqual(rig.capture.clip,'CMUPivot')
   }
   if(run&&p.speed>=3&&firstRun===Infinity)firstRun=t-lead/hz
   if(run&&p.speed>=strength*5.4*.95&&full===Infinity)full=t-lead/hz
   if(i===Math.round(hz*.2)-1)exit=Math.abs(p.x-start)
   if(run&&e&&p.action==='run')runTime+=1/hz
   if(p.speed>0)assert.ok((prev-p.x)*sign>0,'sweep moved away from input')
   highest=Math.max(highest,p.speed)
   const next=point('pelvis')
   peak=Math.max(peak,Math.abs(next.y-hip.y)*hz);hip=next
   let low=Infinity
   for(const side of ['L','R']){
    const foot=point('foot.'+side),sole=controls[side].outsole(),lock=rig.motion[side].locked,old=prior[side]
    if(e&&rig.capture.pivot.frame>=452&&side===(rig.capture.pivot.mirror?'R':'L')){
     if(lock)pushed=true
     if(pushed&&Math.min(...sole.map(q=>q.y))>.012)toeOff=true
    }
    if(old)ankle=Math.max(ankle,foot.distanceTo(old.foot)*hz)
    if(lock&&old?.base){
     locked++
     for(let j=0;j<sole.length;j++)drift=Math.max(drift,sole[j].distanceTo(old.base[j]))
    }
    prior[side]={foot,base:lock?(old?.base??sole):undefined}
    for(const q of sole)low=Math.min(low,q.y)
   }
   assert.ok(low>-.003,'penetration '+low)
   if(low>.012&&t<.215)flight++
   if(rig.capture.clip.startsWith('CMUSprint'))seenSprint=true
  }
  return {hz,lead,mode,sign,peak,ankle,drift,locked,flight,firstRun,full,exit,runTime,pivotTicks,sides:sides.join(''),
    highest,seenSprint,yaw:Math.abs(wrap(p.yaw+sign*Math.PI/2)),toeOff}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120])for(const delay of [0,2/60,.1]){
 test('T turns through sprint promotion at '+hz+' Hz, pad lead '+delay+' s',t=>{
  const lead=Math.round(hz*delay)
  for(const sign of [1,-1]){
   const s=turn(hz,lead,'T',sign)
   const info=JSON.stringify(s,(_,v)=>typeof v==='number'?+v.toFixed(5):v)
   t.diagnostic(info)
   assert.ok(s.pivotTicks>=.24*hz&&s.sides.length>=2&&s.runTime>0&&s.toeOff,info)
   assert.ok(s.firstRun<=.25&&s.full<.39&&s.exit>.13,info)
   assert.ok(s.seenSprint&&s.yaw<.01&&Math.abs(s.highest-radius*5.4)<1e-6,info)
   // T is an experiment outside the release. Its peak is 3.12 with the runner's torso.
   assert.ok(s.peak<3.2&&s.ankle<16&&s.drift<.001&&s.locked>.1*hz&&s.flight===0,info)
  }
 })
}

test('100 ms promotion after a long idle does not drop the pelvis in one tick',t=>{
 const hz=60,{rig,step,point}=fixture(hz,'T',baseHeight,0,1/hz)
 try{
  for(let i=0;i<1.4*hz;i++)step()
  for(let i=0;i<.1*hz;i++)step({forward:1,yaw:Math.PI})
  let y=point('pelvis').y,peak=0
  for(let i=0;i<.25*hz;i++){
   step({forward:1,yaw:Math.PI,run:true})
   const next=point('pelvis').y
   peak=Math.max(peak,Math.abs(y-next)*hz);y=next
  }
  t.diagnostic('vertical hip peak '+peak.toFixed(3)+' m/s')
  assert.ok(peak<3)
 }finally{rig.dispose()}
})

test('a late sprint finishes acceleration without restarting the stride',()=>{
 for(const hz of [30,60,120]){
  const s=turn(hz,.3*hz)
  assert.ok(s.peak<3&&s.ankle<16&&s.full<=.31)
 }
})

test('a quarter turn keeps the ordinary recorded launch with either finger order',()=>{
 for(const lead of [0,2]){
  const {rig,p,step}=fixture(60),n=fixture(60,'N')
  try{
   for(let i=0;i<40;i++){
    const input={yaw:0,forward:radius,run:i>=lead}
    step(input);n.step(input)
    assert.equal(p.travel.anchor?.event,undefined)
    assert.deepEqual([p.x,p.z,p.speed,p.yaw,rig.capture.clip],[n.p.x,n.p.z,n.p.speed,n.p.yaw,n.rig.capture.clip])
   }
  }finally{rig.dispose();n.rig.dispose()}
 }
})

test('a fast release or cut can inherit the outgoing stance before the turn ends',()=>{
 for(const hz of [30,60,120])for(const kind of ['stop','reverse','walk']){
  const {rig,p,step}=fixture(hz)
  try{
   for(let i=0;i<.30*hz;i++)step({...back,run:true})
   const pivot=p.travel.anchor?.event
   assert.ok(pivot?.pivotSprint&&p.speed>3.7)
   step(kind==='stop'?{}:kind==='reverse'?{...back,forward:radius,run:true}:back)
   assert.equal(pivot.cancelled,'input')
   assert.equal(p.travel.anchor?.event?.kind,kind==='walk'?undefined:kind)
   assert.equal(rig.capture.pivot.active,false)
  }finally{rig.dispose()}
 }
})

test('redirect, wall, release, guard and jump still cancel a promoted pivot on their first sweep',()=>{
 for(const hz of [30,60,120])for(const kind of ['redirect','wall','release','guard','jump']){
  const {rig,p,step,block}=fixture(hz)
  try{
   step(back)
   for(let i=0;i<Math.round(.10*hz);i++)step({...back,run:true})
   const e=p.travel.anchor?.event,x=p.x,z=p.z
   assert.equal(e?.kind,'pivot')
   if(kind==='wall')block()
   const run={...back,run:true}
   step(({redirect:{forward:1,run:true},wall:run,release:{},guard:{groundResponse:'combat'},jump:{...run,jump:true}})[kind])
   assert.notEqual(p.travel.anchor?.event,e)
   assert.ok(e.cancelled)
   assert.equal(rig.capture.pivot.active,false)
   if(kind==='jump')assert.equal(rig.capture.influence,0)
   else assert.notEqual(rig.capture.clip,'CMUPivot',kind+' at '+hz)
   if(kind==='wall')assert.ok(e.cancelled==='wall'&&p.x>=x-.0010001)
   if(kind==='redirect')assert.ok(p.z>z)
   if(kind==='jump')assert.equal(p.action,'jump')
  }finally{rig.dispose()}
 }
})
