import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'

const ground=()=>0
const keys=['pelvis','spine','ribs','chest','neck','head',...['L','R'].flatMap(s=>['thigh','knee','foot','toes','clavicle','shoulder','elbow','hand'].map(k=>k+'.'+s))]
const snapshot=a=>keys.map(k=>a.rig.joints[k].getWorldQuaternion(new Quaternion()))
test('D changes both gait cycles while keeping the selected character and the other three routes',()=>{
 const a=actor(baseHeight)
 try{
  const root=a.root,initial=snapshot(a),state={time:1,speed:5.4,action:'run',phase:.265}
  for(const mode of ['A','B','C','D']){
   a.rig.setLocomotion(mode)
   a.rig.pose(state)
   assert.equal(a.rig.capture.mode,mode)
   assert.equal(a.rig.root,root)
  }
  for(const [action,clip,speed]of [['walk','GrabWalk',2.2],['run','GrabRun',5.4],['idle','TevyIdle',0]]){
   a.rig.pose({...state,action,speed})
   const cap=a.rig.capture
   assert.equal(cap.clip,clip)
   const final=snapshot(a)
   for(const [i,k] of keys.entries())assert.ok(final[i].angleTo(cap.target[k].clone().multiply(initial[i]))<.00005,k)
  }
  a.rig.setLocomotion('A')
  assert.throws(()=>a.rig.setLocomotion('unknown'))
 }finally{a.rig.dispose()}
})

for(const action of ['walk','run'])test('D keeps the real skinned footwear on the street during '+action,()=>{
 const speed=action==='walk'?2.2:5.4
 for(const height of [1.55,baseHeight,1.98]){
  const a=actor(height),prior={},hz=60
  let low=Infinity,overlap=0,slip=0,free=0,footSpeed=0
  try{
   a.rig.setLocomotion('D')
   const bind=snapshot(a)
   for(let i=0;i<hz*2;i++){
    a.root.position.z+=speed/hz
    a.rig.pose({time:i/hz,action,speed,ground})
    a.root.updateMatrixWorld(true)
    for(const side of ['L','R']){
     const sole=a.controls[side].outsole(),f=a.rig.motion[side],locked=f.planted&&f.locked
     const leg='thigh.'+side,foot=a.rig.joints['foot.'+side].getWorldPosition(new Vector3()).sub(a.root.position)
     const before=prior[side]
     if(i>=18){
      for(const p of sole)low=Math.min(low,p.y)
      if(locked&&before.locked){
       overlap++
       for(let j=0;j<sole.length;j++)slip=Math.max(slip,before.sole[j].distanceTo(sole[j]))
      }
      if(!locked&&a.rig.joints[leg].getWorldQuaternion(new Quaternion()).angleTo(a.rig.capture.target[leg].clone().multiply(bind[keys.indexOf(leg)]))<.0001)free++
      footSpeed=Math.max(footSpeed,foot.distanceTo(before.foot)*hz)
     }
     prior[side]={foot,sole,locked}
    }
   }
   assert.ok(low>-.003&&overlap>10&&slip<.001&&free>6&&footSpeed<15,JSON.stringify({height,action,low,overlap,slip,free,footSpeed}))
  }finally{a.rig.dispose()}
 }
})


test('D carries an airborne shoe into a stop and out of a hard pivot without snapping',async()=>{
 const {Walker}=await import('../src/sim/walk.ts')
 for(const [turn,ready] of [[0,false],[90,false],[-90,false],[0,true]]){
  const a=actor(baseHeight),w=new Walker({move:(_,d)=>d},0,0)
  w.yaw=0;a.rig.setLocomotion('D')
  const last={},peak={knee:0,foot:0}
  try{
   for(let i=0;i<135;i++){
    const speed=ready?(i<90?5.4:0):turn?5.4:i>=15&&i<61?2.2:0
    w.step({groundResponse:'direct',yaw:i<90?0:turn*Math.PI/180,forward:speed?1:0,run:speed>2.2},1/60)
    a.root.position.set(w.x,w.y,w.z);a.root.rotation.y=w.yaw
    a.rig.pose({time:i/60,action:w.action,speed:w.speed,ground,ready:ready&&i>=90})
    a.root.updateMatrixWorld(true)
    for(const side of ['L','R'])for(const k of ['knee','foot']){
     const id=k+'.'+side,p=a.rig.joints[id].getWorldPosition(new Vector3()).sub(a.root.position).applyQuaternion(a.root.quaternion.clone().invert())
     if(i>=(turn?90:15))peak[k]=Math.max(peak[k],p.distanceTo(last[id]))
     last[id]=p
    }
   }
   assert.ok(peak.foot<.23&&peak.knee<.175,JSON.stringify({turn,ready,peak}))
  }finally{a.rig.dispose()}
 }
})

