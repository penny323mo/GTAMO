import {Vector3} from 'three'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {clamp,mix,rotate,smooth,type Arm,type Body} from './encounter-pose-ik.ts'
import {combatRig} from './combat-rig.ts'
import {strikeKeys} from './strike-take-keys.ts'

type Clip=keyof typeof strikeKeys
type Mode='cmu'|'prior'|'disabled'
export type StrikeOptions={
 strikeSource?:Mode
 strikeData?:Partial<Record<Clip,Int16Array>>
 onStrikeSample?:(name:string,frame:number)=>void
}
const stride=17
const keys=Object.keys(strikeKeys) as Clip[]
function valid(key:Clip,data:Int16Array|undefined){
 const {start,end,check}=strikeKeys[key]
 if(!(data instanceof Int16Array)||data.length!==((end-start)/2+1)*stride)return false
 let sum=0
 for(const n of data)sum=(Math.imul(sum,31)+n)|0
 return sum===check
}
const verified=keys.every(k=>valid(k,strikeKeys[k].data))
export function createStrikeTake(actor:Body,options?:StrikeOptions){
 const mode=options?.strikeSource??'prior'
 if(mode!=='cmu')return {status:mode}
 if(!combatRig(actor))return {status:'unsupported' as const}
 const supplied=options?.strikeData
 if(supplied?!keys.every(k=>valid(k,supplied[k])):!verified)return {status:'invalid' as const}
 const data=Object.fromEntries(keys.map(k=>[k,supplied?supplied[k]!.slice():strikeKeys[k].data])) as Record<Clip,Int16Array>
 const v=new Float32Array(stride),j=actor.joints,target=new Vector3(),pole=new Vector3()
 let clip:Clip='jab',outbound=false,active=false,t=0,drive=0,weight=0,armWeight=0,dir=1
 function at(frame:number,i:number){return data[clip][(frame-strikeKeys[clip].start)/2*stride+i]*.0001}
 function sample(p:EncounterPose){
  // The low body hook has its own filmed action and lower contact patch.
  if(p.bodyHook||p.action!=='strike'&&p.action!=='counter'&&p.action!=='kick')return
  clip=p.action==='kick'?'kick':p.action==='counter'?'counter':p.offhand?'cross':'jab'
  dir=p.offhand||p.action==='counter'?-1:1
  t=p.stagePhase;outbound=p.stage==='windup';active=p.stage==='active'
  const {start,impact,release,end,name}=strikeKeys[clip]
  const f=outbound?mix(start,impact,t):active?mix(impact,release,t):mix(release,end,t)
  const x=(f-start)/2,a=Math.floor(x),b=Math.min((end-start)/2,a+1),raw=data[clip]
  for(let i=0;i<stride;i++)v[i]=mix(raw[stride*a+i],raw[stride*b+i],x-a)*.0001
  options?.onStrikeSample?.(name,f)
  const from=outbound?start:end,to=outbound?impact:release
  // A target intercepts the moving wrist before unloaded maximum extension.
  // Rebase on the measured guard and impact, never change the simulation clock.
  drive=active?1:clamp((v[10]-at(from,10))/(at(to,10)-at(from,10)))
  weight=outbound?smooth(0,.32,t):active?1:1-smooth(.65,1,t)
  armWeight=outbound?1-smooth(.89,1,t):active?0:smooth(0,.16,t)
  return binding
 }
 function torso(anchor:number){
  const {impact}=strikeKeys[clip]
  const reaches=outbound?1-drive:0
  const hip=j.pelvis!
  const w=weight*anchor
  hip.position.x+=dir*v[0]*w
  hip.position.y+=v[1]*w
  hip.position.z+=(v[2]-.048*reaches)*w
  // Carry the turn after impact instead of freezing both shoulder and pelvis
  // at the instant of contact. One leading side can be reflected to the other.
  const pivot=(v[3]-at(impact,3))*dir
  const swing=(v[4]-at(impact,4))*dir
  const rise=v[7]-at(impact,7)
  rotate(hip,0,pivot*w*.42,0)
  rotate(j.spine!,(rise-.38*drive*reaches)*weight,0,-dir*(v[5]-at(impact,5))*weight)
  rotate(j.chest!,0,(swing*.64-pivot*.42)*weight,0)
 }
 function lead(point:Vector3,plane:Vector3,reach:number,level:number,step:number,progress:number,opening:boolean){
  const {start,impact,release,end}=strikeKeys[clip]
  const from=outbound?start:end,to=outbound?impact:release
  const guard=outbound?.266:dir>0?.337:.25
  const d=drive,a=armWeight
  const lateral=v[8]-mix(at(from,8),at(to,8),d)
  const rise=v[9]-mix(at(from,9),at(to,9),d)
  const lane=dir*(-mix(.192,opening?.03:.051,d)+clamp(lateral,-.12,.075))
  const z=mix(guard,reach,d)+Math.max(0,step)*(progress-d)
  const y=mix(1.42,level,d)+clamp(rise,-.21,.075)
  // ACCAD E4/E7 still own the hook lane and uppercut height. CMU
  // takes the longitudinal stroke and supplies transverse curvature.
  const laneWeight=a*weight
  if(clip==='jab'){
   point.x=mix(point.x,lane,laneWeight)
   point.y=mix(point.y,y,laneWeight)
  }else{
   // The source was filmed from a narrower guard. Preserve the width of
   // the cross and apply the marker's curvature around the established lane.
   point.x+=dir*clamp(lateral,-.12,.075)*laneWeight
   point.y=mix(point.y,y,.3*laneWeight)
  }
  point.z=mix(point.z,z,a)
  const along=clamp(v[16]/Math.max(.06,v[10]))
  plane.x=mix(plane.x,dir*(v[14]-along*v[8]),a)
  plane.y=mix(plane.y,v[15]-mix(v[6],v[9],along),a)
  return d
 }
 function cover(point:Vector3){
  const {impact}=strikeKeys[clip]
  point.x+=dir*(v[11]-at(impact,11))*weight
  point.y+=clamp(v[12]-at(impact,12),-.062,.062)*weight
  point.z+=(v[13]-at(impact,13))*weight
 }
 function balance(arms:readonly {arm:Arm;s:number}[],boundary:number){
  // Keep the same shoe sweep and planted ankle used by the collision query.
  // Map the arm counter-swing and thoracic lean, not the source route drift.
  const {start}=strikeKeys.kick
  const w=weight
  if(!w)return
  const lean=Math.atan2(v[7],v[6])-Math.atan2(at(start,7),at(start,6))
  const turn=v[4]-at(start,4)
  rotate(j.spine!,lean*w*.48,0,-dir*(v[5]-at(start,5))*w)
  rotate(j.chest!,lean*w*.32,dir*turn*w,0)
  rotate(j.head!,-lean*w*.66,-dir*turn*w,0)
  for(const {s,arm} of arms){
   const lead=s===-dir,i=lead?8:11
   const x=dir*(v[i]-at(start,i))
   const z=v[i+2]-at(start,i+2)
   const collar=s>0?j['clavicle.L']!:j['clavicle.R']!
   const upper=s>0?j['elbow.L']!:j['elbow.R']!
   const lower=s>0?j['hand.L']!:j['hand.R']!
   rotate(collar,0,-s*Math.atan2(z,upper.position.length()+lower.position.length())*w,0)
   arm.chain.capture()
   target.copy(arm.chain.point)
   target.x+=x*w
   target.y+=(v[i+1]-at(start,i+1))*w
   target.z=Math.min(boundary,target.z+z*w)
   arm.chain.solve(target,arm.chain.rotation,pole.set(s*(lead?.89:.43),-1,-.24))
  }
 }
 const binding={torso,lead,cover,balance}
 return {status:'cmu' as const,sample}
}
