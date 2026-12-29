import {Vector3} from 'three'
import {Arm,Chain,smooth} from './encounter-pose-ik.ts'
import {createMotionRig,residentSize} from './person.ts'
import {createReplyMotion,setReplyPose} from './reply-contact.ts'
import {moves,sample,type Motion,type StrikeContact} from '../life/encounters-pose.ts'

// Simulate the existing reply on an unrendered skeleton. A counter opens
// at the end of the lunge and stays available while the resident steps
// back. The local aim point must follow that step through recovery.
function predictionRig(){
 const rig=createMotionRig(),frame=rig.root,j=rig.joints
 const limbs=(['L','R'] as const).map(side=>({
  leg:new Chain(frame,j['thigh.'+side],j['knee.'+side],j['foot.'+side]),
  arm:new Arm(rig,frame,side),s:side==='L'?1:-1
 }))
 const pose=createReplyMotion(rig,limbs),spot=new Vector3()
 return (motion:Motion,variant:number,age:number,scale:number,rise:number)=>{
  const {height,width}=residentSize(variant)
  const action=sample({...motion,age})
  setReplyPose(action,motion)
  frame.scale.set(width,height,width)
  rig.reset();rig.pose({time:0,speed:0,action:'idle'})
  for(const limb of limbs)limb.leg.capture()
  if(!pose(action))return
  // The hand comes up under the jaw. A short arm or a high kerb
  // redirects it to the guarded ribs on the same incoming line.
  j.head.localToWorld(spot.set(-.012,.06,.081))
  if(spot.y+rise>1.546*scale){
   j.chest.localToWorld(spot.set(-.078,.117,.106))
   const low=Math.max(0,(spot.y+rise-1.407*scale)/height)
   if(low>0)j.chest.localToWorld(spot.set(-.078,.117-Math.min(.18,low),.108))
  }
  // At the first contact the resident has just started to settle
  // out of this reply and into the hit guard (one 60 Hz tick).
  spot.z-=Math.max(0,spot.z-.155)*smooth(0,.126,1/60)
  return {depth:spot.z,level:spot.y,x:-spot.x}
 }
}

export function createCounterAim(){
 let measure:ReturnType<typeof predictionRig>|undefined
 let owner:Motion|undefined,source:StrikeContact|undefined,when=-1
 let target:StrikeContact['counterAim'],size=0,step=0,build=-1
 return (move:Motion,reply:Motion|undefined,variant=0,scale=1,rise=0)=>{
  if(!reply?.landed||!reply.contact||reply.name!=='reply')return
  const age=reply.age+Math.max(0,moves.counter[0]-move.age)
  const [start,hit,release]=moves.reply
  if(age>=start+hit+release)return
  if(owner!==move||reply.contact!==source||age!==when||scale!==size||rise!==step||variant!==build){
   owner=move;source=reply.contact;when=age;size=scale;step=rise;build=variant
   target=(measure??=predictionRig())(reply,variant,age,scale,rise)
  }
  return target
 }
}
