import {Quaternion,Vector3,type Object3D} from 'three'
import {cmuTakes} from './cmu-takes.ts'
import {vaultKeys} from './vault-keys.ts'
import {captureJoints} from './player-takes.ts'
import {authorParents} from './author-takes.ts'
import type {AuthorGround} from './author-ground.ts'
import type {Joint} from './humanoid.ts'
import type {Motion} from './locomotion.ts'
import type {PersonState} from './person.ts'
import type {PlayerCapture} from './player-capture.ts'

type Clip=typeof vaultKeys[number]
type Key=typeof captureJoints[number]
type Pose=Record<Key,Quaternion>
const angles=()=>Object.fromEntries(captureJoints.map(k=>[k,new Quaternion()])) as Pose
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)}
const channels=3+captureJoints.length*4
// CMU 16_45/46 carry a full alternating stride between the two hurdle events.
const runs=[cmuTakes.CMURun1,cmuTakes.CMURun2] as const
type Recording=Clip|typeof runs[number]
const decoded=new Map<Recording,Float32Array>()
function dataFor(clip:Recording){
 const known=decoded.get(clip)
 if(known)return known
 const raw=atob(clip.data),data=new Float32Array(raw.length/2)
 const frames=raw.length/(2*channels)
 if('events'in clip?frames!==clip.events[4]+1:!Number.isInteger(frames)||frames<=clip.split+1)
  throw Error('Incomplete vault take '+('id'in clip?clip.id:'run'))
 for(let i=0;i<data.length;i++){
  const n=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8)
  data[i]=((n<<16)>>16)/32767
 }
 decoded.set(clip,data)
 return data
}
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
const tmp=new Vector3(),other=new Quaternion()

/** One-shot bridge from the last displayed stance to the first loaded
 * stride. The controller owns the entire swept trajectory and its clock. */
