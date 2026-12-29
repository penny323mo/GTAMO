import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'

const ground=()=>0,keys=['pelvis','spine','ribs','chest','neck','head',...['L','R'].flatMap(s=>['thigh','knee','foot','toes','clavicle','shoulder','elbow','hand'].map(j=>j+'.'+s))]
function tick(a,time,speed,yaw=0,options={}){
 const dt=1/60
 a.root.position.x+=dt*speed*Math.sin(yaw)
 a.root.position.z+=dt*speed*Math.cos(yaw)
 a.root.rotation.y=yaw
 const action=speed>2.2?'run':speed?'walk':'idle'
 a.rig.pose({action,speed,time,ground,...options})
 a.root.updateMatrixWorld(true)
}
const snapshot=a=>keys.map(k=>a.rig.joints[k].getWorldQuaternion(new Quaternion()))

test('A, B and C really switch the loaded skeleton on the same tick and keep the actor root',()=>{
 const a=actor(baseHeight)
 try{
  assert.equal(typeof a.rig.setLocomotion,'function')
  assert.equal(a.rig.capture.mode,'A')
  assert.throws(()=>a.rig.setLocomotion('bad'))
  const pose=()=>a.rig.pose({time:.3,speed:5.4,action:'run',phase:.18})
  pose()
  const before=snapshot(a),root=a.root.matrixWorld.clone()
  a.rig.setLocomotion('B');pose()
  const full=snapshot(a)
  assert.ok(full.filter((q,i)=>q.angleTo(before[i])>.035).length>=14)
  a.rig.setLocomotion('C');pose()
  const hybrid=snapshot(a)
  assert.ok(hybrid.some((q,i)=>q.angleTo(full[i])>.035))
  assert.ok(a.root.matrixWorld.equals(root))
  a.rig.setLocomotion('A');pose()
  assert.ok(snapshot(a).every((q,i)=>q.angleTo(before[i])<1e-5))
 }finally{a.rig.dispose()}
})

for(const action of ['walk','run'])test('B transfers each measured chain through bind-space to the final '+action+' bones',()=>{
 const a=actor(baseHeight),speed=action==='walk'?2.2:5.4
 try{
  a.rig.setLocomotion('B')
  const bind=snapshot(a),first=[]
  for(let i=0;i<=48;i++){
   a.rig.pose({action,speed,time:i/60,phase:i/48})
   const final=snapshot(a)
   const cap=a.rig.capture
   assert.equal(cap.clip,action==='walk'?'B3':'C3')
   for(let j=0;j<keys.length;j++){
    const k=keys[j],expected=cap.target[k].clone().multiply(bind[j])
    assert.ok(expected.angleTo(final[j])<.00005,k+' failed at '+i)
    if(!i)first.push(final[j])
    if(i===48)assert.ok(final[j].angleTo(first[j])<.00005,'seam '+k)
   }
  }
 }finally{a.rig.dispose()}
})

for(const hz of [30,60,120])for(const height of [1.55,baseHeight,1.98])test('C preserves free legs and final trainer contacts at '+height+' m, '+hz+' Hz',()=>{
 for(const speed of [1.4,2.2,3.6,5.4]){
  const a=actor(height),prior={},bind=snapshot(a)
  let overlap=0,lock=0,full=0,low=0
  try{
   a.rig.setLocomotion('C')
   for(let i=0;i<hz*1.55;i++){
    a.root.position.z+=speed/hz
    a.rig.pose({time:i/hz,speed,action:speed>2.2?'run':'walk',ground})
    a.root.updateMatrixWorld(true)
    for(const s of ['L','R']){
     const f=a.rig.motion[s],sole=a.controls[s].outsole()
     const old=prior[s],fixed=f.locked&&f.planted
     if(i>hz*.4){
      for(const p of sole)low=Math.min(low,p.y)
      if(fixed&&old?.fixed){
       overlap++
       for(let k=0;k<sole.length;k++)lock=Math.max(lock,sole[k].distanceTo(old.sole[k]))
      }
      if(!fixed){
       const k='thigh.'+s,q=a.rig.capture.target[k].clone().multiply(bind[keys.indexOf(k)])
       const actual=a.rig.joints[k].getWorldQuaternion(new Quaternion())
       if(q.angleTo(actual)<.0001)full++
      }
     }
     prior[s]={fixed,sole}
    }
   }
   assert.ok(overlap>=hz*.18&&lock<.001&&low>-.003&&full>hz*.06,JSON.stringify({speed,hz,height,overlap,lock,low,full}))
  }finally{a.rig.dispose()}
 }
})

test('authored starts, stops, pace changes, turns and run-to-ready are reached through normal pose inputs',()=>{
 const seen=new Set()
 for(const speeds of [[0,1.4,0],[0,5.4,0],[1.4,5.4,1.4],[5.4,0]]){
  const a=actor(baseHeight)
  try{
   a.rig.setLocomotion('B')
   let i=0
   for(const s of speeds)for(let n=0;n<75;n++){
    tick(a,i++/60,s,0,{ready:speeds.length===2&&!s})
    seen.add(a.rig.capture.clip)
   }
  }finally{a.rig.dispose()}
 }
 for(const speed of [2.2,5.4])for(const d of [90,-90,180,-180]){
  const a=actor(baseHeight)
  try{
   a.rig.setLocomotion('B')
   for(let i=0;i<123;i++){
    const yaw=Math.sign(d)*Math.min(Math.max(0,i-60)*.26,Math.abs(d)*Math.PI/180)
    tick(a,i/60,speed,yaw)
    seen.add(a.rig.capture.clip)
   }
  }finally{a.rig.dispose()}
 }
 for(const k of ['B1','B2','B3','B9','B12','B15','C1','C2','C3','C4','C5','C11','C14','C16','D3'])assert.ok(seen.has(k),'missing '+k+' in '+[...seen])
})

for(const mode of ['B','C'])test(mode+' changes clips without snapping the head, wrists or knees',()=>{
 for(const speeds of [[0,5.4,0],[1.4,5.4,1.4],[0,2.2,0]]){
  const a=actor(baseHeight)
  try{
   a.rig.setLocomotion(mode)
   const joints=['head','hand.L','hand.R','knee.L','knee.R'],previous={},peak=Object.fromEntries(joints.map(k=>[k,0]))
   let i=0
   for(const speed of speeds)for(let j=0;j<52;j++){
    tick(a,i++/60,speed)
    for(const key of joints){
     const p=a.rig.joints[key].getWorldPosition(new Vector3()).sub(a.root.position)
     if(previous[key])peak[key]=Math.max(peak[key],p.distanceTo(previous[key]))
     previous[key]=p
    }
   }
   assert.ok(peak.head<.08&&Math.max(peak['hand.L'],peak['hand.R'])<.145&&Math.max(peak['knee.L'],peak['knee.R'])<.175,
     JSON.stringify({mode,speeds,peak}))
  }finally{a.rig.dispose()}
 }
})
