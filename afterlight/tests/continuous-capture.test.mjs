import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'

const ground=()=>0
const at=(a,name)=>a.rig.joints[name].getWorldQuaternion(new Quaternion()).normalize()
const keys=['pelvis','spine','head','knee.L','knee.R','hand.L','hand.R']

for(const [action,speed] of [['walk',1.36],['walk',2.2],['run',5.4]])test('G uses full-body captured steps on the street at '+speed+' m/s',t=>{
 const before=actor(baseHeight),after=actor(baseHeight)
 try{
  before.rig.setLocomotion('F')
  after.rig.setLocomotion('G')
  const changes=Object.fromEntries(keys.map(k=>[k,0])),clips=new Set()
  const bind=Object.fromEntries(keys.map(k=>[k,at(after,k)]))
  let min=1,slip=0,locks=0,retained=0,flight=0
  const prior={}
  for(let i=0;i<240;i++){
   for(const a of [before,after]){
    a.root.position.z=speed*i/60
    a.rig.pose({time:i/60,speed,action,ground})
    a.root.updateMatrixWorld(true)
   }
   if(i<60)continue
   const cap=after.rig.capture
   clips.add(cap.clip)
   for(const name of keys){
    const q=at(after,name)
    changes[name]+=q.angleTo(at(before,name))*180/Math.PI/180
    if(!name.startsWith('knee'))assert.ok(q.angleTo(cap.target[name].clone().multiply(bind[name]))<.0002,name)
   }
   for(const side of ['L','R']){
    const shoe=after.controls[side].outsole(),leg=after.rig.motion[side]
    const y=Math.min(...shoe.map(p=>p.y)),lock=leg.planted&&leg.locked,knee='knee.'+side
    if(y>.06&&!leg.planted){
     flight++
     if(at(after,knee).angleTo(cap.target[knee].clone().multiply(bind[knee]))<.0002)retained++
    }
    min=Math.min(min,y)
    if(lock&&prior[side]?.lock){
     locks++
     for(const [j,p] of shoe.entries())slip=Math.max(slip,p.distanceTo(prior[side].shoe[j]))
    }
    prior[side]={shoe,lock}
   }
  }
  const row={clips:[...clips],changes,min,slip,locks,flight,retained}
  t.diagnostic(JSON.stringify(row))
  assert.ok(clips.size&&[...clips].every(k=>k.startsWith('CMU')),JSON.stringify(row))
  assert.ok(changes.pelvis>2&&changes['knee.L']>5&&changes['knee.R']>5&&changes['hand.L']>5&&changes['hand.R']>5)
  assert.ok(min>-.003&&locks>28&&slip<.001&&flight>20&&retained/flight>=.8)
 }finally{before.rig.dispose();after.rig.dispose()}
})

test('G plays two consecutive, distinct left-to-left walks without resetting the pelvis or resampling a single stride',()=>{
 const a=actor(baseHeight)
 try{
  a.rig.setLocomotion('G')
  const seen=new Map()
  let prior,maximum=0
  for(let i=0;i<540;i++){
   a.root.position.z=1.36*i/120
   a.rig.pose({time:i/120,action:'walk',speed:1.36,ground})
   a.root.updateMatrixWorld(true)
   if(i<66)continue
   const p=a.rig.joints.pelvis.getWorldPosition(new Vector3()).sub(a.root.position)
   if(prior)maximum=Math.max(maximum,p.distanceTo(prior))
   prior=p
   const time=a.rig.capture.progress
   if(time>=.21&&time<.23)seen.set(a.rig.capture.clip,at(a,'hand.L'))
  }
  assert.equal(seen.size,2)
  const [first,second]=[...seen.values()]
  assert.ok(first.angleTo(second)>.02)
  assert.ok(maximum<.026,'pelvis jump '+maximum)
 }finally{a.rig.dispose()}
})

// A captured runner may place the inner side of their ankle within
// the turn-release threshold even when continuing straight ahead.
for(const hz of [30,60,120])test('G keeps a single support interval in each running stance at '+hz+' Hz',()=>{
 const a=actor(baseHeight)
 try{
  a.rig.setLocomotion('G')
  const last={L:null,R:null}
  for(let i=0;i<3*hz;i++){
   a.root.position.z=5.4*i/hz
   a.rig.pose({time:i/hz,action:'run',speed:5.4,ground})
   for(const s of ['L','R']){
    const m=a.rig.motion[s],support=a.rig.capture.contact[s]
    if(last[s]&&m.phase>last[s].phase&&last[s].contact&&m.phase<m.stance-.001)
     assert.ok(support,'lost '+s+' under load at '+i+' ('+m.phase+')')
    last[s]={phase:m.phase,contact:support}
   }
  }
 }finally{a.rig.dispose()}
})
