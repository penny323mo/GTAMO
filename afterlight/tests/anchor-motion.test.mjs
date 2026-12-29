import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'

const ground=()=>0
const sprint={run:true,forward:1}
function replay(hz,mode='T',height=baseHeight,physics){
 const {rig,root,controls}=actor(height)
 let tick=0,wall=Infinity,calls=0
 const p=new Walker({railAhead:()=>null,move(p,d){
  calls++
  if(physics)return physics.move(p,d)
  return {...d,z:Math.min(wall-p.z,d.z)}
 }},0,0)
 p.yaw=0
 rig.setLocomotion(mode)
 const position=k=>rig.joints[k].getWorldPosition(new Vector3())
 const step=(input={},draw=true)=>{
  p.step({groundResponse:'capture',anchor:mode==='T',...input},1/hz)
  assert.equal(calls,++tick)
  if(!draw)return
  root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw
  rig.pose({time:tick/hz,speed:p.speed,action:p.action,ground,groundTravel:p.travel})
  root.updateMatrixWorld(true)
  assert.deepEqual(root.position.toArray(),[p.x,p.y,p.z])
 }
 step()
 return {rig,p,step,controls,position,setWall:z=>{wall=z}}
}

function trace(hz,mode,kind,hold=1.4,sign=1){
 const {rig,p,step,position,controls}=replay(hz,mode)
 const pivot=kind==='pivot',reverse=kind==='reverse'
 const input=pivot||reverse?{yaw:sign*Math.PI,forward:1,run:reverse}:{}
 try{
  for(let i=0;i<Math.round(hz*hold);i++)step(pivot?{}:sprint)
  const start=p.z,held={},support=new Set()
  let hip=position('pelvis'),speed=0,rise=0,accel=0,drift=0,locks=0,gap=0,peak=0,depth=0
  let clock=-1,delta=0,travel=0,respond=Infinity,frames=0
  for(let i=0;i<hz*.8;i++){
   const prior=p.z
   step(input)
   if(i===0)assert.ok(pivot?p.z<prior:p.speed<5.4,'first input sample')
   if(p.z<prior&&respond===Infinity)respond=(i+1)/hz
   travel=Math.max(travel,p.z-start)
   const e=p.travel.anchor?.event
   if(e){
    assert.equal(e.kind,kind)
    assert.ok(e.phase>clock&&e.phase<=1)
    clock=e.phase;frames++
    assert.ok(Math.abs(e.achievedZ-(p.z-prior))<1e-8)
    assert.ok(Math.abs(e.requestZ-e.achievedZ)<1e-8)
    assert.ok(Math.abs(rig.capture.progress-e.progress)<1e-6)
    if(e.plant){
     const {side,x,z}=e.plant
     assert.equal(rig.capture.contact[side],1)
     assert.ok(Math.hypot(x-p.x,z-p.z)<.9)
     support.add(side)
    }
   }
   const next=position('pelvis'),v=(next.y-hip.y)*hz
   rise=Math.max(rise,Math.abs(v));depth=Math.max(depth,p.y+.96-next.y)
   if(i)accel=Math.max(accel,Math.abs(v-speed)*hz)
   speed=v;hip=next
   const t=(i+1)/hz
   let low=Infinity
   for(const s of ['L','R']){
    const sole=controls[s].outsole(),prev=held[s]
    const foot=position('foot.'+s)
    const locked=rig.motion[s].locked
    if(prev)peak=Math.max(peak,foot.distanceTo(prev.foot)*hz)
    if(locked&&prev?.origin){
     locks++
     for(let j=0;j<sole.length;j++)drift=Math.max(drift,sole[j].distanceTo(prev.origin[j]))
    }
    held[s]={foot,origin:locked?(prev?.origin??sole):undefined}
    for(const q of sole)low=Math.min(low,q.y)
   }
   assert.ok(low>-.003,'outsole underground '+low)
   if(pivot||reverse&&t>=.08&&t<=.2||kind==='stop'&&t>=.1)gap=Math.max(gap,low)
   if(i===Math.round(hz*.2)-1)delta=p.z-start
  }
  return {hz,mode,kind,sign,hold,frames,support:[...support],travel,respond,delta,depth,rise,accel,drift,locks,gap,peak,
   speed:p.speed,yaw:Math.abs(wrap(p.yaw-(kind==='stop'?0:Math.PI))),end:rig.capture.clip}
 }finally{rig.dispose()}
}
for(const hz of [30,60,120])for(const kind of ['stop','reverse','pivot']){
 test('T shares '+kind+' support and sweep on long.glb at '+hz+' Hz',t=>{
  const entries=[[1.4,1],[1.6,-1]]
  if(kind==='reverse')entries.push([1.25,-1],[1.85,1])
  for(const [hold,sign] of entries){
   const a=trace(hz,'N',kind,hold,sign),b=trace(hz,'T',kind,hold,sign)
   const info=JSON.stringify({a,b},(_,v)=>typeof v==='number'?+v.toFixed(5):v)
   t.diagnostic(info)
   assert.equal(a.frames,0)
   assert.ok(b.frames>=.20*hz&&b.support.length===2,info)
   assert.ok(b.drift<.001&&b.locks>.1*hz&&b.gap<.003,info)
   assert.ok(b.rise<3&&b.peak<16&&b.accel<300,info)
   assert.ok(b.yaw<.01,info)
   if(kind==='stop'){
    assert.ok(b.travel>.25&&b.travel<.64&&Math.abs(b.travel-a.travel)>.035,info)
    assert.equal(b.speed,0);assert.equal(b.end,'TevyIdle')
   }else{
    assert.ok(b.respond<=a.respond+1/hz&&Math.abs(b.speed-(kind==='pivot'?2.2:5.4))<1e-6,info)
   }
  }
 })
}
for(const hz of [30,60,120])test('T releases wall, redirect, jump and combat authority on the same sweep at '+hz+' Hz',()=>{
 for(const kind of ['wall','jump','combat','restart','redirect']){
  const {p,step,setWall,rig}=replay(hz)
  try{
   for(let i=0;i<1.4*hz;i++)step(sprint)
   const reverse=kind==='redirect'
   step(reverse?{...sprint,yaw:Math.PI}:{})
   const e=p.travel.anchor.event
   assert.equal(e.kind,reverse?'reverse':'stop')
   const before=p.z
   if(kind==='wall')setWall(before+.003)
   step(({wall:{},jump:{jump:true},combat:{groundResponse:'combat'},restart:sprint,redirect:{right:1,run:true}})[kind])
   assert.notEqual(p.travel.anchor?.event,e)
   assert.ok(e.cancelled)
   if(kind==='wall'){
    assert.equal(e.cancelled,'wall')
    assert.ok(e.requestZ>.003&&Math.abs(e.achievedZ-.003)<1e-7)
    setWall(Infinity);step()
    assert.ok(Math.abs(p.z-before-.003)<1e-6,'stored wall impulse')
   }
   if(kind==='jump')assert.equal(p.action,'jump')
   if(kind==='restart')assert.ok(p.z>before)
   if(kind==='redirect')assert.ok(p.x<0)
  }finally{rig.dispose()}
 }
})


