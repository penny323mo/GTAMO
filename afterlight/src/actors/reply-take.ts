import {Euler,Quaternion,Vector3,type Bone} from 'three'
import {boxingPlayer} from './boxing-player.ts'
import {punchClips,punchKeys} from './punch-keys.ts'
import {clamp,mix,rotate,smooth} from './encounter-pose-ik.ts'
import type {EncounterPose} from '../life/encounters-pose.ts'

// The street rig has no clavicles and takes a real step to the other
// fighter. Map the original right cross into the distance left after the step.
const {frames,hit,release}=punchClips[1]
const source=punchKeys[1]
const start=source[2]/10000,span=source[hit*18+2]/10000-start

class ReplyTake{
 private player=boxingPlayer()
 private axis=new Quaternion()
 private angles=new Euler()
 private pole=new Vector3()
 private weight=0
 private reach=0
 sample(p:EncounterPose){
  const t=p.stagePhase,loading=p.stage==='windup',active=p.stage==='active'
  // On the recorded stationary cross the glove is already moving by
  // frame three. Let the advancing resident get the lead foot down first.
  // Roll the same easing out through recovery as the rear leg steps back.
  const frame=loading?hit*t*(1+t)/2:active?mix(hit,release,t):mix(release,frames-1,t*(2-t))
  const bones=this.player.pose(1,frame)
  this.axis.identity()
  for(let j=0;j<4;j++)this.axis.multiply(bones[j].quaternion)
  this.angles.setFromQuaternion(this.axis,'YXZ')
  this.weight=loading?1-smooth(.6,.86,t):active?0:smooth(.14,.43,t)*(1-smooth(.83,1,t))
  this.reach=clamp((this.player.landmarks[2]-start)/span)
  return this
 }
 trunk(chest:Bone,head:Bone,turn:number){
  // Reflect the global torso rotation back from the player's left cross.
  // Keep the pelvis on the game step and the gaze on the opponent.
  if(!this.weight)return
  const delta=this.weight*(-this.angles.y-turn)
  const pitch=this.weight*(this.angles.x-.25*this.reach)
  const roll=-this.weight*this.angles.z
  rotate(chest,pitch,delta,roll)
  rotate(head,-pitch,-delta,-roll)
 }
 fist(goal:Vector3,lateral:number,level:number,hipZ:number,reach:number){
  if(!this.weight)return
  const a=this.player.landmarks,t=this.reach,w=this.weight
  const x0=source[0]/10000,x1=source[hit*18]/10000
  const y0=source[1]/10000,y1=source[hit*18+1]/10000
  const end=Math.max(0,reach-hipZ)
  const z=mix(Math.min(start,end),end,t)
  goal.x=mix(goal.x,-a[0]+(lateral+x1)*t,w)
  goal.y=mix(goal.y,a[1]+(level-y1)*t,w)
  // While closing, the committed reach is also the forward envelope.
  // An early extension from the source cannot hit a guard before contact.
  goal.z=mix(goal.z,Math.min(goal.z,hipZ+z),w)
  // Elbow displacement from the line between shoulder and wrist.
  this.pole.set(-a[3]+mix(x0,x1,t),a[4]-mix(y0,y1,t),0)
  return this.pole.multiplyScalar(w)
 }
 guard(goal:Vector3,hipZ:number){
  const a=this.player.landmarks,w=this.weight
  goal.x=mix(goal.x,a[6],w)
  goal.y=mix(goal.y,a[7],w)
  goal.z=mix(goal.z,hipZ+a[8],w)
 }
}

// Only one active seek at a time. Its targets are consumed synchronously
// by the limb solver. No per-pedestrian mixers or independent playback clock.
let shared:ReplyTake|undefined
export function replyTake(p:EncounterPose){
 return (shared??=new ReplyTake()).sample(p)
}
