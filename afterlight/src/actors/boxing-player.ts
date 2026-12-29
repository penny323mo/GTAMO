import {
 AnimationClip,AnimationMixer,Group,LoopOnce,Object3D,Quaternion,Vector3,QuaternionKeyframeTrack,VectorKeyframeTrack
} from 'three'
import {ringBones,ringKeys} from './boxing-keys.ts'
import {combatRig} from './combat-rig.ts'
import {hookMeta,hookKeys} from './bodyhook-keys.ts'
import {PunchTake} from './punch-take.ts'
import {punchClips,punchKeys} from './punch-keys.ts'

import type {EncounterPose} from '../life/encounters-pose.ts'
import {smooth,type Body} from './encounter-pose-ik.ts'

// Share immutable clips across the character's lifetimes. A single action
// binds the skeletal pose and reach landmarks to precisely the same time.
// Map the tight E10 hook to the three phases of the CC0 strike.
function loadTakes(){
 return punchClips.map(({name,frames,hit,release},index)=>{
  const times=Float32Array.from({length:frames},(_,i)=>i/30)
  const {start,impact,release:out,end}=hookMeta
  const knots=index!==2?times:Float32Array.from({length:end-start+1},(_,i)=>{
   const k=i+start
   const frame=k<=impact?hit*i/(impact-start):k<=out?
    hit+(release-hit)*(k-impact)/(out-impact):
    release+(frames-1-release)*(k-out)/(end-out)
   return frame/30
  })
  const keys=index===2?hookKeys:ringKeys[index],q=new Quaternion()
  const tracks=ringBones.map((bone,column)=>{
   const angles=new Float32Array(4*knots.length)
   for(let i=0;i<knots.length;i++)
    q.fromArray(keys,4*(i*ringBones.length+column)).normalize().toArray(angles,i*4)
   return new QuaternionKeyframeTrack(bone+'.quaternion',knots,angles)
  })
  return new AnimationClip(name,times[frames-1],[
   new VectorKeyframeTrack('.landmarks',times,Float32Array.from(punchKeys[index],v=>v*.0001)),...tracks
  ])
 })
}
let takes:AnimationClip[]|undefined
// The mixer has its own pose buffer: its saved bind pose must never be
// restored over the walker's advancing foot locks or an interrupted hit.
export function boxingPlayer(){
 const root=Object.assign(new Group(),{landmarks:new Array<number>(18).fill(0)})
 const mixer=new AnimationMixer(root)
 const bones=ringBones.map(name=>{const slot=new Object3D();slot.name=name;root.add(slot);return slot})
 const actions=(takes??=loadTakes()).map(clip=>{
  const action=mixer.clipAction(clip).setLoop(LoopOnce,1)
  action.clampWhenFinished=true
  return action
 })
 let active=-1
 return {
  bones,landmarks:root.landmarks,
  pose(index:number,frame:number){
   if(active!==index){
    actions[active]?.stop()
    active=index
    actions[index].reset().play()
   }
   const action=actions[index]
   action.time=Math.min(frame/30,action.getClip().duration)
   // Simulation owns action time. Replaying a draw is a seek, not a step.
   mixer.update(0)
   return bones
  }
 }
}

/** One Three action drives the FK and the IK measurements on the same clock.
 * The reach solver gets final say on the knuckles, cover hand and toes at
 * impact. Neck and head are not part of those kinematic chains. */
export function boxingLayer(actor:Body){
 const binding=combatRig(actor)
 if(!binding)return
 const joints=binding
 const player=boxingPlayer(),take=new PunchTake(player.landmarks)
 const trunk=new Quaternion(),source=new Quaternion(),target=new Quaternion(),local=new Quaternion()
 const a=new Quaternion(),b=new Quaternion(),axis=new Vector3(1,0,0)
 const elbow=new Vector3(),wrist=new Vector3(),shaft=new Vector3()
 const armFrame=new Quaternion(),forward=new Vector3(0,0,1)
 // Transport the recorded elbow plane to the reach solver's arm axis.
 // Avoid normalising a near-zero bend into a spurious elbow flip at full extension.
 function elbowPlane(side:number){
  const i=side>0?6:10
  armFrame.identity()
  for(let k=0;k<4;k++)armFrame.multiply(player.bones[k].quaternion)
  armFrame.multiply(player.bones[i].quaternion).multiply(player.bones[i+1].quaternion)
  elbow.copy(joints[i+2].position).applyQuaternion(armFrame)
  armFrame.multiply(player.bones[i+2].quaternion)
  wrist.copy(joints[i+3].position).applyQuaternion(armFrame)
  shaft.addVectors(elbow,wrist).normalize()
  elbow.addScaledVector(shaft,-shaft.dot(elbow))
  elbow.applyQuaternion(armFrame.setFromUnitVectors(shaft,forward))
  return elbow
 }
 return {
  elbowPlane,
  sample(p:EncounterPose){
   const index=p.action==='counter'?1:p.bodyHook?2:p.offhand?1:0
   const {frames,hit,release}=punchClips[index]
   const t=p.stagePhase
   const path=index===2?t:t<.3?t*.5:.15+(t-.3)*.85/.7
   const frame=p.stage==='windup'?hit*path:p.stage==='recovery'?
    release+(frames-1-release)*t:hit+(release-hit)*t
   player.pose(index,frame)
   return take.sample(p,index)
  },
  resolve(p:EncounterPose,taskSpace=false){
   const t=p.stagePhase,gather=p.stage==='windup',returning=p.stage==='recovery'
   const free=gather?1-smooth(0,.74,t):returning?smooth(.02,.45,t)*(1-smooth(.45,.73,t)):0
   const gaze=returning?1-smooth(.45,.73,t):1
   if(free)for(let i=1;i<joints.length;i++){
    // Contact-space strokes keep the measured lead arm through recoil.
    // Preserve FK on the covering arm during the transition out of a run.
    if(taskSpace&&(i<6||(p.offhand||p.action==='counter'?i<10:i>=10)))continue
    if(gather&&i<=3||i===4||i===5)continue
    joints[i].quaternion.slerp(player.bones[i].quaternion,free)
   }
   // Use the captured head direction in character space. Copying local neck
   // angles directly would double the torso rotation of the reach solver.
   // Keep the fighter's focus inside a shoulder-width cone at the opponent.
   if(!gaze)return
   trunk.identity();source.identity()
   for(let i=0;i<4;i++){
    trunk.multiply(joints[i].quaternion)
    source.multiply(player.bones[i].quaternion)
   }
   const neck=player.bones[4].quaternion,head=player.bones[5].quaternion
   source.multiply(neck).multiply(head)
   const range=Math.max(.8,p.contact?.gap??1)
   const aim=Math.atan2((p.bodyHook?.24:.105)-(p.contact?.rise??0),range)
   target.setFromAxisAngle(axis,Math.max(-.1,Math.min(.25,aim)))
   const cone=Math.atan2(.16,range)
   target.slerp(source,Math.min(1,cone/Math.max(.0001,target.angleTo(source))))
   local.copy(trunk).invert().multiply(target)
   b.copy(head).invert().premultiply(local)
   a.copy(neck).slerp(b,.6)
   b.copy(a).invert().multiply(local)
   joints[4].quaternion.slerp(a,gaze)
   joints[5].quaternion.slerp(b,gaze)
  }
 }
}
