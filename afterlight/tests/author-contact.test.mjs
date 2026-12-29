import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {figure,route} from './figure-ground-sample.mjs'
import {Walker} from '../src/sim/walk.ts'

const flat=()=>0
const keys=['pelvis','spine','head','thigh.L','knee.L','foot.L','thigh.R','knee.R','foot.R','hand.L','hand.R']
const positions=a=>keys.map(k=>a.rig.joints[k].getWorldPosition(new Vector3()))
const rotations=a=>Object.fromEntries(keys.map(k=>[k,a.rig.joints[k].getWorldQuaternion(new Quaternion()).normalize()]))
const error=(a,b)=>a.angleTo(b)*180/Math.PI

for(const [action,speed] of [['walk',2.2],['run',5.4]])test('E transfers planted and flying '+action+' from the authored skeleton in the real ground path',t=>{
 const a=actor(baseHeight),bind=rotations(a)
 const measure=()=>({total:0,exact:0,clear:0,preserved:0,held:0,slip:0,lowest:1,kneeAngle:0})
 const rows={L:measure(),R:measure()},prior={}
 a.rig.setLocomotion('E')
 try{
  for(let i=0;i<240;i++){
   a.root.position.z=i*speed/60
   a.rig.pose({time:i/60,speed,action,ground:flat})
   a.root.updateMatrixWorld(true)
   if(i<60)continue
   const current=rotations(a)
   const angle=k=>error(current[k],a.rig.capture.target[k].clone().multiply(bind[k]))
   for(const k of ['pelvis','spine','head','hand.L','hand.R'])assert.ok(angle(k)<.01,k+' '+angle(k))
   for(const s of ['L','R']){
    const r=rows[s],f=a.rig.motion[s],sole=a.controls[s].outsole()
    const low=Math.min(...sole.map(v=>v.y)),last=prior[s]
    const delta=angle('knee.'+s)
    r.total++;r.kneeAngle+=delta
    if(delta<.01)r.exact++
    if(low>.060&&!f.planted){r.clear++;if(delta<.01)r.preserved++}
    const locked=f.locked&&f.planted
    if(locked&&last?.locked){
     r.held++
     for(let j=0;j<sole.length;j++)r.slip=Math.max(r.slip,last.sole[j].distanceTo(sole[j]))
    }
    r.lowest=Math.min(low,r.lowest)
    prior[s]={locked,sole}
   }
  }
  for(const r of Object.values(rows)){
   r.kneeAngle/=r.total
   t.diagnostic(JSON.stringify(r))
   assert.ok(r.total===180&&r.exact>=54&&r.clear>10&&r.preserved/r.clear>=.8,JSON.stringify(r))
   assert.ok(r.held>14&&r.slip<.001&&r.lowest>-.003,JSON.stringify(r))
  }
  assert.ok(!a.rig.motion.travel)
 }finally{a.rig.dispose()}
})

test('E is invariant to the legacy procedural foot targets and preserves the player root',()=>{
 const a=actor(baseHeight),b=actor(baseHeight),w=new Walker({move:(_,d)=>d},0,0)
 w.yaw=0
 try{
  for(const h of [a,b])h.rig.setLocomotion('E')
  for(let i=0;i<230;i++){
   w.step({groundResponse:'direct',forward:i<18||i>=190?0:1,run:i>=65&&i<155,yaw:i<90?0:i<140?Math.PI/2:-Math.PI/2},1/60)
   for(const f of [b.rig.motion.L,b.rig.motion.R]){
    f.ankle.set(7,-4,1);f.sole.set(-7,-3,4);f.orientation.setFromAxisAngle(new Vector3(0,1,0),Math.PI)
    f.planted=!f.planted;f.locked=!f.locked;f.previous.set(4,3,2);f.anchor.set(-4,-3,-2)
   }
   const p=new Vector3(w.x,w.y,w.z)
   for(const h of [a,b]){
    h.root.position.copy(p);h.root.rotation.y=w.yaw
    h.rig.pose({action:w.action,time:i/60,speed:w.speed,ground:flat})
    assert.ok(h.root.position.equals(p)&&h.root.rotation.y===w.yaw)
   }
   const copied=positions(b)
   for(const [k,v]of positions(a).entries())assert.ok(v.distanceTo(copied[k])<1e-6,keys[k]+' tick '+i)
  }
 }finally{a.rig.dispose();b.rig.dispose()}
})

