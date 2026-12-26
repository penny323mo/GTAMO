import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {moves,sample,pose} from '../src/life/encounters-pose.ts'
import {createEncounterPose,THROW_DURATION,THROW_RELEASE} from '../src/actors/encounter-pose.ts'

const dt=1/60,up=new Vector3(0,1,0)
const point=b=>b.getWorldPosition(new Vector3())
const joint=(a,k)=>point(a.joints[k])
const motion=(name,age)=>sample({name,age,yaw:0,landed:false})
const baseline=(a,t,speed=0)=>a.pose({time:t,speed,action:speed?'walk':'idle'})
const poseAt=(a,o,time,p,carry,speed=0)=>{
 baseline(a,time,speed)
 const hand=o.apply(dt,p,carry)
 a.root.updateMatrixWorld(true)
 return hand?.clone()
}
const rigs=()=>[actor(baseHeight).rig,createPerson({variant:0}),createPerson({variant:4,lod:'low'})]
const grip=(a,s)=>point(a.joints['grip.'+s]??a.root.getObjectByName((s==='L'?'Left':'Right')+'HandMiddle1'))
function local(a,p){return a.root.worldToLocal(p.clone())}

test('strike, reply and counter telegraph then extend the correct hand along the local forward line and recover',()=>{
 for(const a of rigs())try{
   a.root.rotation.y=1.34;a.root.position.set(34,.105,-5)
   const o=createEncounterPose(a)
   for(const name of ['strike','reply','counter']){
     const s=name==='counter'?'L':'R',[lead,live,recovery]=moves[name]
     const track=[],base=a.root.matrix.clone()
     for(let i=0;i<lead+live+recovery+12;i++){
       const cmd=i<lead+live+recovery?motion(name,i):undefined
       poseAt(a,o,i*dt,cmd)
       track.push(local(a,grip(a,s)))
       if(i===0)base.copy(a.root.matrix)
       assert.ok(base.equals(a.root.matrix),'must not move or spin the actor')
     }
     const max=Math.max(...track.map(q=>q.z))
     const hit=track.slice(lead,lead+live)
     assert.ok(max>.76&&hit.every(q=>q.z>.72&&q.y>1.03&&Math.abs(q.x)<.21),name+' contact '+JSON.stringify(hit))
     assert.ok(track[Math.floor(lead*.48)].z<.5,'must not peak before contact')
     assert.ok(track.at(-1).z<.27&&track.at(-1).y<1,'recover arm')
     assert.ok(Math.max(...track.slice(1).map((v,i)=>v.distanceTo(track[i])))<.32,'wrist discontinuity')
   }
 }finally{a.dispose()}
})
test('a kick chambers the right knee and drives the shoe forward above the waist without sliding the left foot',()=>{
 for(const h of [1.55,baseHeight,1.98]){
   const {rig:a,controls}=actor(h),o=createEncounterPose(a),scale=h/baseHeight
   a.root.position.set(23,.105,-10.5);a.root.rotation.y=-.48
   const [lead,active,out]=moves.kick
   let origin,min=Infinity,worst=0,raised=0,farthest=0
   for(let i=0;i<lead+active+out+10;i++){
     poseAt(a,o,i*dt,i<lead+active+out?motion('kick',i):undefined)
     const p=joint(a,'foot.L'),foot=local(a,joint(a,'foot.R'))
     if(!origin)origin=p
     worst=Math.max(worst,p.distanceTo(origin))
     min=Math.min(min,...controls.L.outsole().map(p=>p.y-.105))
     if(i>5&&i<lead)raised=Math.max(raised,local(a,joint(a,'knee.R')).y)
     if(i>=lead&&i<lead+active){
        farthest=Math.max(farthest,foot.z)
        assert.ok(foot.y>.714&&foot.z>.72,'bad kick '+foot.toArray())
     }
   }
   assert.ok(min>-.007&&min<.01,'sole height '+min)
   assert.ok(worst<.009*scale,'support foot drift '+worst)
   assert.ok(raised>.799&&farthest>.784)
   a.dispose()
 }
})

