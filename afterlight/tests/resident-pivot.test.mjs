import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {Resident} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'

const ids=[20,5,3,14,9,1,18,2]
const world=b=>b.getWorldPosition(new Vector3())
const flatPlayer={x:150,y:0,z:-130,speed:0,yaw:0}

function shoes(a){
 const mesh=a.joints.pelvis.parent,{position,skinIndex}=mesh.geometry.attributes
 const legs=['L','R'].map((s,j)=>{
  const ids=[],joint=k=>a.joints[k+'.'+s]
  for(let i=0;i<position.count;i++){
   if(position.getY(i)<.002&&mesh.skeleton.bones[skinIndex.getX(i)].name==='foot.'+s)ids.push(i)
  }
  assert.ok(ids.length>=10)
  return {ids,s,sign:j?-1:1,foot:joint('foot'),knee:joint('knee'),last:[],centre:null}
 })
 const v=new Vector3()
 return ()=>{
  a.root.updateMatrixWorld(true)
  // Measure the visible pelvis cross-axis. The simulated route can already
  // point down the next leg while the hips transfer over a planted shoe.
  const hip=world(a.joints.pelvis),axis=world(a.joints['thigh.L']).sub(world(a.joints['thigh.R']))
  axis.y=0;axis.normalize()
  return legs.map(r=>{
   let y=Infinity,contact=Infinity
   for(const [k,i] of r.ids.entries()){
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld)
    y=Math.min(y,v.y)
    const prev=r.last[k]
    if(prev?.y<.012&&v.y<.012)contact=Math.min(contact,Math.hypot(v.x-prev.x,v.z-prev.z))
    if(!prev)r.last.push(v.clone());else prev.copy(v)
   }
   const ankle=world(r.foot),knee=world(r.knee)
   const slide=r.centre?Math.hypot(ankle.x-r.centre.x,ankle.z-r.centre.z):0
   r.centre=ankle.clone()
   const mark=a.motion[r.s],patch=ankle.clone().add(new Vector3(0,-.092,0).applyMatrix4(
     r.foot.matrixWorld.clone().setPosition(0,0,0)))
   const error=patch.distanceTo(mark.previous)
   return {y,error,ankle:ankle.sub(hip).dot(axis)*r.sign,knee:knee.sub(hip).dot(axis)*r.sign,
    contact:contact===Infinity?0:contact,slide}
  })
 }
}

function turnaround(id,hz,dir){
 const p=new Resident({kind:'walk',x:0,z:-2*dir,ux:0,uz:dir,length:4,id,min:-1.4,max:1.4})
 const scene=new Group(),life=new StreetLife(scene,[])
 life.traffic={people:[p],cars:[]}
 const lens=new PerspectiveCamera(63,1,.05,100)
 lens.position.set(2,2,7);lens.lookAt(0,.95,0);lens.updateMatrixWorld(true)
 const m={id,hz,dir,variant:p.variant,count:0,knee:1,ankle:1,slip:0,air:0,low:0,error:0,flat:0,lift:[0,0],end:0}
 let read,tick=0,last
 try{
  for(let i=1;i<=5*hz;i++){
   while(tick<Math.floor(i*60/hz))p.advance(1/60,++tick/60,flatPlayer,[],[],[])
   life.draw(lens,i/hz,.5)
   const a=life.residentModel(id)
   assert.ok(a.root.position.distanceTo(p)<1e-8&&Math.abs(a.root.rotation.y-p.yaw)<1e-8)
   read??=shoes(a)
   const pair=read()
   if(p.activity!=='browse'||p.action!=='idle')continue
   const age=a.motion.time-a.motion.stopTime
   if(age>.91)break
   m.count++
   for(const [j,f] of pair.entries()){
    m.ankle=Math.min(m.ankle,f.ankle);m.knee=Math.min(m.knee,f.knee)
    m.lift[j]=Math.max(m.lift[j],f.y)
    m.low=Math.min(m.low,f.y);m.error=Math.max(m.error,f.error)
    if(last)m.slip=Math.max(m.slip,f.contact*hz)
   }
   m.air=Math.max(m.air,Math.min(pair[0].y,pair[1].y))
   if(last&&pair.every(f=>f.y<.003)&&last.every(f=>f.y<.003))m.flat+=Math.min(pair[0].slide,pair[1].slide)
   m.end=Math.max(pair[0].y,pair[1].y)
   last=pair
  }
 }finally{life.dispose()}
 return m
}
for(const hz of [60,30,120])test('resident feet alternate through a path-end turn at '+hz+' Hz',t=>{
 const runs=ids.flatMap(id=>[turnaround(id,hz,1),turnaround(id,hz,-1)])
 assert.equal(new Set(runs.map(r=>r.variant)).size,8)
 const peak=k=>Math.max(...runs.map(r=>r[k])),min=k=>Math.min(...runs.map(r=>r[k]))
 t.diagnostic(JSON.stringify({hz,frames:runs.reduce((s,r)=>s+r.count,0),minKnee:min('knee'),minAnkle:min('ankle'),
  peakSlip:peak('slip'),flat:peak('flat'),air:peak('air'),low:min('low'),error:peak('error'),end:peak('end')}))
 for(const r of runs){
  const msg=JSON.stringify(r)
  assert.ok(r.count>=.84*hz&&r.lift.every(y=>y>.02),msg)
  assert.ok(r.knee>.044&&r.ankle>.008,msg)
  assert.ok(r.slip<.90&&r.flat<.03,msg)
  assert.ok(r.low>=-.00001&&r.air<.012&&r.end<.002,msg)
  assert.ok(r.error<.0001,msg)
 }
})

