import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounters} from '../src/life/encounters.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'

const dt=1/60,point=b=>b.getWorldPosition(new Vector3())
const game=()=>createEncounters({physics:{sight:()=>Infinity}})
const player={x:0,y:0,z:0,yaw:0}
const target=(z,id=3)=>({id,x:0,y:0,z,yaw:Math.PI,visible:true})
for(const h of [1.55,baseHeight,1.98])for(const gap of [.68,1.10,1.37]){
 test('a planted third body hook between alternating straights '+[h,gap],t=>{
  const g=game(),n=target(gap),{rig:a}=actor(h),layer=createEncounterPose(a)
  t.after(()=>a.dispose())
  const hits=[],glove=[],hip=[]
  for(let k=0;k<150;k++){
   g.step(dt,player,[n],{punch:k===0||k%30===19})
   const p=g.playerPose
   a.root.rotation.y=g.turns.hero??0
   a.pose({speed:0,time:k*dt,action:'idle'})
   layer.apply(dt,p);a.root.updateMatrixWorld(true)
   if(g.hud.impact?.chain>hits.length){
    const i=g.hud.impact
    hits.push([k,i.damage,!!p.offhand,!!p.bodyHook])
   }
   glove.push(point(a.root.getObjectByName('RightHandMiddle1')))
   hip.push(point(a.joints.pelvis))
  }
  const tests=Array.from({length:10},(_,k)=>k)
  const level=glove[130].y-glove[70].y
  const arc=Math.max(...tests.map(i=>glove[120+i].x-glove[60+i].x))
  const drop=Math.max(...tests.map(i=>hip[120+i].y-hip[60+i].y))
  t.diagnostic(JSON.stringify({h,gap,level,arc,drop,hits}))
  assert.deepEqual(hits,[[10,14,false,false],[40,14,true,false],[70,14,false,true],
    [100,14,true,false],[130,4,false,false]])
  assert.ok(level>.12&&arc>.06&&drop>.025)
  assert.ok(Math.abs(hip[89].y-hip[119].y)<.016)
 })
}
for(const kind of ['swap','new identity','miss','kick','cancel']){
 test('a '+kind+' cannot borrow a two-hit body hook',()=>{
  const g=game(),victim=target(1.14),other=target(1.1,kind==='new identity'?3:4)
  let data=[victim],last=false
  for(let k=0;k<=75;k++){
   if(kind==='miss'&&k===31)victim.z=2.3
   if(kind==='miss'&&k===47)victim.z=1.14
   if(k===50){
    if(kind==='cancel')g.cancel()
    if(kind==='swap'||kind==='new identity')data=[other]
   }
   const kick=kind==='kick'&&k===19
   g.step(dt,player,data,{punch:k===0||k===19&&!kick||k===49||k===60,kick})
   if(g.playerPose?.bodyHook)last=true
  }
  assert.equal(last,false)
 })
}
