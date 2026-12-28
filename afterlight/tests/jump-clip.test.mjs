import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Raycaster,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {Walker} from '../src/sim/walk.ts'

const side=['L','R']
const landmarks=['pelvis','head','hand.L','hand.R','foot.L','foot.R','knee.L','knee.R']
const physics={railAhead:()=>null,move:(_,d)=>d}
function avatar(t,height){
 const {root,rig,controls}=actor(height)
 t.after(()=>rig.dispose())
 const joint=name=>rig.joints[name].getWorldPosition(new Vector3()).sub(root.position).divideScalar(root.scale.y)
 const frame=state=>{
  rig.pose(state);root.updateMatrixWorld(true)
  return Object.fromEntries(landmarks.map(k=>[k,joint(k)]))
 }
 const sole=s=>Math.min(...controls[s].outsole().map(p=>p.y))
 return {root,rig,frame,joint,sole}
}
test('dressed jump uses an asymmetric reach, two bent legs and a separate landing anticipation',t=>{
 const {frame,joint}=avatar(t,baseHeight)
 const pose=p=>frame({time:0,action:'jump',speed:0,phase:p})
 const ascent=pose(.32),apex=pose(.5)
 const flex=side.map(s=>joint('knee.'+s).sub(joint('thigh.'+s)).angleTo(joint('foot.'+s).sub(joint('knee.'+s))))
 const descent=pose(.68)
 const span=apex['hand.L'].x-apex['hand.R'].x
 const diff=Math.max(...landmarks.map(k=>ascent[k].distanceTo(descent[k])))
 t.diagnostic(JSON.stringify({span,flex,diff}))
 assert.ok(span>1.03,'arms should visibly spread for balance')
 assert.ok(Math.min(...flex)>1.27&&Math.max(...flex)>1.85,'knee tuck')
 assert.ok(diff>.19,'ascent must not replay in reverse on descent')
})

function replay(t,height,hz,mode,start){
 const {root,rig,frame,sole}=avatar(t,height)
 const w=new Walker(physics,0,0)
 w.yaw=0
 const moving=mode!=='idle',run=mode==='run'
 const ground=()=>0
 let prev,initial=0,low=Infinity,rest=0,maxWrist=0,maxFoot=0,drop=0,planted=0,worst=0
 let tookOff=false,landing=0,air=0
 for(let i=0;i<hz*2;i++){
  const press=i===start
  w.step({forward:moving?1:0,run,jump:press},1/hz)
  root.position.set(w.x,w.y,w.z)
  const state={time:i/hz,ground,action:w.action,speed:w.speed,phase:w.action==='jump'?w.phase:undefined}
  const now=frame(state)
  if(i===start-1)initial=now.pelvis.y
  if(i>=start&&prev){
   for(const s of side){
    const speed=k=>prev[k+'.'+s].distanceTo(now[k+'.'+s])*hz
    maxWrist=Math.max(maxWrist,speed('hand'))
    maxFoot=Math.max(maxFoot,speed('foot'))
   }
  }
  if(w.action==='jump'){
   tookOff=true;air++
   low=Math.min(low,sole('L'),sole('R'))
  }else if(tookOff){
   if(!landing)landing=i
   if(i<landing+hz*.39){
    drop=Math.max(drop,initial-now.pelvis.y)
    for(const s of side)if(rig.motion[s].planted){
      const y=sole(s)
      worst=Math.max(worst,Math.abs(y));planted++
    }
   }
  }
  if(i>=start&&i<start+hz*1.15){
   const same=frame(state)
   for(const k of landmarks)assert.ok(same[k].distanceTo(now[k])<1e-6,'repeat pose '+k)
  }
  rest=now.pelvis.y
  prev=now
 }
 return {air,landing,maxWrist,maxFoot,drop,rest,initial,low,planted,worst}
}
for(const hz of [30,60,120])for(const mode of ['idle','walk','run']){
 test('jump from '+mode+' returns to grounded footwear at '+hz+' Hz',t=>{
  const result=replay(t,hz===30?1.55:hz===60?baseHeight:1.98,hz,mode,Math.round(hz*.37))
  t.diagnostic(JSON.stringify(result))
  const {air,landing,maxWrist,maxFoot,drop,rest,initial,low,planted,worst}=result
  assert.ok(air>hz*.63&&air<hz*.76&&landing)
  assert.ok(maxWrist<13&&maxFoot<14,'step pop at entry or exit')
  assert.ok(low>-.008,'shoe clipped below ground')
  assert.ok(planted>hz*.1&&worst<.006,'support shoe missed its landing')
  if(mode==='idle'){
   assert.ok(drop>.12&&drop<.24,'sink into the landing')
   assert.ok(Math.abs(rest-initial)<.012,'relax to idle')
  }
 })
}