test('D exports both authored hip sockets without changing the live actor',()=>{
 const a=actor(baseHeight)
 try{
  const {rig}=a
  rig.setLocomotion('D')
  const hips=['thigh.L','thigh.R'].map(k=>rig.joints[k])
  const bind=hips.map(j=>j.position.clone())
  const clip=rig.clip('walk',2.2,60)
  for(const [i,hip]of hips.entries())assert.ok(hip.position.equals(bind[i]))
  rig.pose({action:'walk',speed:2.2,time:0,phase:0})
  for(const [i,hip]of hips.entries()){
   const t=clip.tracks.find(v=>v.name===hip.uuid+'.position')
   assert.ok(t,'D hip translation track')
   assert.ok(hip.position.distanceTo(bind[i])>.001)
   assert.ok(hip.position.distanceTo(new Vector3().fromArray(t.values))<.00001)
  }
  rig.setLocomotion('A')
  rig.pose({action:'walk',speed:2.2,time:0,phase:0})
  for(const [i,hip]of hips.entries())assert.ok(hip.position.equals(bind[i]))
 }finally{a.rig.dispose()}
})

test('D rolls off a planted toe during a turn before giving the shoe back to the authored take',async()=>{
 const {Walker}=await import('../src/sim/walk.ts')
 for(const [height,hz,speed,turnAt,stopAt]of [[1.55,120,1.4,156,Infinity],[1.98,30,5.4,32,34]]){
  const {root,rig,controls}=actor(height),walker=new Walker({move:(_,d)=>d},0,0),last={}
  walker.yaw=0
  rig.setLocomotion('D')
  let slip=0,samples=0
  try{
   for(let i=-15;i<turnAt+Math.ceil(hz*.95);i++){
    const run=speed>2.2
    walker.step({groundResponse:'combat',forward:i<0||i>=stopAt?0:speed/(run?5.4:2.2),run,yaw:i<turnAt?0:Math.PI/2},1/hz)
    root.position.set(walker.x,walker.y,walker.z);root.rotation.y=walker.yaw
    rig.pose({time:(i+15)/hz,speed:walker.speed,action:walker.action,ground})
    if(i<turnAt-1)continue
    root.updateMatrixWorld(true)
    for(const s of ['L','R']){
     const pts=controls[s].outsole()
     let move=Infinity
     for(const [j,p]of pts.entries()){
      const q=last[s]?.[j]
      if(p.y<.012&&q?.y<.012)move=Math.min(move,Math.hypot(p.x-q.x,p.z-q.z))
     }
     if(Number.isFinite(move)){samples++;slip=Math.max(slip,move)}
     last[s]=pts
    }
   }
   assert.ok(samples>10&&slip<Math.min(.012,.015*60/hz),JSON.stringify({height,hz,slip,samples}))
  }finally{rig.dispose()}
 }
})

test('D keeps the mirrored B18 jump and resumes the authored cycle after the landing',()=>{
 const {rig,root}=actor(baseHeight)
 rig.setLocomotion('D')
 let leap=0
 try{
  for(let i=-10;i<=90;i++){
   const t=i/60,y=Math.max(0,5.7*t-7.9*t*t)
   root.position.set(0,y,t*2.2)
   rig.pose({action:y>0?'jump':'walk',speed:2.2,ground,time:t+1,phase:y>0?t*15.8/11.4:undefined})
   if(y>.4&&rig.capture.clip==='B18'&&rig.capture.influence>.95)leap++
  }
  assert.ok(leap>12,String(leap))
  assert.equal(rig.capture.clip,'GrabWalk')
 }finally{rig.dispose()}
})
