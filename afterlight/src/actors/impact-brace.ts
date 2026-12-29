import {Quaternion,Vector3,type SkinnedMesh} from 'three'
import {figureSurface} from './figure-adapter.ts'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {clamp,mix,rotate,smooth,type Arm,type Body} from './encounter-pose-ik.ts'

// The ped can still be facing along the pavement when hit. Resolve the
// incoming bearing against the *drawn* root on each sample. Nothing here
// translates the actor, advances the clock or moves either ankle target.
export function createImpactBrace(actor:Body){
 const j=actor.joints,hip=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
 const aim=new Vector3()
 let side=1,shield=0,ribs=0,turn=0
 function absorb(p:EncounterPose,t:number,u:number){
  const angle=p.yaw-actor.root.rotation.y,x=Math.sin(angle),z=Math.cos(angle)
  side=p.recoil!
  const hook=!!p.bodyHook,heavy=p.blow
  const force=heavy?clamp(heavy.damage/22,1,1.21)*(1-.12*smooth(1.18,1.79,heavy.gap)):1
  // The shoulders are checked first. The knees and pelvis catch up later,
  // while the face tucks back under the raised hand. A low hook closes the
  // ribs over the struck flank rather than throwing the chin into the air.
  const shock=smooth(0,1,t)*(1-smooth(.04,.81,u))
  const catchUp=smooth(.16,1.45,t+2*u)*(1-smooth(.36,1,u))
  const tuck=smooth(.68,1.76,t+2*u)*(1-smooth(.52,1,u))
  const shift=(heavy?.242*force:hook?.271:.146)*catchUp
  const across=side*(hook?.078:.051)*catchUp
  hip.position.x-=shift*x+across*z
  hip.position.z-=shift*z-across*x
  hip.position.y-=(heavy?.157:hook?.153:.096)*catchUp
  const pitch=hook?.33*catchUp-.17*shock+.44*tuck:-(heavy?.54*force:.37)*shock+(heavy?.27:.23)*tuck
  const roll=side*(hook?.35:.265)*shock
  turn=-side*(hook?.46:.40)*shock
  rotate(hip,.09*pitch*z,.15*turn,.09*roll*z)
  rotate(spine,.58*pitch*z,.41*turn,.57*(roll*z-pitch*x))
  rotate(chest,.33*pitch*z,.44*turn,.34*(roll*z-pitch*x))
  rotate(head,(hook?.19*catchUp:-.21*shock+.31*tuck)*z,.32*turn,.17*roll)
  shield=smooth(.3,1,t)*(1-smooth(.46,1,u))
  ribs=hook?1:heavy?.58*tuck:0
 }
 function hand(target:Vector3,s:number,shoulder:Vector3){
  // Keep the near elbow over the struck side. Follow the actual moving
  // shoulder rather than aiming both fists back at the resting guard.
  const near=side===s
  const high=near?.083:.145
  const drop=(near?.297:-.018)*ribs
  aim.set(shoulder.x-s*(near?.054:.086)+.115*turn,shoulder.y+high-drop,
   shoulder.z+(near?.181:.215)+.046*ribs)
  target.lerp(aim,.91*shield)
 }
 function reply(p:EncounterPose,anchor:number,limbs:readonly {s:number;arm:Arm}[]){
  const angle=p.blow!.yaw-actor.root.rotation.y,x=Math.sin(angle),z=Math.cos(angle)
  const t=p.stage==='active'?p.stagePhase:1,u=p.stage==='active'?0:p.stagePhase
  const shock=(.60+.40*smooth(.06,.85,t))*(1-smooth(.11,.88,u))
  const sink=smooth(.07,1.48,t+2*u)*(1-smooth(.41,1,u))
  const rear=.168*sink*anchor
  hip.position.x-=x*rear;hip.position.z-=z*rear
  hip.position.y-=.134*sink*anchor
  const bend=.52*shock-.15*sink*u
  rotate(hip,-.11*bend*z,-.11*shock,.11*bend*x)
  rotate(spine,-.53*bend*z,-.19*shock,.53*bend*x+.13*shock)
  rotate(chest,-.36*bend*z,-.24*shock,.36*bend*x)
  rotate(head,(-.205*shock+.24*sink*u)*z,.084*shock,.145*shock*x)
  for(const {s,arm} of limbs){
   const raised=1-smooth(.65,1,u)
   aim.set(hip.position.x+s*mix(.253,.173,raised)-.136*x*shock,
    hip.position.y+.27+(.17+.052*s)*raised,hip.position.z+.244-.133*z*shock+.046*s)
   arm.reach(aim,1.08,.94,.55,-s*.16)
  }
  return 1-.53*smooth(.6,1,u)
 }
 // Keep the reach solve in charge of both knuckles. Load the rear leg
 // during preparation, then let the shoulder pass the stopped hand as
 // the elbow folds. Nothing carries across an unconfirmed strike.
 let fold=0
 function drive(p:EncounterPose,anchor:number,dir:number,close:number){
  // E5 already supplies the full level change and outside elbow arc.
  if(p.bodyHook){fold=0;return}
  const t=p.stagePhase,contact=p.contact!.impactPhase
  const load=p.stage==='windup'?smooth(.01,.39,t)*(1-smooth(.33,.95,t)):0
  const after=contact===undefined?0:p.phase-contact
  const finish=smooth(0,.13,after)*(1-smooth(.19,.48,after))
  fold=smooth(.021,.19,after)*(1-smooth(.21,.435,after))
  const room=1-.84*close
  const torque=dir*(.28*room*finish-.30*load)
  hip.position.x+=dir*(.04*finish-.051*load)*anchor
  hip.position.y-=(.069*load+.052*finish)*anchor
  hip.position.z+=(.043*room*finish-.061*load)*anchor
  rotate(hip,0,.46*torque*anchor,0)
  rotate(spine,.051*load+.049*finish,.34*torque,dir*(.098*load-.087*finish))
  rotate(chest,.055*finish,.2*torque,dir*(.076*load-.054*finish))
 }
 function release(target:Vector3,s:number){
  target.x+=s*.068*fold
  target.y+=.043*fold
  target.z-=.178*fold
 }
 // When the lunge exceeds a flat rear leg's reach, roll over the real
 // tread. The ankle travels by the integral of its height above the
 // ground as the shoe turns. Keep the lead sole and hand solve untouched.
 const socket=new Vector3(),offset=new Vector3(),pivot=new Quaternion(),across=new Vector3(1,0,0)
 let shoe:SkinnedMesh|undefined,rocker:Vector3[]=[]
 function support(ankle:Vector3,rotation:Quaternion){
  if((actor.motion?.speed??0)>.18||Math.abs(rotation.x)+Math.abs(rotation.z)>.004)return
  const foot=j['foot.R']!,length=foot.position.length()+j['knee.R']!.position.length()-.0001
  socket.copy(j['thigh.R']!.position).applyQuaternion(hip.quaternion).add(hip.position)
  let gap=socket.distanceTo(ankle)-length
  if(gap<=0)return
  const mesh=figureSurface(actor.root,'Trainers')
  if(!mesh)return
  if(mesh!==shoe){
   shoe=mesh;rocker=[]
   const inverse=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(foot)]
   if(!inverse)return
   const {position}=mesh.geometry.attributes
   const origin=new Vector3().setFromMatrixPosition(inverse.clone().invert())
   let distance=0,last=0
   for(let i=0;i<=12;i++){
    const pitch=i*.05,c=Math.cos(pitch),s=Math.sin(pitch)
    let h=0
    for(let k=0;k<position.count;k++){
     if(position.getX(k)>0||position.getY(k)>.065)continue
     h=Math.max(h,c*(origin.y-position.getY(k))+s*(position.getZ(k)-origin.z))
    }
    if(i)distance+=(h+last)*.025
    rocker.push(new Vector3(pitch,h,distance));last=h
   }
  }
  if(!rocker.length||Math.abs(ankle.y-rocker[0].y)>.003)return
  for(let i=1;i<rocker.length;i++){
   const prev=rocker[i-1],next=rocker[i]
   offset.set(0,next.y-rocker[0].y,next.z).applyQuaternion(rotation).add(ankle)
   const d=socket.distanceTo(offset)-length
   if(d<=0){
    const w=gap/(gap-d)
    offset.set(0,mix(prev.y,next.y,w)-rocker[0].y,mix(prev.z,next.z,w))
    ankle.add(offset.applyQuaternion(rotation))
    rotation.multiply(pivot.setFromAxisAngle(across,mix(prev.x,next.x,w)))
    return
   }
   gap=d
  }
 }
 return {absorb,hand,reply,drive,release,support}
}