test('moving take-off projects the lead knee forward against the trailing arm',t=>{
 const {frame}=avatar(t,baseHeight)
 const pose=speed=>frame({time:0,action:'jump',speed,phase:.5})
 const standing=pose(0),run=pose(5.4)
 const lead=run['knee.L'].z-run['knee.R'].z
 const reach=run['hand.R'].z-run['hand.L'].z
 const distance=run['foot.L'].distanceTo(standing['foot.L'])
 t.diagnostic(JSON.stringify({lead,reach,distance}))
 assert.ok(lead>.15&&reach>.54&&distance>.16,'running leap needs a separate silhouette')
})

test('crossing the walk/run threshold during descent cannot snap the trailing ankle',t=>{
 const hz=120,{root,frame,rig}=avatar(t,baseHeight)
 const w=new Walker(physics,0,0),ground=()=>0
 let peak=0
 for(const [from,to,n] of [['run','walk',19],['walk','run',30],['idle','run',17],['run','idle',19]]){
  w.place(0,0);w.yaw=0;rig.reset()
  let last
  for(let i=-60;i<hz;i++){
   const next=i<hz*.02*n?from:to
   w.step({forward:next==='idle'?0:1,run:next==='run',jump:i===0},1/hz)
   root.position.set(w.x,w.y,w.z)
   const current=frame({time:1+i/hz,ground,action:w.action,speed:w.speed,phase:w.action==='jump'?w.phase:undefined})
   if(i>=0)for(const k of ['foot.L','foot.R'])peak=Math.max(peak,current[k].distanceTo(last[k])*hz)
   last=current
  }
 }
 t.diagnostic('peak ankle speed '+peak)
 assert.ok(peak<14)
})

test('a wall can stop travel instantly without resetting the jump pose',t=>{
 const {root,frame,rig}=avatar(t,baseHeight)
 let blocked=false,peak=0
 const w=new Walker({...physics,move:(_,d)=>blocked?{...d,z:0}:d},0,0),ground=()=>0
 for(const block of [24,43,68,82,85]){
  w.place(0,0);w.yaw=0;rig.reset()
  let last
  for(let i=-60;i<145;i++){
   blocked=i>=block
   w.step({forward:1,run:true,jump:i===0},1/120)
   if(blocked)assert.equal(w.speed,0)
   root.position.set(w.x,w.y,w.z)
   const pose=frame({time:1+i/120,ground,action:w.action,speed:w.speed,phase:w.action==='jump'?w.phase:undefined})
   if(i>=0)for(const k of landmarks)peak=Math.max(peak,pose[k].distanceTo(last[k])*120)
   last=pose
  }
 }
 t.diagnostic('peak at wall '+peak)
 assert.ok(peak<14)
})

test('a low overhead collision cannot fast-forward straight into the apex pose',t=>{
 const {root,frame,rig}=avatar(t,baseHeight)
 let peak=0
 for(const roof of [.12,.43,.77]){
  const w=new Walker({...physics,move:(p,d)=>({...d,y:Math.min(roof-p.y,d.y)})},0,0),ground=()=>0
  w.yaw=0;rig.reset()
  let last
  for(let i=-60;i<110;i++){
   w.step({forward:1,run:true,jump:i===0},1/120)
   assert.ok(w.y<=roof+.00001)
   root.position.set(w.x,w.y,w.z)
   const pose=frame({time:1+i/120,ground,action:w.action,speed:w.speed,phase:w.action==='jump'?w.phase:undefined})
   if(i>=0)for(const k of landmarks)peak=Math.max(peak,pose[k].distanceTo(last[k])*120)
   last=pose
  }
 }
 t.diagnostic('peak at overhead '+peak)
 assert.ok(peak<14)
})

