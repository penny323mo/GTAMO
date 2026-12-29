import {AnimationClip,AnimationMixer,Object3D,Quaternion,QuaternionKeyframeTrack,Vector3,VectorKeyframeTrack} from 'three'
import {combatRig} from './combat-rig.ts'
import {defenceClips,defenceKeys} from './defence-keys.ts'
import {clamp,mix,rotate,smooth,type Arm,type Body} from './encounter-pose-ik.ts'
import {moves,type EncounterPose} from '../life/encounters-pose.ts'

const tracks=[
 ['Hips',0],['Spine',3],['Chest',7],['Head',11],
 ['LeftHand',15],['LeftElbow',18],['RightHand',21],['RightElbow',24]
] as const
const width=27,unit=.0001
function take(index:number){
 const {start,end,name}=defenceClips[index],source=defenceKeys[index]
 const times=Array.from({length:end-start+1},(_,i)=>i/30)
 const channels=tracks.map(([name,offset])=>{
  const rotation=offset>0&&offset<15
  const q=new Quaternion(),v=new Vector3(),values:number[]=[]
  for(let i=0;i<times.length;i++){
   const k=i*width+offset
   if(rotation)values.push(...q.fromArray(source,k).normalize().toArray())
   else values.push(...v.fromArray(source,k).multiplyScalar(unit).toArray())
  }
  return rotation?new QuaternionKeyframeTrack(name+'.quaternion',times,values):
    new VectorKeyframeTrack(name+'.position',times,values)
 })
 // Reserve the last sample for a held block. Playback never wraps to the first.
 return new AnimationClip(name,times.length/30,channels)
}
let clips:AnimationClip[]|undefined
type Arms=readonly {arm:Arm;s:number}[]

/** Only the lead has this bind pose. The mixer owns its private markers;
 * the encounter overlay writes the real skeleton once, before contact IK. */
export function createDefence(actor:Body,arms:Arms){
 if(!combatRig(actor))return
 const j=actor.joints,pelvis=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
 const markers=new Object3D()
 markers.name='ACCAD'
 const keys=tracks.map(([name])=>{
  const node=new Object3D()
  node.name=name;markers.add(node)
  return node
 })
 const mixer=new AnimationMixer(markers)
 clips??=defenceClips.map((_,i)=>take(i))
 const actions=clips.map(clip=>mixer.clipAction(clip))
 let last=-1
 const point=new Vector3(),pole=new Vector3()
 const guard=defenceClips[0],hold=(guard.reference-guard.start)*width
 const contact=arms.map(({s},i)=>({
  wrist:new Vector3().fromArray(defenceKeys[0],hold+15+6*i).multiplyScalar(unit),
  elbow:new Vector3().fromArray(defenceKeys[0],hold+18+6*i).multiplyScalar(unit),
  grip:new Vector3(.136*s,1.435+.017*s,.286+.027*s)
 }))
 return (p:EncounterPose|{action:'watch';elapsed:number},anchor:number)=>{
  const dodge=p.action==='dodge',index=dodge?1:0
  if(index!==last){
   if(last>=0)actions[last].stop()
   actions[index].play()
   last=index
  }
  const [lead,active]=moves.guard
  // The unprotected stance borrows the end of the recorded forearm
  // settlement, below the face. It never enters the combat rules.
  const watch=p.action==='watch'
  const tick=watch?17+2.5*Math.sin(p.elapsed*4.3):clamp(p.phase*(lead+active),0,30)
  // Preserve the turn into the raised guard, then let the forearms settle.
  // The sidestep's apex is frame 34, in the middle of the dodge window.
  const frame=dodge?(p.stage==='windup'?mix(14,24,p.stagePhase):
    p.stage==='active'?mix(24,42,p.stagePhase):mix(42,54,p.stagePhase)):
    Math.min(guard.end,guard.start+.75*tick)
  mixer.setTime((frame-defenceClips[index].start)/30)
  if(!dodge){
   // These are the existing raised-guard pins used by the reply sweep.
   rotate(spine,.116,-.061,0);rotate(chest,.043,-.127,0);rotate(head,-.085,.126,0)
  }
  // Walker keeps braking for several ticks after input locks. The dodge
  // needs its bent-knee stance then too, so the rearward shift can keep
  // both ankles on the unmodified locomotion path.
  pelvis.position.y-=(watch?.037:.052)*(dodge?1:anchor)
  pelvis.position.addScaledVector(keys[0].position,anchor)
  // E19 starts with the hips 49.2 mm behind the ankle midpoint. The
  // baked positions are deltas. Restore the stagger and reserve the
  // 54 mm sweep radius used by replyContact as the upper arm rolls back.
  if(dodge)pelvis.position.z-=.0492+.054
  spine.quaternion.multiply(keys[1].quaternion)
  chest.quaternion.multiply(keys[2].quaternion)
  head.quaternion.multiply(keys[3].quaternion)
  for(let i=0;i<arms.length;i++){
   const {arm,s}=arms[i],pin=contact[i]
   const wrist=keys[4+i*2].position,elbow=keys[5+i*2].position
   if(dodge){
    // Source wrist coordinates are relative to the hips. Arm.reach expects
    // the knuckle in rig space, so add the lifted grip along the forearm.
    point.copy(pelvis.position).add(wrist)
    point.y+=.10;point.z+=.04
    pole.copy(elbow)
   }else{
    point.copy(wrist).sub(pin.wrist).add(pin.grip).add(keys[0].position)
    if(watch){
     point.y-=.122+.033*s
     point.x+=.029*s
     point.z+=.052*s
    }
    pole.copy(elbow).sub(pin.elbow).multiplyScalar(1/.26)
    pole.x+=s*.415;pole.y-=1;pole.z-=.24
   }
   arm.reach(point,watch?.97:1.196,.974,.415,-s*.17)
   const chain=arm.chain
   chain.capture();chain.solve(chain.point,chain.rotation,pole)
  }
  return !watch&&p.stage==='recovery'?1-smooth(0,1,p.stagePhase):1
 }
}