for(const name of ['natural','tee','casual'])test('E uses the visible '+name+' soles on a launch, two turns and a full stop',async t=>{
 const {hero,root,mesh,ids}=await figure(name,1.786)
 const w=new Walker({move:(_,d)=>d},0,0),last={}
 w.yaw=0
 let slip=0,low=1,held=0,stopped=0,knee=0
 hero.setLocomotion('E')
 try{
  for(let i=0;i<255;i++){
   w.step({groundResponse:'direct',forward:i<18||i>=202?0:1,run:i>=68&&i<165,yaw:i<97?0:i<151?Math.PI/2:-Math.PI/2},1/60)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   hero.pose({action:w.action,time:i/60,speed:w.speed,ground:flat})
   root.updateMatrixWorld(true)
   for(const s of ['L','R']){
    const f=hero.motion[s],prior=last[s]
    const sole=ids[s].map(j=>mesh.getVertexPosition(j,new Vector3()).applyMatrix4(mesh.matrixWorld))
    const point=hero.joints['knee.'+s].getWorldPosition(new Vector3()).sub(root.position)
    const locked=f.locked&&f.planted
    low=Math.min(low,...sole.map(v=>v.y))
    if(prior)knee=Math.max(knee,point.distanceTo(prior.point))
    if(locked&&prior?.locked){
     held++
     for(let j=0;j<sole.length;j++)slip=Math.max(slip,sole[j].distanceTo(prior.sole[j]))
    }
    if(i>=234&&locked)stopped++
    last[s]={locked,sole,point}
   }
  }
  const stats=JSON.stringify({held,low,knee,slip,stopped})
  t.diagnostic(stats)
  assert.ok(held>80&&low>-.003&&knee<.20&&slip<.001&&stopped===42,stats)
 }finally{hero.dispose()}
})

test('E links the full B18 flight and loaded landing into authored ground motion without a pose cut',async t=>{
 const {hero,root}=await figure('natural',1.786)
 const w=new Walker({move:(_,d)=>d,railAhead:()=>{}},0,0)
 w.yaw=0;hero.setLocomotion('E')
 let last,launches=0,resumes=0,full=0,loaded=false
 const peaks={pelvis:0,knee:0,foot:0,hand:0,head:0}
 try{
  for(let i=0;i<255;i++){
   w.step({groundResponse:'direct',forward:i>=18&&i<205?1:0,run:i>115,jump:i===45||i===134},1/60)
   root.position.set(w.x,w.y,w.z);root.rotation.y=w.yaw
   hero.pose({action:w.action,time:i/60,speed:w.speed,ground:flat,phase:w.action==='jump'?w.phase:undefined})
   if(w.action==='jump'){
    if(!loaded)launches++
    loaded=true
    if(hero.capture.clip==='B18'&&hero.capture.influence>.95)full++
   }else if(loaded&&hero.capture.clip.startsWith('Grab')){resumes++;loaded=false}
   const pose=Object.fromEntries(keys.map(k=>[k,hero.joints[k].getWorldPosition(new Vector3()).sub(root.position)]))
   if(last)for(const k of keys){
    const joint=k.split('.')[0]
    if(joint in peaks)peaks[joint]=Math.max(peaks[joint],pose[k].distanceTo(last[k]))
   }
   last=pose
  }
  const stats=JSON.stringify({launches,resumes,full,peaks})
  t.diagnostic(stats)
  assert.ok(launches===2&&resumes===2&&full>=12,stats)
  assert.ok(peaks.pelvis<.075&&peaks.head<.09&&peaks.knee<.20&&peaks.foot<.23&&peaks.hand<.30,stats)
 }finally{hero.dispose()}
})


for(const name of ['natural','tee','casual'])test('E heel to toe continuity on slopes for all '+name+' heights',async t=>{
 let low=0,knee=0,slip=0,locked=Infinity
 const missed=[]
 for(const height of [1.55,1.786,1.98]){
  const body=await figure(name,height)
  try{
   for(const grade of ['flat','up','down'])for(const pace of ['walk','run']){
    const {stages}=route(body,height,grade,true,pace,60,'E')
    for(const [stage,r] of Object.entries(stages)){
     low=Math.min(low,r.low);knee=Math.max(knee,r.knee)
     slip=Math.max(slip,r.slip);locked=Math.min(locked,r.locked)
     if(!(r.low> -3&&r.maxGap<4&&r.locked>=2&&r.drift<1&&r.knee<200&&r.slip<15))
      missed.push({height,grade,pace,stage,low:r.low,locked:r.locked,knee:r.knee,slip:r.slip})
    }
   }
  }finally{body.hero.dispose()}
 }
 t.diagnostic(JSON.stringify({low,knee,slip,locked}))
 assert.deepEqual(missed,[])
})
