import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import test from 'node:test'
import {Quaternion,Vector3} from 'three'
import {authorParents} from '../src/actors/author-takes.ts'
import {captureJoints} from '../src/actors/player-takes.ts'
import {pivotTakes,pivotHeading,pivotContacts} from '../src/actors/pivot-takes.ts'
import {Walker,wrap} from '../src/sim/walk.ts'
import {actor,baseHeight} from './height-fixture.mjs'

const up=new Vector3(0,1,0),rad=Math.PI/180,ground=()=>0
const bytes=Buffer.from(pivotTakes.CMUPivot.data,'base64')
const sides=['L','R']
function fixture(hz,height=baseHeight,mode='P'){
 const {rig,root,controls}=actor(height)
 const w=new Walker({move:(_,d)=>d},0,0)
 w.yaw=0;rig.setLocomotion(mode)
 const pos=k=>rig.joints[k].getWorldPosition(new Vector3())
 const rotation=k=>rig.joints[k].getWorldQuaternion(new Quaternion()).normalize()
 const inverse=Object.fromEntries(captureJoints.map(k=>[k,rotation(k).invert()]))
 const shown=k=>rotation(k).multiply(inverse[k])
 const yaw=k=>{
  const p=new Vector3(0,0,1).applyQuaternion(shown(k))
  return Math.atan2(p.x,p.z)
 }
 let tick=0
 const step=({ready=false,reacting=ready,...input}={})=>{
  w.step({groundResponse:ready?'combat':'capture',pivot:true,...input},1/hz)
  root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
  const before=[w.x,w.y,w.z,w.yaw,w.speed,w.travel.clip,w.travel.phase,w.travel.pivoting]
  rig.pose({time:tick++/hz,action:w.action,speed:w.speed,ground,groundTravel:w.travel,ready,reacting})
  root.updateMatrixWorld(true)
  assert.deepEqual([w.x,w.y,w.z,w.yaw,w.speed,w.travel.clip,w.travel.phase,w.travel.pivoting],before)
  assert.deepEqual(root.position.toArray(),before.slice(0,3))
  assert.equal(root.rotation.y,w.yaw)
  return rig.capture.clip
 }
 return {rig,w,pos,shown,yaw,step,controls}
}

test('P plays the pinned CMU 143_32 keys on the exported skeleton in both directions',()=>{
 assert.equal(bytes.length,83*(3+4*captureJoints.length)*2)
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'00bdda07058b0003210d71218033a85eabfe1e5bf2ae290a7047b9a72249bfad')
 assert.equal(createHash('sha256').update(JSON.stringify([pivotHeading,pivotContacts])).digest('hex'),
  '095535e8c8645af47a9ca3c14f8998ffe937b8c04bcb83f35b316efeb0662d83')
 // One render per baked key. Compose local samples independently and check
 // the final world rotations, including the shoulder on each mirrored side.
 for(const sign of [-1,1]){
  const {rig,shown,step}=fixture(74/.46)
  try{
   step()
   for(let frame=354;frame<=452;frame+=2){
    assert.equal(step({forward:1,yaw:sign*Math.PI}),'CMUPivot')
    if(![380,400,414,430,452].includes(frame))continue
    const index=(frame-336)/2,at=index*(3+4*captureJoints.length)
    assert.equal(rig.capture.influence,1)
    assert.ok(Math.abs(336+164*rig.capture.progress-frame)<1e-6)
    const heading=sign*Math.PI*(pivotHeading[index]-pivotHeading[8])/(pivotHeading.at(-1)-pivotHeading[8])
    assert.ok(Math.abs(wrap(rig.motion.yaw-heading))<1e-6)
    const chain=[]
    for(const [i,key] of captureJoints.entries()){
     const source=sign>0?i:captureJoints.indexOf(key.replace(/\.([LR])$/,(_,s)=>s==='R'?'.L':'.R'))
     const q=new Quaternion().fromArray([0,1,2,3].map(j=>bytes.readInt16LE(2*(at+3+source*4+j)))).normalize()
     if(sign<0){q.y*=-1;q.z*=-1}
     const parent=authorParents[i]
     chain.push(q.premultiply(parent<0?new Quaternion().setFromAxisAngle(up,heading):chain[parent]))
     if(i<=5||key.startsWith('clavicle.'))assert.ok(shown(key).angleTo(q)<1e-5,key+' at '+frame)
    }
    for(const s of sides)assert.equal(rig.capture.support(s),!!(pivotContacts[index]&((s==='L')===(sign>0)?1:2)))
   }
  }finally{rig.dispose()}
 }
})

