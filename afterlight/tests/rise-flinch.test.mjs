import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {markRebound} from '../src/actors/throw-response.ts'
import {createEncounters} from '../src/life/encounters.ts'

// Compare the exact same throw against a rising and a standing resident.
// Subtract each unhit pose to isolate the response from ongoing movement.
function response(at,kind,variant=6,yaw=0){
 const n={id:7,x:0,y:0,z:1.12,yaw:Math.PI,variant,activity:'browse',browseRemaining:2}
 const game=createEncounters({physics:{sight:()=>100},extendedRise:true})
 const models=['riseHit','rise','hit','idle'].map(role=>{
  const actor=createPerson({variant:n.variant,lod:'high'})
  actor.root.rotation.y=n.yaw
  const overlay=createNpcEncounterPose(actor,{floorTake:true,floorRise:'extended',response:'brace'})
  return {actor,overlay,role}
 })
 const sample=kind==='bin'?at:at+1
 const head=new Vector3(),prior=new Vector3()
 let peak=0,state
 try{
  for(let tick=-103;tick<=Math.max(sample,at+3);tick++){
   if(tick===at)game.onHit({id:n.id,item:kind,kind,x:0,y:1,z:n.z,impulse:14,speed:4})
   game.step(1/60,{x:0,y:0,z:0,yaw:0},[n],{kick:[-103,-60,-17].includes(tick)})
   if(tick<0)continue
   const view=game.npcDrawPose(n)
   for(const {actor,overlay,role} of models){
    let p=view
    if(tick>=at){
     if(tick===at&&(role==='riseHit'||role==='hit'))markRebound(actor.joints.pelvis.parent,kind,n.yaw+yaw)
     if(role==='hit')p=game.npcPose(n.id)
     if(role==='idle')p=undefined
     if(role==='rise')p={...view,riseTick:undefined,action:'down',stage:'recovery',phase:view.riseTick/200,stagePhase:(view.riseTick-110)/90,activeEnd:110/200}
    }
    actor.pose({action:'idle',time:tick/60,speed:0,reacting:!!view,impact:view?.action==='hit'})
    overlay.apply(1/60,p)
   }
   if(tick<at-1)continue
   models[0].actor.joints.head.getWorldPosition(head)
   if(tick>=at)peak=Math.max(peak,head.distanceTo(prior))
   prior.copy(head)
   if(tick===sample)state=measure(models,kind,at,sample)
  }
  return {...state,peak}
 }finally{for(const {actor,overlay} of models){overlay.dispose();actor.dispose()}}
}

function measure(models,kind,at,sample){
  const gains=[]
  for(const name of ['spine','chest','head']){
   const [held,neutral,hit,idle]=models.map(m=>m.actor.joints[name].quaternion.clone())
   const expected=idle.invert().multiply(hit),actual=neutral.invert().multiply(held)
   const angle=expected.angleTo(new Quaternion())
   assert.ok(angle>.001)
   gains.push(actual.angleTo(new Quaternion())/angle)
   assert.ok(actual.angleTo(expected)<angle*.45,'reaction dropped on '+kind+' '+at+' '+name+' gain '+gains.at(-1))
  }
  const [held,neutral]=models.map(m=>m.actor.joints.head.getWorldPosition(new Vector3()))
  const mm=held.distanceTo(neutral)*1000
  assert.ok(mm>6)
  return {kind,at,sample,gains,mm}
}
for(const at of [170,180,190])test('projectile has an immediate visible upper-body response on recovery tick '+at,t=>{
 for(const kind of ['bin','crate','can'])t.diagnostic(JSON.stringify(response(at,kind)))
})

test('a side-on bin strike keeps the head inside the recovery step budget on every body',t=>{
 const peaks=Array.from({length:8},(_,variant)=>response(170,'bin',variant,Math.PI/2).peak)
 t.diagnostic(JSON.stringify({peaks}))
 assert.ok(Math.max(...peaks)<.08)
})