export class VaultTake {
 readonly clip:Clip
 private readonly data:Float32Array
 private readonly pose=angles()
 private readonly basis=angles()
 private readonly prior=angles()
 private readonly priorHip=new Vector3()
 private readonly hip=new Vector3()
 private readonly overlay=angles()
 private readonly overlayHip=new Vector3()
 private readonly anchor=new Vector3()
 private step?:PersonState['vaultSupport']
 private readonly links:Record<string,Joint>
 private readonly shownHip:Vector3
 private lostAt=-Infinity
 private lostTop=-Infinity
 private centre=0
 private inset=0
 private pressure=0
 private stride=false
 private spacing=0
 private readonly duration:number
 private readonly ratio:number
 private contact=NaN
 private launch?:string
 private landingY=0
 private landingSide:'L'|'R'='L'
 phase=-1
 get flying(){return !Number.isFinite(this.contact)}
 constructor(links:Record<string,Joint>,hip:Vector3,ratio:number,m:Motion,state:PersonState,root:Object3D){
  this.links=links;this.shownHip=hip
  this.ratio=ratio
  this.duration=state.vaultSeconds!/(1-state.phase!)
  const support=state.vaultSupport
  if(support&&Number.isFinite(support.top+support.distance+support.rise+support.descend)&&
     support.descend-support.rise>=2.80&&this.duration>=.78){
   this.step=support
   this.stride='strideVault'in support&&support.strideVault===true
   if(this.stride)this.spacing=Math.min(.79,(support.descend-support.rise)*.22)
   this.centre=(support.rise+support.descend)*.5
   this.anchor.set(Math.sin(root.rotation.y),0,Math.cos(root.rotation.y))
    .multiplyScalar(this.centre-support.distance).add(root.position)
  }
  const recent=state.time-m.time>=0&&state.time-m.time<.22
  const left=m.L.planted!==m.R.planted?m.L.planted:m.L.previousLift<=m.R.previousLift
  // The two faster takes have a longer flight and deeper leg tuck. Choose
  // an actual left or right push instead of swapping the same pose twice.
  const moving=(recent?m.speed:state.speed)>2.7
  this.clip=vaultKeys[moving?(left?0:1):(left?3:2)]
  this.data=dataFor(this.clip)
  const align=(key:Key,a:string,b:string)=>{
   if(links[a]&&links[b])this.basis[key].setFromUnitVectors(tmp.subVectors(links[b].origin,links[a].origin).normalize(),down)
  }
  for(const s of ['L','R'] as const){
   align('thigh.'+s as Key,'thigh.'+s,'knee.'+s)
   align('knee.'+s as Key,'knee.'+s,'foot.'+s)
   align('shoulder.'+s as Key,'shoulder.'+s,'elbow.'+s)
   align('elbow.'+s as Key,'elbow.'+s,'hand.'+s)
   const middle='finger.'+s+'.Middle1'
   if(links[middle])align('hand.'+s as Key,'hand.'+s,middle)
   else align('hand.'+s as Key,'elbow.'+s,'hand.'+s)
  }
  if(recent){
   const yaw=other.setFromAxisAngle(up,m.yaw-m.yawOffset-root.rotation.y)
   this.priorHip.copy(hip).sub(links.pelvis.origin).divideScalar(ratio).applyQuaternion(yaw)
   for(const key of captureJoints)if(links[key])this.prior[key].copy(links[key].delta).premultiply(yaw)
  }else this.priorHip.y=-.02
 }
 private sample(frame:number,data=this.data){
  const i=Math.min(data.length/channels-2,Math.floor(frame)),f=frame-i
  const a=i*channels,b=a+channels
  this.hip.fromArray(data,a).lerp(tmp.fromArray(data,b),f)
  for(let j=0;j<captureJoints.length;j++){
   const key=captureJoints[j],k=3+j*4,parent:number=authorParents[j]
   const q=this.pose[key].fromArray(data,a+k).normalize().slerp(other.fromArray(data,b+k).normalize(),f)
   if(parent>=0)q.premultiply(this.pose[captureJoints[parent]])
  }
  for(const key of captureJoints)this.pose[key].multiply(this.basis[key])
 }
 // Progress by actual displacement so the two loaded intervals line
 // up with the divider even over a short frame or an oblique approach.
 private runStep(d:number,weight:number){
  this.overlayHip.copy(this.hip)
  for(const k of captureJoints)this.overlay[k].copy(this.pose[k])
  // The centres at +/-spacing map to .11 and .61 of the gait,
  // inside the left and right support intervals of the recording.
  const clock=.36+d/(4*this.spacing)+(this.clip.side==='L'?.5:0)
  const cycle=Math.floor(clock),t=clock-cycle,take=runs[cycle&1]
  const data=dataFor(take),end=data.length/channels-1,half=take.split
  this.sample(t<.5?half*2*t:half+(end-half)*(2*t-1),data)
  for(const k of captureJoints)this.pose[k].slerp(this.overlay[k],1-weight)
  this.hip.lerp(this.overlayHip,1-weight)
 }
 // Lower the heel before the street solver receives the foot. The CMU
 // marker is above the floor and the toe of the fitted shoe extends
 // beyond it. Keep the recorded yaw and part of the ankle roll.
 private settle(weight:number){
  if(!weight)return
  for(const s of ['L','R'] as const){
   const foot=this.pose['foot.'+s as Key],toe=this.pose['toes.'+s as Key]
   const axis=tmp.set(1,0,0).applyQuaternion(foot)
   other.setFromAxisAngle(up,Math.atan2(-axis.z,axis.x))
   foot.slerp(other,weight);toe.slerp(other,weight)
  }
 }
 air(m:Motion,state:PersonState,root:Object3D,player:PlayerCapture){
  const t=this.phase=state.phase!,age=t*this.duration
  const [,release,apex,touch]=this.clip.events
  const push=Math.min(.22,.185/this.duration)
  const key=t<push?release*t/push:t<.5?release+(apex-release)*(t-push)/(.5-push):apex+(touch-apex)*(2*t-1)
  this.pressure=0
  const support=state.vaultSupport
  if(this.step&&support){
   const actual=tmp.subVectors(root.position,this.anchor).applyAxisAngle(up,-root.rotation.y)
   const d=this.inset=actual.z
   // The exposed distance is a prediction. Never chase a virtual foothold
   // once a moving obstacle has arrested the collision-resolved body.
   if(Math.abs(actual.x)>.08||Math.abs(d-(support.distance-this.centre))>.08){
    // Blend out of the displayed, IK-corrected pose. Returning directly to
    // the middle of the jump would detach the planted shoe in one frame.
    this.priorHip.copy(this.shownHip).sub(this.links.pelvis.origin).divideScalar(this.ratio)
    for(const k of captureJoints)if(this.links[k])this.prior[k].copy(this.links[k].delta)
    this.lostAt=state.time
    if(Math.abs(d)<(support.descend-support.rise)*.5-.3*m.scale.z)this.lostTop=support.top
    this.step=undefined
   }
   else{
    const width=(support.descend-support.rise)*.5
    const entry=age<.185?release*age/.185:release+(apex-release)*clamp((age-.185)/.21)
    const leave=touch-(touch-apex)*clamp(state.vaultSeconds!/.38)
    if(this.stride){
     this.sample(d<0?entry:leave)
     const blend=d<0?smooth((1.72+d)/.94):smooth((state.vaultSeconds!-.015)/.245)
     if(blend)this.runStep(d,blend)
     this.pressure=d<0?smooth((1.52+d)/.51):smooth((width+.08-d)/(width-.93))
    }else{
     const approach=clamp((d+width)/(width-.275))
     const departure=clamp((d-.275)/(width-.275))
     const first=entry+(touch-entry)*approach+5*clamp((d+.275)/.49)
     const last=release*clamp((d+.61)/.94)+(leave-release)*departure
     this.sample(first)
     if(d>-.91){
      const mix=smooth((d+.49)/.95),arms=smooth((d+.91)/1.72)
      this.overlayHip.copy(this.hip)
      for(const k of captureJoints)this.overlay[k].copy(this.pose[k])
      this.sample(last)
      for(const k of captureJoints){
       const arm=k.startsWith('shoulder.')||k.startsWith('clavicle.')||k.startsWith('elbow.')||k.startsWith('hand.')
       this.pose[k].slerp(this.overlay[k],1-(arm?arms:mix))
      }
      this.hip.lerp(this.overlayHip,1-mix)
     }
     this.pressure=smooth((1.32-Math.abs(d))/1.05)
    }
   }
  }
  const interrupted=Number.isFinite(this.lostAt)
  if(!this.step||!support)this.sample(interrupted?touch:key)
  this.settle(.80*(interrupted?1:smooth((t-.81)/.19)))
  root.updateWorldMatrix(true,false)
  m.root.setFromMatrixPosition(root.matrixWorld);m.scale.setFromMatrixScale(root.matrixWorld)
  m.yaw=root.rotation.y;m.elapsed=Number.isFinite(m.time)?state.time-m.time:0;m.time=state.time
  m.speed=state.speed;m.phase=t
  m.L.locked=m.R.locked=m.L.planted=m.R.planted=false
  player.contact.L=player.contact.R=0
  const weight=interrupted?smooth((state.time-this.lostAt)/.21):smooth(age/.192)
  this.hip.y-=.041
  player.position.lerpVectors(this.priorHip,this.hip,weight)
  for(const key of captureJoints)player.target[key].slerpQuaternions(this.prior[key],this.pose[key],weight)
 }
 // Evaluate the same weighted toe/heel hull as street locomotion. The
 // visual mesh has a different socket height and toe length on each body.
 fit(ground:AuthorGround,hip:Vector3,pelvis:Joint,m:Motion,put:(joint:Joint,q:Quaternion)=>void,player:PlayerCapture){
  if(this.step&&this.pressure>0){
   const floor=(this.step.top-m.root.y)/m.scale.y,d=this.inset
   // The hip loads and extends over each material point independently.
   // Keep the trailing sole clear until its toe has left the far edge.
   const centre=Math.abs(d)-this.spacing
   const cover=d<0?smooth(this.pressure/.62):smooth(((this.step.descend-this.step.rise)*.5+.08-d)/.22)
   const bend=this.stride?.145*smooth(1-Math.abs(centre)/.53):.094*smooth(1-Math.abs(d+.022)/.355)
   const y=floor+pelvis.origin.y+(-.091-bend)*this.ratio
   hip.y+=(y-hip.y)*this.pressure
   for(const f of ground.feet){
    const push=f.leg.side===this.clip.side
    const rel=d+(push?-this.spacing:this.spacing)
    const active=this.stride||push
    const plant=this.stride?smooth((.78-Math.abs(rel))/.49):smooth((.88-Math.abs(d))/.583)
    f.source(hip,pelvis.delta)
    if(active){
     f.foot.slerp(other.identity(),plant)
     f.toes.slerp(other,plant)
    }
    let low=Infinity
    for(const marker of f.anchors){
     const dy=f.offset(tmp,marker,f.foot,f.toes).y
     if(dy<low){low=dy;f.contactPoint.copy(tmp)}
    }
    const y=floor-low
    if(active){
     const dz=-rel/m.scale.z
     tmp.set(f.leg.foot.origin.x,y,Math.max(-.33,Math.min(.33,dz)))
     f.ankle.lerp(tmp,plant)
    }
    const clearance=this.stride?.085*smooth((Math.abs(rel)-.26)/.3):
      active?.11*smooth((Math.abs(d)-.235)/.32):.115*this.pressure
    if(this.stride)f.ankle.y+=Math.max(0,y+clearance-f.ankle.y)*cover
    else f.ankle.y=Math.max(f.ankle.y,y+clearance)
    f.locked=active&&Math.abs(rel)<=(this.stride?.26:.235)
    f.load=true
    f.solve(m,0,put,player)
    player.contact[f.leg.side]=f.locked?1:0
    f.load=f.locked
   }
   return
  }
  // A lower draw rate may leave us with the extended toe from the last
  // walking frame. Keep the sole behind the near face during the rise.
  const near=this.step&&this.phase<.34?(this.step.rise-this.centre-this.inset)/m.scale.z+.295:Infinity
  const high=this.step?(this.step.top-m.root.y)/m.scale.y:-Infinity
  let gap=Infinity,pull=0
  for(const f of ground.feet){
   f.source(hip,pelvis.delta)
   let lowest=Infinity
   for(const v of f.anchors){
    const y=f.ankle.y+f.offset(tmp,v,f.foot,f.toes).y
    if(y<lowest){lowest=y;f.lastPatch=v}
    if(y<high+.025)pull=Math.max(pull,f.ankle.z+tmp.z-near)
   }
   if(lowest<gap){gap=lowest;this.landingSide=f.leg.side}
  }
  const touch=smooth((this.phase-.78)/.22)
  hip.z-=pull
  if(Number.isFinite(this.lostTop)){
   const floor=(this.lostTop-m.root.y)/m.scale.y
   hip.y+=Math.max(0,floor-gap)+Math.min(0,floor-gap)*smooth((m.time-this.lostAt)/.21)
  }else hip.y-=gap*touch
  this.landingY=(hip.y-pelvis.origin.y)/this.ratio
 }
 // Speed matching can request a separate start or walk/run transition
 // exactly as the loaded shoe arrives. Keep this one measured landing
 // through that first request. A subsequent stick action always takes over.
 groundInput(state:PersonState,m:Motion){
  // Leave about 110 ms of the first sprint stance for the impact. A
  // closest-pose search alone can choose the last frame of toe-off.
  if(this.flying&&m.running)m.phase=(this.landingSide==='R'?.5:0)+.075
  const clip=state.groundTravel?.clip
  if(this.flying&&(clip==='C1'||clip==='B1'||clip==='C5'||clip==='C4'))this.launch=clip
  if(clip!==this.launch||state.ready||state.reacting)this.launch=undefined
  return this.launch?{...state,groundTravel:undefined}:state
 }
 recover(state:PersonState,player:PlayerCapture,lastTime:number){
  if(this.flying){
   const elapsed=state.time-lastTime
   if(this.phase<.86||!(elapsed>=0&&elapsed<.12))return false
   this.contact=lastTime
  }
  const age=state.time-this.contact
  if(age<0||age>=.40||state.ready||state.reacting)return false
  if(age>=.30)return !!this.launch
  const {events,bounds}=this.clip
  this.sample(events[3]+(events[4]-events[3])*age*120/(bounds[4]-bounds[3]))
  this.settle(.80*(1-smooth(age/.103)))
  const w=1-smooth((age-.073)/.227)
  this.hip.y+=this.landingY
  player.position.lerp(this.hip,w)
  const step=1-smooth((age-.055)/.105)
  for(const key of captureJoints){
   const leg=key.startsWith('thigh.')||key.startsWith('knee.')||key.startsWith('foot.')||key.startsWith('toes.')
   player.target[key].slerp(this.pose[key],leg?step:w)
  }
  return true
 }
}
