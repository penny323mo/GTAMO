import {Quaternion,Vector3} from 'three'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {clamp,rotate,smooth,type Body} from './encounter-pose-ik.ts'
export type ResponseOptions={
 response?:'prior'|'disabled'|'load'|'brace'
 onResponseSample?:(name:string,frame:number)=>void
}

// A held defender presents the upper chest and keeps their gaze level.
// Take the incoming load at the shoulders while preserving the ankle solve,
// the actor transform, the simulation's hit tick and the authored fall.
export function createNpcResponse(actor:Body,options?:ResponseOptions){
 const braced=options?.response==='brace'
 if(!braced&&options?.response!=='load')return
 const j=actor.joints,hip=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
 const posture=[hip,spine,chest,head].map(bone=>({bone,rest:new Quaternion(),guard:new Quaternion()}))
 // A narrower coat needs more forward lean to keep the same protective
 // line. Only the upper spine and the opposing head pitch are adjusted.
 const brace=clamp(.18+(1-hip.parent!.scale.x)*1.8,.15,.29)
 const start=new Vector3()
 let guard=0,prepared=false,count=0
 function restore(){
  if(prepared)for(const s of posture)if(s.bone.quaternion.equals(s.guard))s.bone.quaternion.copy(s.rest)
  prepared=false
 }
 function reset(){restore();guard=0}
 function mark(name:string,frame:number,dt:number){
  if(dt>0){count++;options?.onResponseSample?.(name,frame)}
 }
 function apply(dt:number,p?:EncounterPose,t=0,u=0){
  if(!p){guard=0;return}
  const {action,stage,stagePhase:f}=p
  const load=action==='hit'&&!!p.recoil&&(braced||!!p.blow||guard>0)
  const down=action==='down'
  // Only a held, non-attacking guard takes the forward set. The reply
  // owns its stride and returns upright until the guard is established.
  if(action==='guard'&&!p.windupEnd)guard=clamp(guard+dt*15)
  else if(action==='strike'){
   const reach=stage==='windup'?1-smooth(.06,.5,f):0
   if(dt>0)guard=Math.min(guard,reach)
  }else if(!load&&(!down||t>0||u>0)){guard=0;return}
  if(!guard&&!load)return
  for(const s of posture)s.rest.copy(s.bone.quaternion)
  const tilt=brace*guard
  rotate(spine,tilt,0,0)
  rotate(head,-tilt,0,0)
  start.copy(hip.position)
  for(const s of posture)s.guard.copy(s.bone.quaternion)
  prepared=true
  const name=down?'Load down':load?braced?'Brace impact':p.blow?'Load heavy':'Load punch':'Brace guard'
  mark(name,load?p.phase*6/p.activeEnd:down?0:p.phase*(action==='guard'?60:50),dt)
 }
 // The force-dependent clip owns the directional travel. Take it off the
 // generic hip excursion budget first, then resolve the combined turn of
 // ribs, neck and head about the stored stance before contact IK.
 function absorb(t:number,heavy:boolean){
  const gain=prepared?braced?.79:(heavy?.43:.24)*smooth(.12,.59,t):0
  if(gain)hip.position.lerp(start,gain)
  return gain
 }
 function turn(gain:number){
  for(const s of posture)s.bone.quaternion.slerp(s.guard,gain)
 }
 return {apply,absorb,turn,reset,restore,get count(){return count}}
}