// Measure the GLB after IK. Compare each locked vertex to the first frame
// of that stance, so incremental drift cannot hide under a per-tick limit.
function observe({rig,pos,yaw,controls,w},hz,height){
 const poses={},stats={held:0,drift:0,lead:0,gaze:0,sides:'',rise:0,ankle:0,bend:Math.PI}
 let lastY=pos('pelvis').y,lastYaw=yaw('pelvis')
 const sample=sign=>{
  const hip=pos('pelvis'),heading=yaw('pelvis'),m=rig.motion
  const phrase=rig.capture.clip==='CMUPivot'
  stats.rise=Math.max(stats.rise,hz*Math.abs(hip.y-lastY))
  assert.ok(Math.abs(wrap(heading-lastYaw))*hz/60<18*rad,'pelvis snap')
  assert.ok(hip.y>height*.45&&hip.y<height*.59&&Math.hypot(hip.x-w.x,hip.z-w.z)<.16,'pelvis reach')
  lastY=hip.y;lastYaw=heading
  if(phrase){
   stats.lead=Math.max(stats.lead,sign*wrap(yaw('chest')-heading))
   stats.gaze=Math.max(stats.gaze,sign*wrap(yaw('head')-m.yaw))
   if(m.L.locked!==m.R.locked){
    const side=m.L.locked?'L':'R'
    if(!stats.sides.endsWith(side))stats.sides+=side
   }
  }
  let floor=Infinity
  for(const s of sides){
   const points=controls[s].outsole(),lock=m[s].locked,old=poses[s]
   const foot=pos('foot.'+s)
   if(old)stats.ankle=Math.max(stats.ankle,hz*foot.distanceTo(old.foot))
   if(phrase){
    const knee=pos('knee.'+s)
    const flex=knee.clone().sub(pos('thigh.'+s)).angleTo(foot.clone().sub(knee))
    stats.bend=Math.min(stats.bend,flex)
    const lateral=p=>p.clone().sub(hip).applyAxisAngle(up,-m.yaw).x*(s==='L'?1:-1)
    assert.ok(lateral(foot)>.008&&lateral(knee)>.044,'leg crossed the body')
   }
   for(const [i,p] of points.entries()){
    floor=Math.min(floor,p.y)
    if(lock&&old?.anchor)stats.drift=Math.max(stats.drift,p.distanceTo(old.anchor[i]))
   }
   if(lock&&old?.anchor)stats.held++
   poses[s]={foot,anchor:lock?(old?.anchor??points):undefined}
  }
  assert.ok(floor>-.003&&floor<.003,'skinned floor '+floor)
 }
 return {sample,stats}
}

for(const hz of [30,60,120])test('P turns from rest, exchanges the supporting shoe and exits onto the live path at '+hz+' Hz',()=>{
 for(const height of [1.55,baseHeight,1.98])for(const angle of [-180,-135,135,180]){
  const f=fixture(hz,height),{rig,w,step}=f
  try{
   step()
   const {sample,stats}=observe(f,hz,height)
   const sign=Math.sign(angle)
   for(let i=0;i<Math.ceil(.65*hz);i++){
    const clip=step({forward:1,yaw:angle*rad})
    assert.equal(clip==='CMUPivot',w.travel.pivoting)
    sample(sign)
   }
   assert.ok(stats.held>.25*hz&&stats.drift<.001&&stats.rise<2)
   assert.ok(stats.bend>13*rad&&stats.ankle<8)
   assert.ok(stats.sides.startsWith(sign>0?'RLR':'LRL'))
   assert.ok(stats.lead>7*rad&&stats.gaze>50*rad)
   assert.ok(Math.abs(wrap(rig.motion.yaw-angle*rad))<.01)
   assert.ok(Math.abs(w.speed-2.2)<1e-6)
  }finally{rig.dispose()}
 }
})

test('P yields on the first release, combat or redirect tick at or after 150 ms',()=>{
 for(const hz of [30,60,120])for(const sign of [-1,1])for(const command of ['stop','guard','resume','straight','left','right']){
  const f=fixture(hz),{rig,w,step}=f
  try{
   step()
   const {sample,stats}=observe(f,hz,baseHeight)
   for(let i=0;i<Math.ceil(.15*hz);i++){
    assert.equal(step({forward:1,yaw:sign*Math.PI}),'CMUPivot')
    sample(sign)
   }
   const start=w.yaw,guard=command==='guard',stop=command==='stop'||guard
   const yaw=stop||command==='resume'?start:command==='left'?Math.PI/2:command==='right'?-Math.PI/2:0
   for(let i=0;i<Math.ceil(.63*hz);i++){
    const down=!stop&&(command!=='resume'||i>=Math.ceil(.05*hz))
    const clip=step({forward:+down,yaw,ready:guard})
    assert.notEqual(clip,'CMUPivot')
    assert.equal(w.travel.pivoting,false)
    if(stop)assert.equal(w.yaw,start)
    sample(sign)
   }
   assert.ok(stats.held>0&&stats.drift<.001&&stats.rise<3)
   assert.ok(Math.abs(wrap(rig.motion.yaw-yaw))<.01)
   assert.ok(Math.abs(w.speed-(stop?0:2.2))<1e-6)
  }finally{rig.dispose()}
 }
})

