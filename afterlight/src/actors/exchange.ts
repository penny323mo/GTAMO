import {Quaternion,Vector3,type Bone} from 'three'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {clamp,mix,smooth,type Body} from './encounter-pose-ik.ts'
import type {StrikeOptions} from './strike-take.ts'
import {sequenceSource,type SequenceOptions} from './exchange-sequence.ts'
import {jabKeys,jabMeta,knockbackKeys,knockbackMeta} from './exchange-keys.ts'

type Take='jab'|'knockback'
type Mode='enabled'|'legacy'|'disabled'
export type ExchangeOptions=SequenceOptions&StrikeOptions&{
 mode?:Mode
 data?:Partial<Record<Take,Int16Array>>
 onSample?:(clip:string,frame:number)=>void
}
const stride=30
const meta={jab:jabMeta,knockback:knockbackMeta}
const original={jab:jabKeys,knockback:knockbackKeys}
function valid(k:Take,source:Int16Array){
 const {start,end,check}=meta[k]
 if(!(source instanceof Int16Array)||source.length!==(end-start+1)*stride)return false
 let code=0
 for(const v of source)code=(Math.imul(code,31)+v)|0
 return code===check
}
const verified={jab:valid('jab',jabKeys),knockback:valid('knockback',knockbackKeys)}
// Share only the immutable baked samples. The selected source, cursor,
// callback and temporary pose belong to one character, never the scene.
export function exchange(options:ExchangeOptions={}){
 const mode=options.mode??'enabled'
 function status(key:Take){
  if(mode!=='enabled')return mode
  const ok=options.data?valid(key,options.data[key]!):verified[key]
  return ok?'enabled':'invalid'
 }
 const takes={jab:status('jab'),knockback:status('knockback')}
 function copy(key:Take){return takes[key]==='enabled'?options.data![key]!.slice():undefined}
 const source=options.data?{jab:copy('jab'),knockback:copy('knockback')}:original
 let pose:Float32Array|undefined
 function sample(key:Take,frame:number){
  if(takes[key]!=='enabled')return
  const {start,end,name}=meta[key],data=source[key]!
  const index=clamp(frame,start,end)-start,i=Math.floor(index)
  const a=i*stride,b=Math.min(i+1,end-start)*stride
  const v=pose??=new Float32Array(stride)
  for(let n=0;n<stride;n++)v[n]=mix(data[a+n],data[b+n],index-i)*.0001
  options.onSample?.(name,start+index)
  return v
 }
 const sequence=sequenceSource(options,takes.jab==='enabled'&&takes.knockback==='enabled')
 const sequenceStatus=mode!=='enabled'?mode:options.sequence==='prior'?'prior':sequence?'recorded':'invalid'
 return {takes,sample,sequence,sequenceStatus}
}
export type Exchange=ReturnType<typeof exchange>

const delta=new Quaternion(),identity=new Quaternion()
function angle(b:Bone,v:Float32Array,i:number,weight:number,side=1){
 delta.fromArray(v,i).normalize()
 delta.y*=side;delta.z*=side
 b.quaternion.multiply(delta.slerp(identity,1-weight))
}

/** E1 is aligned at the left arm's measured maximum reach (frame 35).
 * Mirror in the bake, keep the original step and pin the knuckles for
 * the contact window. The leading wrist unloads before the hip squares up. */
export function openingJab(body:Body,source:Exchange){
 const j=body.joints
 let weight=0,v:Float32Array|undefined
 function start(p:EncounterPose,anchor:number){
  const t=p.stagePhase,prep=p.stage==='windup',hold=p.stage==='active'
  // Spread the BVH's two fastest frames over the available release ticks.
  const f=prep?mix(26,35,t)+4*t*(1-t):hold?mix(35,37,t):mix(37,55,t)
  v=source.sample('jab',f)
  if(!v)return
  weight=prep?1-smooth(.65,1,t):hold?0:smooth(0,.22,t)*(1-smooth(.52,.86,t))
  const load=weight*anchor
  const hip=j.pelvis!
  hip.position.x+=v[0]*.72*load
  hip.position.y+=v[1]*.78*load
  hip.position.z+=v[2]*.32*load
  angle(hip,v,3,.29*load)
  angle(j.spine!,v,7,.29*weight)
  angle(j.chest!,v,11,.51*weight)
  return true
 }
 function reach(stroke:number){
  if(!v)return stroke
  // Source wrist travel along the calibrated forward axis is 37 cm.
  // Keep the slower preparation, the sharp release and a bent recovery.
  return mix(stroke,clamp(v[21]/.37),weight*.42)
 }
 function arm(point:Vector3,plane:Vector3,lead:boolean){
  if(!v)return
  const i=lead?19:24
  point.x+=v[i]*weight*.57
  point.y+=v[i+1]*weight*.44
  if(!lead)point.z+=v[i+2]*weight*.63
  // The knuckle is pinned on impact, the elbow can still rotate around it.
  plane.x=mix(plane.x,v[i+3],.36)
  plane.y=mix(plane.y,v[i+4],.36)
 }
 return {start,reach,arm}
}

/** Only the airborne take's leading recoil is usable on a live pedestrian.
 * Keep both existing leg constraints and let the separate down/get-up action
 * own the fall. Resolve the incoming ray in the resident's current frame. */
export function receiveBlow(body:Body,source:Exchange['sample']){
 let row:Float32Array|undefined,weight=0,arms=0
 const j=body.joints
 function yieldBody(hit:NonNullable<EncounterPose['blow']>,t:number,u:number,side:number){
  row=source('knockback',4*t+6*u)
  if(!row)return
  const dir=hit.yaw-body.root.rotation.y
  const strength=clamp(hit.damage/22,.65,1.24)*(1-.24*smooth(1.15,1.79,hit.gap))
  weight=strength*smooth(0,.73,t)*(1-smooth(.16,.91,u))
  // Both forearms are already rising into guard. Let the chest yield
  // first, then carry the hands with it, avoiding a doubled first lift.
  arms=weight*smooth(.64,1.28,t+3*u)
  const reach=row[2]*weight,hip=j.pelvis!
  hip.position.x+=reach*.072*Math.sin(dir)+row[0]*side*.14*weight
  hip.position.z+=reach*.068*Math.cos(dir)
  hip.position.y-=Math.abs(row[1])*.055*weight
  angle(hip,row,3,.046*weight,side)
  angle(j.spine!,row,7,.33*weight,side)
  angle(j.chest!,row,11,.069*weight,side)
  angle(j.head!,row,15,.41*weight,side)
  return true
 }
 function hands(target:Vector3,s:number,side:number){
  if(!row)return
  const i=s*side<0?19:24
  target.x+=row[i]*.21*side*arms
  target.y+=row[i+1]*.20*arms
  target.z+=row[i+2]*.094*arms
 }
 return {yieldBody,hands}
}