function changingView(id,hz,range,at=-1){
 const p=new Resident({kind:'walk',x:0,z:-2,ux:0,uz:1,length:4,id,min:-1.4,max:1.4})
 const life=new StreetLife(new Group(),[]),camera=new PerspectiveCamera(63,1,.05,100)
 life.traffic={people:[p],cars:[]}
 const move=z=>{camera.position.set(2,2,z);camera.lookAt(0,.95,0);camera.updateMatrixWorld(true)}
 move(range)
 const result={id,hz,range,at,frozen:0,poses:0,drift:0,head:0,jump:0,twist:0,shadow:0}
 let tick=0,prior,n=0
 try{
  for(let k=1;k<=5*hz;k++){
   const held=at>=0&&n>=at
   if(!held)while(tick<Math.floor(k*60/hz))p.advance(1/60,++tick/60,flatPlayer,[],[],[])
   if(held&&n===at){
    life.encounters={holds:()=>true,npcPose:()=>({action:'guard',stage:'active',phase:.2,
      stagePhase:.17,windupEnd:.02,activeEnd:1,yaw:p.yaw})}
    move(7)
   }
   life.draw(camera,k/hz,.5)
   if(p.activity!=='browse'||p.action!=='idle')continue
   const a=life.residentModel(id),j=a.joints,m=a.motion
   assert.equal(a.root.rotation.y,p.yaw)
   const axis=world(j['thigh.L']).sub(world(j['thigh.R']));axis.y=0;axis.normalize()
   const hip=world(j.pelvis),head=world(j.head),nose=j.head.localToWorld(new Vector3(0,0,.11))
   const ankles=['L','R'].map(s=>world(j['foot.'+s]))
   const knees=['L','R'].map(s=>world(j['knee.'+s]))
   const points=[hip,head,nose,...ankles,...knees]
   if(held){
    for(let i=0;i<2;i++){
     const side=i?-1:1
     result.twist=Math.max(result.twist,.044-side*knees[i].clone().sub(hip).dot(axis),
      .008-side*ankles[i].clone().sub(hip).dot(axis))
    }
   }
   if(prior&&prior.time===m.time){
    result.frozen++
    for(let i=0;i<points.length;i++)result.drift=Math.max(result.drift,points[i].distanceTo(prior.points[i]))
    const angle=a.root.rotation.y-m.yaw+m.yawOffset
    result.shadow=Math.max(result.shadow,Math.abs(Math.sin(angle)))
   }else result.poses++
   if(prior&&held){
    result.head=Math.max(result.head,head.distanceTo(prior.head))
    if(n===at)for(let i=0;i<2;i++)result.jump=Math.max(result.jump,ankles[i].distanceTo(prior.ankles[i]))
   }
   prior={points,time:m.time,head,ankles}
   n++
   if(n>=.85*hz||held&&n>=at+.31*hz)break
  }
 }finally{life.dispose()}
 return result
}
test('distant 12 and 24 Hz turns keep the previous world pose between samples',()=>{
 for(const range of [26,52])for(const hz of [60,120])for(const id of ids){
  const run=changingView(id,hz,range),msg=JSON.stringify(run)
  assert.ok(run.frozen>hz*.3&&run.poses<=Math.ceil(.85*(range===26?24:12))+1,msg)
  assert.ok(run.drift<1e-6&&run.shadow<1e-6,msg)
 }
})
test('an interrupted turn hands the near guard a supported pose across a detail switch',()=>{
 for(const id of ids)for(const range of [7,52])for(const at of [3,10,19,28,38]){
  const run=changingView(id,60,range,at),msg=JSON.stringify(run)
  assert.ok(run.jump<.13&&run.head<.10&&run.twist===0,msg)
 }
})