test('seeking, resetting or switching to a vault or car clears the recovery',t=>{
 const {frame,rig}=avatar(t,baseHeight),clean=avatar(t,baseHeight)
 const once=()=>frame({time:0,action:'jump',phase:.94,speed:5.4})
 const same=state=>{
  const p=frame(state),q=clean.frame(state)
  for(const key of landmarks)assert.ok(p[key].distanceTo(q[key])<1e-7,'residual at '+key)
 }
 for(const state of [{action:'vault',phase:.42},{action:'drive',vehicle:'car'},{action:'guard',phase:.6}]){
  once()
  same({...state,speed:0,time:.017})
  same({action:'idle',time:.035,speed:0})
 }
 once();rig.reset();clean.rig.reset()
 same({action:'idle',time:.017,speed:0})
 once()
 same({action:'run',phase:.126,speed:5.4,time:.017})
})

test('street rig plays the baked key from each of the three licensed clips',async()=>{
 const {jumpClips,jumpKeys}=await import('../src/actors/jump-keys.ts')
 const {createMotionRig}=await import('../src/actors/person.ts')
 const {Quaternion}=await import('three')
 assert.deepEqual(jumpClips.map(c=>c.name),['Jump_take_off','Jump_in_the_air','Jump_landing'])
 const rig=createMotionRig()
 const channels=['pelvis','spine','chest','head','shoulder.L','elbow.L','hand.L',
  'shoulder.R','elbow.R','hand.R','thigh.L','knee.L','foot.L','thigh.R','knee.R','foot.R']
 function read(clip,frame){
  const key=jumpClips[clip].frames.indexOf(frame)
  assert.ok(key>=0&&jumpClips[clip].frames.length*67===jumpKeys[clip].length)
  for(const [i,joint] of channels.entries()){
   if(clip===2&&(i===0||i>=10))continue // Ground contact controls the supporting leg.
   const expected=new Quaternion().fromArray(jumpKeys[clip],key*67+3+i*4).normalize()
   const actual=rig.joints[joint].quaternion
   assert.ok(actual.angleTo(expected)<1e-6,'clip '+clip+' frame '+frame+' '+joint)
  }
 }
 rig.pose({action:'jump',time:0,phase:.5,speed:0})
 read(0,14)
 rig.pose({action:'jump',time:.16,phase:.722,speed:0})
 read(1,15)
 rig.pose({action:'jump',time:.32,phase:.97,speed:0})
 rig.pose({action:'idle',time:.34,speed:0})
 read(2,0)
})

test('the reaching fingers clear both shirt and trousers as a sprint becomes a jump',t=>{
 const {root,rig,frame}=avatar(t,baseHeight)
 const ray=new Raycaster(),from=new Vector3(),to=new Vector3()
 const clothes=['Polo','Trousers'].map(name=>root.getObjectByName(name))
 for(const mesh of clothes){
  mesh.material=mesh.material.clone()
  mesh.material.side=DoubleSide
  t.after(()=>mesh.material.dispose())
 }
 const w=new Walker(physics,0,0),ground=()=>0
 const failures=[]
 for(const [hz,start,first,end] of [[60,60,3,9],[60,87,3,9],[120,181,0,2]]){
  w.place(0,0);w.yaw=0;rig.reset()
  for(let i=0;i<start+end;i++){
   w.step({forward:1,run:true,jump:i===start},1/hz)
   root.position.set(w.x,w.y,w.z)
   frame({time:(i+1)/hz,ground,action:w.action,speed:w.speed,phase:w.action==='jump'?w.phase:undefined})
   if(i<start+first)continue
   rig.joints['hand.R'].getWorldPosition(from)
   for(const mesh of clothes)mesh.computeBoundingSphere()
   for(const [finger,length] of Object.entries({Pinky:.022,Middle:.028,Thumb:.032})){
    // Distal phalanx to the end of the skinned finger in long.glb, rounded down to mm.
    const tip=root.getObjectByName('RightHand'+finger+'3')
    to.copy(tip.position).setLength(length).applyMatrix4(tip.matrixWorld)
    ray.far=from.distanceTo(to)
    ray.set(from,to.sub(from).normalize())
    for(const hit of ray.intersectObjects(clothes,false))failures.push([start,i-start,finger,hit.object.name])
   }
  }
 }
 assert.deepEqual(failures,[])
})
