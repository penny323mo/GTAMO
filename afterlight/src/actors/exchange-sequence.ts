import {Quaternion,Vector3} from 'three'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {clamp,mix,rotate,smooth,type Body,type Chain} from './encounter-pose-ik.ts'
import {sequenceKeys} from './exchange-sequence-keys.ts'

type Clip=keyof typeof sequenceKeys
type Attack='cross'|'hook'|'uppercut'
export type SequenceOptions={
 sequence?:'recorded'|'prior'
 sequenceData?:Partial<Record<Clip,Int16Array>>
 onSequenceSample?:(name:string,frame:number)=>void
}
const stride=23
function valid(key:Clip,data:Int16Array|undefined){
 const {start,end,check}=sequenceKeys[key]
 if(!(data instanceof Int16Array)||data.length!==(end-start+1)*stride)return false
 let code=0
 for(const v of data)code=(Math.imul(code,31)+v)|0
 return code===check
}
const names=Object.keys(sequenceKeys) as Clip[]
const verified=names.every(key=>valid(key,sequenceKeys[key].data))
export function sequenceSource(options:SequenceOptions,available:boolean){
 if(options.sequence==='prior'||!available)return
 const supplied=options.sequenceData
 if(supplied?!names.every(k=>valid(k,supplied[k])):!verified)return
 const local=supplied?Object.fromEntries(names.map(k=>[k,supplied[k]!.slice()])):undefined
 let row:Float32Array|undefined
 return (key:Clip,frame:number)=>{
  const clip=sequenceKeys[key],data=local?.[key]??clip.data
  const x=clamp(frame,clip.start,clip.end)-clip.start,i=Math.floor(x)
  const a=stride*i,b=stride*Math.min(i+1,clip.end-clip.start)
  const v=row??=new Float32Array(stride)
  for(let j=0;j<stride;j++)v[j]=mix(data[a+j],data[b+j],x-i)*.0001
  options.onSequenceSample?.(clip.name,x+clip.start)
  return v
 }
}
type Sample=NonNullable<ReturnType<typeof sequenceSource>>

// Keep the support ankle over the ball of the actual trainer as the hip
// turns. The normal strike already rolls it over the toe in pitch.
const vertical=new Vector3(0,1,0)
export function combination(body:Body,source:Sample){
 const j=body.joints,hip=j.pelvis!,pivot=new Vector3(),yaw=new Quaternion()
 let v:Float32Array,free=0,key:Attack,drive=0,loading=false
 function start(p:EncounterPose,anchor:number,rear:Chain,lift:number){
  if(p.action==='counter')key='uppercut'
  else if(p.bodyHook)key='hook'
  else if(p.offhand)key='cross'
  else return false
  const {start,impact,release,end}=sequenceKeys[key]
  const t=p.stagePhase,gather=p.stage==='windup',active=p.stage==='active'
  loading=gather
  const frame=gather?mix(start,impact,t):active?mix(impact,release,t):mix(release,end,t)
  v=source(key,frame)
  // Pin the impact point throughout the established contact window. The
  // filmed wrist path is free during preparation and the return to guard.
  free=gather?smooth(0,.32,t)*(1-smooth(key==='hook'?.47:.64,1,t)):active?0:
    smooth(.015,.41,t)*(1-smooth(.51,.9,t))
  const load=anchor*free
  hip.position.x+=clamp(v[0]*.44,-.063,.063)*load
  hip.position.y+=v[1]*.59*load
  hip.position.z+=v[2]*.30*load
  rotate(hip,0,.155*v[4]*load,0)
  const unwind=key==='uppercut'&&gather?.60:1
  rotate(j.spine!,v[8]*.35*free,.09*v[3]*free*unwind,-v[6]*.21*free)
  rotate(j.chest!,-v[7]*.52*free,.18*v[3]*free*unwind,-v[6]*.32*free)
  drive=gather?smooth(.21,.96,t):active?1:1-smooth(.12,.88,t)
  const foot=drive*(1-smooth(.02,.17,body.motion?.speed??0))*(1-smooth(0,.018,lift))
  if(foot&&p.contact&&Math.abs(rear.point.y-.0883712)<.082){
   const force=clamp(v[5]/.059)
   const turn=clamp(v[4],-1.2,1.2)*(.154+.073*force)*foot
   yaw.setFromAxisAngle(vertical,turn)
   pivot.set(0,-.0883712,.143).applyQuaternion(rear.rotation)
   rear.point.add(pivot).sub(pivot.applyQuaternion(yaw))
   rear.rotation.premultiply(yaw)
  }
  return true
 }
 function hand(target:Vector3,pole:Vector3,lead:boolean){
  const i=lead?13:18,hook=key==='hook',upper=key==='uppercut'
  // Rebase the marker paths onto the courier's hips. Keep the measured
  // release height relative to his guard even on the shorter resident rig.
  if(lead){
   const side=hook?-1:1
   const lane=clamp(v[i]*side,.045,.49)
   const path=hip.position.y+(upper&&loading?clamp(v[i+1]+.114,.196,.275):v[i+1]+.105)
   target.x=mix(target.x,side*(lane+(hook?.16:.08)),(hook?.59:.75)*free)
   target.y=mix(target.y,path,.8*free)
   target.z=mix(target.z,hip.position.z+Math.max(.27,v[i+2]+.09),.72*free)
  }else{
   target.x=mix(target.x,v[i],.44*free)
   target.y=mix(target.y,hip.position.y+Math.max(.52,v[i+1]+.19),.65*free)
   target.z=mix(target.z,hip.position.z+clamp(v[i+2]+.13,.23,.5),.49*free)
  }
  const bend=.42*free+.22*drive
  pole.x=mix(pole.x,v[i+3],bend);pole.y=mix(pole.y,v[i+4],bend)
 }
 return {start,hand}
}

// The source clips start in compression. The simulation presents the
// existing contact pose first, then the shoulder and head can yield.
export function fistReaction(body:Body,source:Sample){
 const j=body.joints
 let v:Float32Array,w=0,swap=1,fold=false
 function begin(side:number,bodyHook:boolean,t:number,u:number){
  fold=bodyHook;swap=side
  const key=fold?'chest':'head',clip=sequenceKeys[key]
  v=source(key,u>0?mix(clip.release,clip.end,u):clip.release*t)
  w=smooth(.515,1.19,t+u)*(1-smooth(.16,.99,u))
  const tilt=v[9]*w,swing=(v[6]+v[10])*side*w
  const hip=j.pelvis!
  hip.position.x+=v[6]*side*.52*w
  hip.position.y+=fold?v[1]*2*w:0
  hip.position.z+=v[2]*.72*w
  rotate(j.spine!,fold?tilt*.03:tilt*.13,swing*.37,-tilt*.21*side)
  rotate(j.chest!,fold?-tilt*.055:tilt*.23,tilt*.43*side,-tilt*.34*side)
  rotate(j.head!,fold?tilt*.13:tilt*.32,v[10]*side*w,.22*tilt*side)
  return true
 }
 function hand(target:Vector3,s:number){
  const i=s*swap<0?13:18
  target.x+=v[i]*swap*w
  target.y+=v[i+1]*w*(fold?-.72:.81)
  target.z+=v[i+2]*w*(fold?-.63:.8)
 }
 return {begin,hand}
}