test('guard shields the face, dodge moves the head off line, hit recoils, down recovers, talk gestures without root motion',()=>{
 for(const a of rigs())try{
   const o=createEncounterPose(a)
   const at=(p,time)=>poseAt(a,o,time,p)
   at(undefined,0)
   const rest=joint(a,'head')
   const ground=joint(a,'foot.L'),under=joint(a,'foot.R')
   const end=(kind,count,builder)=>{
     for(let i=0;i<count;i++)at(builder(i),i*dt)
     const result={head:joint(a,'head'),L:grip(a,'L'),R:grip(a,'R')}
     assert.ok(ground.distanceTo(joint(a,'foot.L'))<.009&&under.distanceTo(joint(a,'foot.R'))<.009,kind+' stance')
     assert.ok(a.root.position.length()<1e-9)
     o.reset()
     return result
   }
   const guard=end('guard',30,i=>motion('guard',i))
   for(const hand of [guard.L,guard.R])assert.ok(hand.y>rest.y-.22&&hand.z>rest.z+.14&&Math.abs(hand.x)<.26)
   const dodge=end('dodge',11,i=>motion('dodge',i))
   assert.ok(Math.abs(dodge.head.x-rest.x)>.19&&dodge.head.y<rest.y-.155,'evasion must clear the punch')
   const hit=end('hit',6,i=>motion('hit',i))
   assert.ok(hit.head.z<rest.z-.117,'impact recoil')
   const down=end('down',62,i=>motion('down',i))
   assert.ok(down.head.y<rest.y-.57,'recoverable crouch')
   const talk=end('talk',30,i=>pose('talk',0,i,0,96,0))
   assert.ok(talk.L.y>1&&talk.L.z>.25&&talk.R.y<.99,'conversation gesture')
   assert.ok(joint(a,'head').distanceTo(rest)<.03)
 }finally{a.dispose()}
})
test('slow moving guard preserves the original planted shoe contacts and repeated display samples cannot accumulate rotations',()=>{
 const a=actor(baseHeight),ref=actor(baseHeight),o=createEncounterPose(a.rig)
 const m=a.rig.joints
 for(let i=0;i<156;i++){
   const t=i*dt,speed=.38
   for(const person of [a,ref]){
     person.root.position.set(3,.105,-6+t*speed);baseline(person.rig,t,speed)
   }
   const cmd=i>12&&i<123?motion('guard',Math.min(30,i-13)):undefined
   o.apply(dt,cmd)
   const hand=grip(a.rig,'R'),rot=m['shoulder.R'].quaternion.clone()
   baseline(a.rig,t,speed)
   o.apply(0,cmd)
   assert.ok(hand.distanceTo(grip(a.rig,'R'))<1e-6,'zero-delta redraw')
   assert.ok(rot.angleTo(m['shoulder.R'].quaternion)<1e-5)
   for(const s of ['L','R']){
     const d=joint(a.rig,'foot.'+s).distanceTo(joint(ref.rig,'foot.'+s))
     assert.ok(d<.006,'moving foot changed by '+d)
   }
   if(i>145)assert.ok(grip(a.rig,'R').distanceTo(grip(ref.rig,'R'))<1e-6)
 }
 a.rig.dispose();ref.rig.dispose()
})