test('turn handoff keeps both original impact contacts, foot skin and hand trajectory intact',async()=>{
 const {turnResident,finishResidentTurn}=await import('../src/actors/npc-pivot.ts')
 const {createNpcEncounterPose}=await import('../src/actors/npc-impact.ts')
 const {pose}=await import('../src/life/encounters-pose.ts')
 for(const id of ids)for(const recoil of [-1,1]){
  const p=new Resident({kind:'walk',x:0,z:-2,ux:0,uz:1,length:4,id,min:-1.4,max:1.4})
  const life=new StreetLife(new Group(),[]),cam=new PerspectiveCamera(63,1,.05,100)
  life.traffic={people:[p],cars:[]}
  cam.position.set(2,2,7);cam.lookAt(0,.95,0);cam.updateMatrixWorld(true)
  let overlay
  try{
   let age=0
   for(let i=1;i<=240&&age<14;i++){
    p.advance(1/60,i/60,flatPlayer,[],[],[])
    life.draw(cam,i/60,.5)
    if(p.activity==='browse'&&p.action==='idle')age++
   }
   assert.equal(age,14)
   const a=life.residentModel(id),j=a.joints,mesh=j.pelvis.parent
   const {skinIndex,position}=mesh.geometry.attributes,foot=[]
   for(let i=0;i<position.count;i++){
    if(position.getY(i)<.002&&mesh.skeleton.bones[skinIndex.getX(i)].name.startsWith('foot.'))foot.push(i)
   }
   assert.ok(foot.length>=20)
   const sample=()=>{
    a.root.updateMatrixWorld(true)
    return [world(j['grip.L']),world(j['grip.R']),world(j.head),world(j['foot.L']),world(j['foot.R']),
     ...foot.map(i=>mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld))]
   }
   overlay=createNpcEncounterPose(a)
   let adjusted=false
   for(let i=0;i<17;i++){
    a.pose({time:a.motion.time+1/60,speed:0,action:'idle'})
    turnResident(a,false)
    overlay.apply(1/60,{...pose('hit',p.yaw,i,0,6,11),recoil})
    const expected=sample(),old=world(j['knee.L'])
    finishResidentTurn(a)
    const actual=sample()
    const diff=old.distanceTo(world(j['knee.L']))
    if(i<8&&diff>.002)adjusted=true
    if(i>=15)assert.ok(diff<1e-7,'the impact owns the pose again')
    for(let k=0;k<actual.length;k++)assert.ok(actual[k].distanceTo(expected[k])<1e-6,[id,recoil,i,k].join())
    const axis=world(j['thigh.L']).sub(world(j['thigh.R']));axis.y=0;axis.normalize()
    for(const limb of ['knee','foot']){
     assert.ok(world(j[limb+'.L']).sub(world(j[limb+'.R'])).dot(axis)>.075,'crossed legs on recoil')
    }
   }
   assert.ok(adjusted,'exercise the handoff')
  }finally{overlay?.dispose();life.dispose()}
 }
})