test('T consumes a real Rapier wall hit before the next released sweep',async()=>{
 await Physics.init()
 for(const hz of [30,60,120]){
  const physics=new Physics(),{p,step,rig}=replay(hz,'T',baseHeight,physics)
  try{
   for(let i=0;i<1.4*hz;i++)step(sprint)
   step()
   const start=p.z,event=p.travel.anchor.event
   assert.equal(event.kind,'stop')
   const face=start+.31+.018+.052
   physics.replace([{x:0,z:face+.2,width:3,depth:.4,height:2,yaw:0}])
   for(let i=0;i<6&&!event.cancelled;i++)step()
   assert.equal(event.cancelled,'wall')
   assert.ok(event.achievedZ<event.requestZ&&p.z+.31<=face)
   assert.ok(p.z>start&&physics.isClear(p.x,p.y,p.z))
   const stopped=p.z
   physics.replace([]);step()
   assert.equal(p.z,stopped)
   step({...sprint,yaw:Math.PI})
   assert.ok(p.z<stopped)
  }finally{rig.dispose();physics.dispose()}
 }
})

test('T can run several sweeps per render, then yield to a fresh command',()=>{
 const {p,step,rig}=replay(60)
 try{
  for(let i=0;i<84;i++)step(sprint)
  step({},false);step({},false);step()
  const event=p.travel.anchor.event
  assert.equal(event.kind,'stop')
  assert.ok(Math.abs(rig.capture.progress-event.progress)<1e-6)
  assert.ok(Math.abs(event.age-.05)<1e-8)
  const prior=p.z
  step(sprint)
  assert.equal(event.cancelled,'input')
  assert.ok(p.z>prior)
  assert.notEqual(rig.capture.clip,'CMUStopRun')
 }finally{rig.dispose()}
})

for(const hz of [30,60,120])test('T gives up the clip without a one-frame hip jump at '+hz+' Hz',()=>{
 for(const kind of ['reverse','stop'])for(const command of ['release','side','combat','wall']){
  if(kind==='stop'&&command==='release'||kind==='reverse'&&command==='wall')continue
  const {rig,p,step,setWall,position}=replay(hz)
  try{
   for(let i=0;i<hz*1.4;i++)step(sprint)
   const turn=kind==='reverse'?{...sprint,yaw:Math.PI}:{}
   for(let i=0;i<Math.round(.15*hz);i++)step(turn)
   const event=p.travel.anchor.event
   assert.equal(event.kind,kind)
   if(command==='wall')setWall(p.z+.0005)
   let hip=position('pelvis'),peak=0
   for(let i=0;i<Math.ceil(.16*hz);i++){
    step(({side:{right:1},combat:{groundResponse:'combat'},wall:{},release:{}})[command])
    if(!i){
     assert.ok(event.cancelled)
     assert.notEqual(rig.capture.clip,kind==='reverse'?'C16':'CMUStopRun')
    }
    const next=position('pelvis')
    peak=Math.max(peak,Math.abs(next.y-hip.y)*hz)
    hip=next
   }
   assert.ok(peak<3,JSON.stringify({kind,command,hz,peak}))
  }finally{rig.dispose()}
 }
})

test('an opposite sprint cuts short a loaded brake without dropping back onto an unpaired turn',()=>{
 for(const hz of [30,60,120]){
  const {rig,p,step,position}=replay(hz)
  try{
   for(let i=0;i<hz*1.4;i++)step(sprint)
   for(let i=0;i<hz*.1;i++)step()
   const brake=p.travel.anchor.event
   let hip=position('pelvis'),peak=0
   for(let i=0;i<Math.ceil(hz*.25);i++){
    step({...sprint,yaw:Math.PI})
    if(!i){
     assert.equal(brake.cancelled,'input')
     assert.equal(p.travel.anchor.event?.kind,'reverse')
    }
    const next=position('pelvis')
    peak=Math.max(peak,Math.abs(next.y-hip.y)*hz)
    hip=next
   }
   assert.ok(peak<3,JSON.stringify({hz,peak}))
  }finally{rig.dispose()}
 }
})