test('hands stay on the actual world-space bin, crate and can grips until the fixed release sample, across character heights and yaw',()=>{
 assert.equal(THROW_DURATION,.8);assert.equal(THROW_RELEASE,.5)
 for(const h of [1.55,baseHeight,1.98]){
  const a=actor(h).rig,o=createEncounterPose(a)
  try{
   a.root.position.set(25.39,.105,-9.12)
   for(const kind of ['bin','crate','can']){
     o.reset()
     let last,release,worst=0,first
     const n=Math.round(THROW_DURATION/dt)
     for(let k=-18;k<n+9;k++){
       const yaw=1.05+k*.006
       a.root.rotation.y=yaw
       const carry=k<0?{kind}:k<=n?{kind,phase:k/n}:undefined
       const pos=poseAt(a,o,(k+18)*dt,undefined,carry)
       if(k>n*THROW_RELEASE){assert.equal(pos,undefined);continue}
       assert.ok(pos?.isVector3&&Number.isFinite(pos.length()),'must return a world-space centre while holding '+kind)
       if(k===0)first=pos
       if(k===n*THROW_RELEASE)release=pos
       if(k< -8)continue
       if(last)assert.ok(last.distanceTo(pos)<.162,kind+' centre jumped')
       last=pos
       for(const s of kind==='can'?['R']:['L','R']){
         const hand=grip(a,s).sub(pos).applyAxisAngle(up,-yaw)
         const sign=s==='L'?1:-1
         const anchor=kind==='bin'?new Vector3(sign*.303,.286,.02):
           kind==='crate'?new Vector3(sign*.303,.102,0):new Vector3(-.039,0,0)
         worst=Math.max(worst,hand.distanceTo(anchor))
       }
     }
     assert.ok(worst<.056,kind+' '+h+' palm missed contact by '+worst)
     assert.ok(local(a,release).z-local(a,first).z>.069,kind+' lacks forward thrust')
     assert.ok(grip(a,'R').y<.105+1.01*h/baseHeight,'hand did not recover')
   }
  }finally{a.dispose()}
 }
})

test('a bin rim stays below the head and clear of the jaw while loading and releasing at all heights',()=>{
 for(const h of [1.55,baseHeight,1.98]){
   const a=actor(h).rig,o=createEncounterPose(a)
   try{
     for(let i=-12;i<=24;i++){
       const c=poseAt(a,o,(i+12)*dt,undefined,i<0?{kind:'bin'}:{kind:'bin',phase:i/48})
       const head=joint(a,'head'),handle=c.clone().add(new Vector3(0,.41,-.33))
       assert.ok(c.y+.5047<head.y-.044,'raised lid at '+h+' and frame '+i)
       assert.ok(handle.distanceTo(head)>.187,'rear handle by head at '+i)
       assert.ok(c.y-.5047>.066,'pavement clearance')
     }
   }finally{a.dispose()}
 }
})
test('throwing a can does not snap the free elbow through the hip during follow-through',()=>{
 const a=actor(baseHeight).rig,o=createEncounterPose(a),joint=a.joints['elbow.L']
 try{
  let previous,max=0
  for(let i=-12;i<=54;i++){
   poseAt(a,o,(i+12)*dt,undefined,i<0?{kind:'can'}:i<=48?{kind:'can',phase:i/48}:undefined)
   if(previous)max=Math.max(max,previous.angleTo(joint.quaternion))
   previous=joint.quaternion.clone()
  }
  assert.ok(max<.61,'elbow discontinuity '+max)
 }finally{a.dispose()}
})

test('consecutive timed attacks re-enter a load smoothly and an interrupted kick keeps the support shoe planted',()=>{
 const a=actor(baseHeight).rig,o=createEncounterPose(a)
 try{
   let last,max=0
   for(let k=0;k<90;k++){
     poseAt(a,o,k*dt,motion('strike',k%30))
     const v=grip(a,'R')
     if(last)max=Math.max(max,last.distanceTo(v))
     last=v
   }
   assert.ok(max<.27,'new strike snapped wrist by '+max)
   o.reset()
   let previous,origin
   for(let k=0;k<48;k++){
     poseAt(a,o,(k+90)*dt,k<19?motion('kick',k):k<36?motion('hit',k-19):undefined)
     const v=joint(a,'foot.R')
     if(previous&&k>=19)assert.ok(previous.distanceTo(v)<.32,'kick interruption discontinuity')
     previous=v
     origin??=joint(a,'foot.L')
     assert.ok(origin.distanceTo(joint(a,'foot.L'))<.009)
   }
 }finally{a.dispose()}
})