test('P accepts a turning restart while the previous 150 ms walking brake is still gathering',()=>{
 for(const sign of [-1,1]){
  const hz=120,f=fixture(hz),{rig,step}=f
  try{
   for(let i=-114;i<0;i++)step({forward:+(i> -96&&i< -18)})
   const {sample,stats}=observe(f,hz,baseHeight)
   for(let i=0;i<55;i++){
    assert.equal(step({forward:1,yaw:sign*135*rad}),'CMUPivot')
    sample(sign)
   }
   assert.ok(stats.held>10&&stats.drift<.001)
  }finally{rig.dispose()}
 }
})

test('P needs a paired pivot request. Neutral, forward and unpaired starts preserve N',()=>{
 function trace(mode,input){
  const {rig,w,step,yaw}=fixture(60,baseHeight,mode)
  const frames=[]
  try{
   step()
   for(let i=0;i<35;i++){
    const clip=step(input)
    frames.push({clip,x:w.x,z:w.z,speed:w.speed,root:w.yaw,hip:yaw('pelvis')})
   }
   return frames
  }finally{rig.dispose()}
 }
 for(const input of [{yaw:Math.PI},{forward:1},{forward:1,yaw:Math.PI,pivot:false},{forward:1,yaw:Math.PI,run:true}]){
  const p=trace('P',input)
  assert.ok(!p.some(f=>f.clip==='CMUPivot'))
  assert.deepEqual(p,trace('N',input))
 }
 const input={forward:.12,yaw:-Math.PI},p=trace('P',input),n=trace('N',input)
 const path=({x,z,speed,root})=>[x,z,speed,root]
 assert.deepEqual(p.map(path),n.map(path))
 assert.ok(p.some(f=>f.clip==='CMUPivot')&&!n.some(f=>f.clip==='CMUPivot'))
 assert.ok(Math.abs(p.at(-1).speed-.12*2.2)<1e-6)
})

test('guard or attack can take the facing at any point of the recorded pivot, without unwinding a hidden turn',()=>{
 for(const hz of [30,60,120])for(const sign of [-1,1])for(const delay of [.05,.10,.15,.20,.30]){
  const {rig,w,step,yaw}=fixture(hz)
  try{
   step()
   for(let i=0;i<Math.round(delay*hz);i++){
    assert.equal(step({forward:1,yaw:sign*Math.PI}),'CMUPivot')
    const lead=Math.abs(wrap(w.yaw-rig.motion.yaw))
    assert.ok(lead<.02,'combat root is ahead of the rendered turn by '+(lead/rad).toFixed(1)+' degrees')
   }
   const prior=yaw('pelvis')
   step({ready:true,reacting:true})
   assert.equal(w.travel.pivoting,false)
   assert.ok(Math.abs(wrap(w.yaw-rig.motion.yaw))<.001,'combat still inherits a turn')
   assert.ok(Math.abs(wrap(yaw('pelvis')-prior))<30*rad,'hip snapped when the pose changed')
  }finally{rig.dispose()}
 }
})

test('asking for a sprint during the turn does not leave the visible body facing across the run',()=>{
 for(const hz of [30,60,120])for(const sign of [-1,1]){
  const {rig,w,step,yaw}=fixture(hz)
  try{
   step()
   for(let i=0;i<Math.round(.15*hz);i++)step({forward:1,yaw:sign*Math.PI})
   for(let i=1;i<=Math.round(.25*hz);i++){
    const prior=yaw('pelvis')
    assert.notEqual(step({forward:1,yaw:sign*Math.PI,run:true}),'CMUPivot')
    const slip=Math.abs(wrap(rig.motion.yaw-w.yaw))
    assert.ok(slip<.05,'stale sprint facing '+(slip/rad).toFixed(2)+' degrees')
    assert.ok(Math.abs(wrap(yaw('pelvis')-prior))*hz/60<30*rad,'hip snapped into running')
    if(i>=.10*hz)assert.ok(Math.abs(wrap(yaw('pelvis')-w.yaw))<25*rad,'torso late to the sprint')
   }
  }finally{rig.dispose()}
 }
})
