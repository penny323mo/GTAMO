import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {sample} from '../src/life/encounters-pose.ts'

function series(name,alias){
 const {root,rig}=actor(baseHeight)
 const frames=[],takes=[]
 try{
  if(alias)for(const [id,j] of Object.entries(rig.joints))j.name='guest-'+id
  const layer=createEncounterPose(rig,{onSample:(key,frame)=>takes.push([key,frame])})
  for(let age=0;age<24;age++){
   const p=sample({name,age,yaw:0})
   if(name==='strike')p.contact={gap:1.08,rise:0,engaged:false,yaw:0,variant:1}
   rig.pose({action:'idle',time:age/60,speed:0})
   layer.apply(1/60,p)
   root.updateMatrixWorld(true)
   frames.push(['pelvis','chest','head','clavicle.L','elbow.R','hand.R','hand.L'].flatMap(k=>rig.joints[k].matrixWorld.toArray()))
  }
  return {frames,takes}
 }finally{rig.dispose()}
}
for(const name of ['strike','guard','dodge'])test('semantic '+name+' binding survives joint renaming',()=>{
 const baseline=series(name,false),guest=series(name,true)
 if(name==='strike'){
  assert.equal(guest.takes.length,baseline.takes.length)
  assert.ok(guest.takes.length>0)
 }
 const error=Math.max(...guest.frames.map((frame,i)=>Math.max(...frame.map((v,k)=>Math.abs(v-baseline.frames[i][k])))))
 assert.ok(error<1e-6,'changing source bone names changed the drawn pose by '+error)
})
