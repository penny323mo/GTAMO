import {Quaternion,Vector3} from 'three'
import {captureJoints,movementTakes} from './player-takes.ts'
import {transferTakes} from './transfer-takes.ts'
import {pivotSeconds} from '../sim/pivot-arc.ts'
import {PivotMotion} from './pivot-motion.ts'
import {pivotTakes} from './pivot-takes.ts'
import {cornerTakes} from './corner-takes.ts'
import {cmuTakes} from './cmu-takes.ts'
import {gait,steps} from './cmu-blend.ts'
import {strideTakes} from './stride-takes.ts'
import {strideBrakeTake} from './stride-brake-take.ts'
import type {StrideStop} from '../sim/stride-stop.ts'
import {authorParents,authorTakes} from './author-takes.ts'
import type {AnchorEvent} from '../sim/anchor-motion.ts'
import type {Motion} from './locomotion.ts'
import type {PersonState} from './person.ts'

const locomotionModes=['A','B','C','D','E','F','G','H','I','J','K','L','M','N','P','Q','R','S','T','U','V','W','X'] as const
export type LocomotionMode=typeof locomotionModes[number]
export function isLocomotionMode(s:string|null):s is LocomotionMode{
 return locomotionModes.some(mode=>mode===s)
}
const takes={...movementTakes,...authorTakes,...cmuTakes,...strideTakes,...transferTakes,...cornerTakes,...pivotTakes,...strideBrakeTake}
type Clip=keyof typeof takes
type Key=typeof captureJoints[number]
type Quats=Record<Key,Quaternion>
type Links=Record<string,{origin:Vector3}>
const quats=()=>Object.fromEntries(captureJoints.map(k=>[k,new Quaternion()])) as Quats
const unit=new Vector3(0,-1,0),up=new Vector3(0,1,0)
const channels=3+4*captureJoints.length
const cache:Partial<Record<Clip,Float32Array>>={}
function dataFor(key:Clip){
 const decoded=cache[key]
 if(decoded)return decoded
 const raw=atob(takes[key].data),out=new Float32Array(raw.length/2)
 for(let i=0;i<out.length;i++){
  const word=raw.charCodeAt(2*i)|(raw.charCodeAt(2*i+1)<<8)
  out[i]=((word<<16)>>16)/32767
 }
 return cache[key]=out
}
const smooth=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)}
const facing=({x,y,z,w}:Quaternion)=>Math.atan2(2*(x*z+y*w),1-2*(x*x+y*y))
const turn=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const other=captureJoints.map(k=>k.endsWith('.L')?captureJoints.indexOf((k.slice(0,-1)+'R')as Key):
 k.endsWith('.R')?captureJoints.indexOf((k.slice(0,-1)+'L')as Key):captureJoints.indexOf(k))
const temp=new Quaternion(),right=new Quaternion(),join=new Quaternion(),identity=new Quaternion()
class Performance {
 readonly position=new Vector3()
 readonly angles=quats()
 sample(key:Clip,fraction:number,mirror=false,loop=false){
  const source=dataFor(key),end=source.length/channels-1,half=takes[key].split
  const t=Math.min(1,Math.max(0,fraction))
  const frame=half?(t<.5?half*2*t:half+(end-half)*(2*t-1)):end*t
  const i=Math.min(end-1,Math.floor(frame)),a=i*channels,b=a+channels,f=frame-i
  this.position.set(source[a]+(source[b]-source[a])*f,source[a+1]+(source[b+1]-source[a+1])*f,
    source[a+2]+(source[b+2]-source[a+2])*f)
  if(mirror)this.position.x*=-1
  const relative=key in authorTakes||key in cmuTakes||key in strideTakes||key in transferTakes||key in cornerTakes||key in pivotTakes||key in strideBrakeTake
  // Neither native loop duplicates its first key. Distribute the remaining
  // offset equally over the adjacent two samples on each side of the seam.
  const seam=loop?.5*smooth(1-Math.min(frame,end-frame)/2):0
  const tail=end*channels,sign=t<.5?1:-1
  if(seam){
   this.position.x+=seam*sign*(source[tail]-source[0])
   this.position.y+=seam*sign*(source[tail+1]-source[1])
   this.position.z+=seam*sign*(source[tail+2]-source[2])
  }
  for(let j=0;j<captureJoints.length;j++){
   const k=3+4*(mirror?other[j]:j)
   const q=this.angles[captureJoints[j]]
   q.fromArray(source,a+k).normalize().slerp(right.fromArray(source,b+k).normalize(),f)
   if(mirror){q.y*=-1;q.z*=-1}
   if(seam){
    join.fromArray(source,tail+k).normalize().multiply(right.fromArray(source,k).normalize().invert())
    if(sign<0)join.invert()
    q.premultiply(right.slerpQuaternions(identity,join,seam))
   }
   const parent:number=authorParents[j]
   if(relative&&parent>=0)q.premultiply(this.angles[captureJoints[parent]])
  }
 }
 // Forward projection of both source leg segments, in leg lengths.
 legDepth(side:'L'|'R'){
  const thigh=this.angles[('thigh.'+side) as Key]
  const shin=this.angles[('knee.'+side) as Key]
  return -(thigh.y*thigh.z+thigh.x*thigh.w+shin.y*shin.z+shin.x*shin.w)
 }
 copy(other:Performance){
  this.position.copy(other.position)
  for(const k of captureJoints)this.angles[k].copy(other.angles[k])
 }
 mix(other:Performance,t:number){
  this.position.lerp(other.position,t)
  for(const k of captureJoints)this.angles[k].slerp(other.angles[k],t)
 }
}
// [fraction of the shortest arc into the measured take, fraction of gaze
// lead]. Neighbouring anatomical segments share the same moving frame.
const turnWeights=Object.fromEntries(captureJoints.map(k=>{
 const chain=k.split('.')[0]
 const pair=chain==='head'?[.71,0]:chain==='neck'?[.70,.21]:
  chain==='pelvis'?[.53,.115]:chain==='spine'?[.57,.17]:chain==='ribs'?[.62,.23]:
  chain==='thigh'||chain==='knee'?[.11,.065]:chain==='foot'||chain==='toes'?[.08,.045]:
  chain==='chest'||chain==='clavicle'?[.68,.28]:[.54,.28]
 return [k,pair]
})) as Record<Key,number[]>

type Event={clip:Clip;start:number;duration:number;mirror:boolean;entered:number}
const corner=(key?:string):key is 'B9'|'B12'|'B15'|'C11'|'C14'|'C16'=>key==='B9'||key==='B12'||key==='B15'||key==='C11'||key==='C14'||key==='C16'

// The input controller may be stationary before the last foot lands. Keep
// the filmed body's timeline independent of the horizontal collision sweep.
// Ranges are fractions of the baked ACCAD windows, counted from the first
// actual weight transfer, not the lead-in at the start of each BVH file.
const impulses={
 B1:[.425,.04,.87,.085,.15],C1:[.485,.12,.98,.09,.18],
 B2:[.445,.04,.98,.083,.166],C2:[.590,.00,.98,.096,.18],
 C4:[.343,.05,.94,.094,.147],C5:[.366,.04,.92,.094,.128],
 B9:[.345,.10,.87,.088,.147],B12:[.345,.10,.87,.088,.147],
 C11:[.366,.11,.90,.091,.135],C14:[.366,.11,.90,.091,.135],
 B15:[.408,.408,.997,.116,.163],C16:[.475,.07,.967,.105,.203]
} as const
// Measured single-stance windows of the continuous CMU recordings at
// 120 Hz. The start and end frames are the bounds of the baked samples.
// A stop continues to recover after player velocity has reached zero.
const transfers={
 B1:{take:'CMUStartWalk',first:144,last:300,seconds:.595,fade:.177},
 C1:{take:'CMUStartRun',first:104,last:236,seconds:.554,fade:.171},
 B2:{take:'CMUStopWalk',first:140,last:244,seconds:.535,fade:.167},
 C2:{take:'CMUStopRun',first:102,last:214,seconds:.681,fade:.18}
} as const
const stopToe=[0,10,22,37,48,48,41,30,17,5,0]
type Impulse=keyof typeof impulses
const reversalGather=.12,brakeBlend=.135
type PathCut={key:keyof typeof cornerTakes;mirror:boolean;at:number;prior:number}
type Lift={cut?:PathCut;id:Impulse;start:number;mirror:boolean;phase:number;weight:number;from:number;afterPivot?:boolean}
const matchBones=['thigh.L','thigh.R','knee.L','knee.R','shoulder.L','shoulder.R','elbow.L','elbow.R'] as const
function isImpulse(k?:string):k is Impulse{
 return !!k&&Object.hasOwn(impulses,k)
}

/** Measured FK expressed in root-space bind deltas. Each actor owns its
 * timeline. Only the immutable recording samples are shared. */
export class PlayerCapture {
 mode:LocomotionMode='A'
 private readonly pivotTake=new PivotMotion()
 get pivot(){return this.mode==='P'||this.mode==='T'?this.pivotTake:undefined}
 get rolledSteps(){return this.mode==='Q'||this.mode==='S'}
 get fullBrake(){return this.mode==='U'||this.mode==='V'}
 get weightedStops(){return this.mode==='X'||this.mode==='W'||this.fullBrake||this.mode==='T'||this.mode==='N'||this.mode==='P'||this.mode==='R'||this.rolledSteps}
 get pivotSteps(){return this.mode==='M'||this.weightedStops}
 get startingPivot(){
  if(!this.pivotSteps||this.clip!=='CMUStartWalk')return false
  const {first,last}=transfers.B1
  return first+(last-first)*this.progress<204
 }
 get contactGraph(){return this.mode==='L'||this.pivotSteps}
 get racing(){return this.mode==='K'||this.contactGraph}
 get gait(){return gait(this.racing,this.mode==='R'||this.mode==='S')}
 get loadedSteps(){return this.mode==='J'||this.racing}
 private get wholeSteps(){return this.mode==='I'||this.loadedSteps}
 get measuredSteps(){return this.mode==='G'||this.mode==='H'||this.wholeSteps}
 get reversal(){
  const id=this.lift?.id
  if(this.loadedSteps&&id===this.clip&&(id==='C16'||id==='B15'))return id
 }
 get reversalAge(){return this.lift?this.lastTime-this.lift.start:Infinity}
 // An explicit window authorizes the ground solver to release a shoe
 // even while input is zero. Outside the take, return control to stride.
 get sprintExit(){return this.anchor?.pivotSprint&&this.pivotTake.frame>=460}
 frontApproach(side:'L'|'R'){
  const stride=this.stride
  if(stride&&side===(stride.mirror?'L':'R')&&!stride.stop.frontTouch)return stride.stop
 }
 catchShoe(side:'L'|'R'){
  const stride=this.stride
  if(stride&&side===(stride.mirror?'R':'L')&&!stride.stop.caught)return stride.stop
 }
 support(side:'L'|'R'){
  if(this.stride&&this.influence>.25){
   const take=this.stride.stop
   const leg=this.stride.mirror?(side==='L'?'R':'L'):side
   // The captured right shoe lifts again during the original travel.
   // At street stopping distance the body is already at rest. Keep
   // rolling onto the forefoot instead of a 25 ms hop at handoff.
   if(take.frontTouch)return take.support(leg)||leg==='R'&&(!take.caught||this.mode==='X')
  }
  if(this.sprintExit)return
  if(this.pivot?.active)return this.pivot.support(side)
  if(this.swingBrake)return (side==='R')!==this.swingBrake.mirror
  if(!this.loadedSteps||!this.lift||this.influence<.30)return
  const {id,mirror}=this.lift
  if(id!=='B2'&&id!=='C2'&&id!=='C1'&&id!=='B1')return
  const {take,first,last}=transfers[id]
  if(this.clip!==take)return
  const frame=first+(last-first)*this.progress
  const left=(side==='L')!==mirror
  if(id==='C1')return left?frame<116||frame>=145&&frame<180||frame>=234:frame<153||frame>=193&&frame<216
  if(id==='B1'&&this.contactGraph)return left?frame>=204&&frame<279:frame<229||frame>=278
  if(id==='B1')return left?frame<166||frame>=204:frame<229||frame>=286
  if(id==='C2')return left?frame>=124:frame<133||frame>=174
  return left?frame<167||frame>=210:frame>=142
 }
 get nativeGround(){return this.mode==='E'||this.mode==='F'||this.measuredSteps}
 // Preserve the original toe clearance above the stance surface. A
 // lower trouser rig and a longer shoe cannot use raw ankle Y as sole Y.
 toeClearance(side:'L'|'R'){
  const cue=this.lift
  if(!this.loadedSteps||!cue||cue.id!=='C2'||this.clip!=='CMUStopRun'||
      (side==='R')===cue.mirror)return 0
  // 127_20, lower of toe and ankle elevations relative to stance, in mm.
  const frame=102+this.progress*112
  const at=Math.max(0,Math.min(stopToe.length-1,(frame-129)/5)),i=Math.min(stopToe.length-2,Math.floor(at))
  return (stopToe[i]+(stopToe[i+1]-stopToe[i])*(at-i))*.001
 }
 directBrake?:{start:number;mirror:boolean;travel:number}
 private stride?:{stop:StrideStop;mirror:boolean}
 private resumeStride=false
 private brakeHandoff=-Infinity
 get brakeCarry(){
  return this.fullBrake&&Number.isFinite(this.brakeHandoff)?1-smooth((this.lastTime-this.brakeHandoff)/.16):0
 }
 // The support can outlive the pose blend through the next launch.
 get brakeRecovery(){return this.lastTime-this.brakeHandoff<transfers.C1.seconds}
 private swingBrake?:Lift
 get rollingBrake(){return !!this.swingBrake}
 private brakeRelease=-Infinity
 get finishingBrake(){return this.lastTime-this.brakeRelease<brakeBlend}
 private stopShift=0
 private stopHeading=0
 private releaseAt=-Infinity
 get gatheringReversal(){return this.lastTime-this.releaseAt<reversalGather}
 get brakingReversal(){return this.lift?.afterPivot}
 anchor?:AnchorEvent
 anchorRelease=-Infinity
 private readonly interrupted=new Performance()
 private lift?:Lift
 private lastSpeed=0
 private turning?:{id:Clip;phase:number;time:number;mirror:boolean;rate:number;sign?:number}
 private readonly pivotExit=new Performance()
 private readonly entry=new Performance()
 private readonly priorRoot=new Vector3()
 private readonly priorSpeed=new Vector3()
 private readonly travelDelta=new Vector3()

 clip:Clip='B3'
 progress=0
 pelvisY=NaN
 influence=0
 readonly target=quats()
 readonly position=new Vector3()
 readonly contact={L:0,R:0}
 private readonly basis=quats()
 private readonly cycle=new Performance()
 private readonly outgoing=new Performance()
 private turnRun=false
 private readonly cue=new Performance()
 private decelerate?:Performance
 private event?:Event
 private previous:'idle'|'walk'|'run'|undefined
 private yaw=0
 private rotation=0
 private turnTime=-Infinity
 private lastTime=NaN
 private launchTime=-Infinity
 constructor(links:Links){
  // Upper and lower segments share no arbitrary rest roll. Align each
  // bind direction with the source's canonical downward segment.
  const direction=new Vector3()
  const align=(key:Key,start:string,end:string)=>{
   const a=links[start],b=links[end]
   if(a&&b)this.basis[key].setFromUnitVectors(direction.subVectors(b.origin,a.origin).normalize(),unit)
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
 }
 reset(){
  if(this.stride)this.clip='B3'
  this.stride=undefined
  this.directBrake=undefined;this.brakeHandoff=-Infinity;this.resumeStride=false
  this.anchor=undefined;this.anchorRelease=-Infinity
  this.pivotTake.reset()
  this.brakeRelease=-Infinity
  this.swingBrake=undefined
  this.lift=undefined;this.lastSpeed=0;this.releaseAt=-Infinity;this.stopShift=0
  this.turning=undefined;this.priorSpeed.setScalar(0)
  this.previous=undefined
  this.event=undefined
  this.launchTime=this.turnTime=-Infinity
  this.lastTime=this.pelvisY=NaN
  this.rotation=this.influence=this.progress=this.contact.L=this.contact.R=0
 }
 private trigger(clip:Clip,start:number,duration:number,mirror=false,entered=start){
  this.outgoing.copy(this.cycle)
  this.event={clip,start,duration,mirror,entered}
 }
 // The recorded B18 leap leads with the right foot. The street push-off
 // leads left, so mirror positions and rotations together. Frame 90 is the
 // descending contact reference. Physics supplies the world-space arc.
 readLeap(frame:number,weight:number,heading:number){
  this.clip='B18';this.progress=(frame-71)/38;this.influence=weight
  this.cue.sample('B18',this.progress,true)
  const yaw=temp.setFromAxisAngle(up,heading)
  this.position.copy(this.cue.position).applyQuaternion(yaw)
  this.position.y-=dataFor('B18')[(90-71)*channels+1]
  for(const key of captureJoints)this.target[key].copy(this.cue.angles[key]).multiply(this.basis[key]).premultiply(yaw)
 }
 // The baked turn clips are in the moving body frame. Replaying their
 // world heading would apply the controller's turn twice. Keep the native
 // stride phase and transport the measured turn toward the direction of gaze.
 private cornerPose(m:Motion,state:PersonState){
  const travel=state.groundTravel,id=travel?.clip
  // A direct replay has no travel clock. For equal-speed steering the
  // acceleration lies along a chord of the velocity circle. Its projection
  // on the arrival vector distinguishes a cut from a reversal immediately,
  // before the visible torso has passed through the first quarter turn.
  const velocity=this.travelDelta.subVectors(m.root,this.priorRoot)
  velocity.y=0
  velocity.multiplyScalar(m.elapsed?1/m.elapsed:0)
  this.priorRoot.copy(m.root)
  const speed=this.priorSpeed.length()
  const dx=velocity.x-this.priorSpeed.x,dz=velocity.z-this.priorSpeed.z
  const opposition=-(dx*this.priorSpeed.x+dz*this.priorSpeed.z)
  this.priorSpeed.copy(velocity)
  if(!m.elapsed||state.ready||state.reacting||state.phase!==undefined){
   this.turning=undefined
   return
  }
  let cue=this.turning
  if(travel&&corner(id)){
   const phase=travel.phase
   if(!cue||cue.id!==id||phase<cue.phase||m.time-cue.time>.12){
    // B15 turns toward +X, C16 toward -X. The direction at entry
    // disambiguates the 180 degree wrap, even at the zero-speed crossing.
    const mirror=id==='C16'?m.turnRate>0:id==='B15'&&m.turnRate<0
    cue=this.turning={id,phase,time:m.time,mirror,rate:phase/m.elapsed}
   }else{
    if(m.time>cue.time&&phase>cue.phase)cue.rate=(phase-cue.phase)/(m.time-cue.time)
    cue.phase=phase;cue.time=m.time
   }
  }else if(!travel?.phase&&m.moving&&Math.abs(m.turnRate)>2.5&&speed>.3){
   const sign=Math.sign(m.turnRate)
   if(!cue||cue.sign!==sign){
    const reverse=opposition>.91*speed*Math.hypot(dx,dz)
    const run=speed>2.85
    const id=reverse?(run?'C16':'B15'):run?(sign>0?'C11':'C14'):(sign>0?'B9':'B12')
    const mirror=reverse&&(run?sign>0:sign<0)
    const rate=1/Math.max(.24,reverse?Math.PI/10.2:Math.PI/20.4)
    cue=this.turning={id,time:m.time,phase:m.elapsed*rate,rate,mirror,sign}
   }
  }
  if(!cue)return
  const t=cue.phase+(m.time-cue.time)*cue.rate
  if(t>=1.32){this.turning=undefined;return}
  const weight=smooth(t/.36)*smooth((1.32-t)/.58)
  // The B15 actor checks over the other shoulder before committing.
  // Start at the weight change, so the look leads the requested direction.
  const at=cue.id==='B15'?.43+.57*Math.min(t,1):Math.min(t,1)
  this.cue.sample(cue.id,at,cue.mirror)
  this.clip=cue.id;this.progress=at;this.influence=weight
  const {x,y,z,w}=this.cue.angles.head
  const look=Math.atan2(2*(x*z+y*w),1-2*(x*x+y*y))
  const lead=Math.min(1.15,Math.max(-1.15,look))*weight
  // Bake and runtime both use root-space bind deltas. Arms follow the
  // clavicles' pre-turn. The lower chain keeps its own support timing.
  for(const k of captureJoints){
   const [amount,advance]=turnWeights[k]
   this.cycle.angles[k].slerp(this.cue.angles[k],weight*amount)
    .premultiply(temp.setFromAxisAngle(up,lead*advance))
  }
  this.cycle.position.x+=weight*.36*this.cue.position.x
  this.cycle.position.y+=weight*.22*(this.cue.position.y-this.cycle.position.y)
 }
 // A running stop can be initiated with either shoe in front. Choose the
 // entry and support once, using the pose that was actually sent to the rig.
 // Never mirror the same clip back and forth while the knees pass.
 // Choose the outer or inner load before the change of heading. The
 // recording on the opposite corner can be reflected about the sagittal
 // plane. Reflections exchange the leading shoe and the direction together.
 private pathCut(id:'B9'|'B12'|'C11'|'C14',m:Motion){
  const speed=Math.max(this.lastSpeed,m.speed)
  const pair=speed<=2.65?['CurveWalkL','CurveWalkR'] as const:speed<=3.81?
   ['CurveJogL','CurveJogR'] as const:['CurveRunL','CurveRunR'] as const
  const left=id==='B9'||id==='C11'
  let best=Infinity,take:PathCut|undefined
  for(let i=0;i<2;i++){
   const mirror=(i===0)!==left,key=pair[i]
   const first=(m.phase+(mirror?.5:0))%1
   this.cue.sample(key,first/1.5,mirror)
   let cost=.18*Math.abs(first-.41)
   for(const k of matchBones){
     const d=this.outgoing.angles[k].dot(this.cue.angles[k])
     const limb=k.startsWith('knee')||k.startsWith('thigh')
     cost+=(1-d*d)*(limb?1.65:.43)
   }
   if(cost<best){
    best=cost
    take={key,mirror,at:first,prior:m.phase}
   }
  }
  return take
 }
 private rideCut(lift:Lift,m:Motion,upper=false){
  const cut=lift.cut!
  const age=m.time-lift.start
  cut.at+=(m.phase-cut.prior+1)%1
  cut.prior=m.phase
  const enter=smooth(age/.132),fade=smooth((.425-age)/.15)*smooth((1.50-cut.at)/.24)
  if(!fade||m.standing){
   if(!upper)this.lift=undefined
   return
  }
  const influence=enter*fade
  this.clip=cut.key;this.progress=cut.at/1.5;this.influence=influence
  this.cue.sample(cut.key,this.progress,cut.mirror)
  if(!upper){this.cycle.mix(this.cue,influence);return}
  // At sprint speed the short turn takes cannot cover the swept arc.
  // Keep the loaded pelvis and legs of C11/C14. Transport the captured
  // spine, shoulders and arms from the turn's pelvis to that stance.
  const frame=temp.copy(this.cycle.angles.pelvis).multiply(right.copy(this.cue.angles.pelvis).invert())
  for(const k of captureJoints){
   if(k==='pelvis'||k.startsWith('thigh.')||k.startsWith('knee.')||k.startsWith('foot.')||k.startsWith('toes.'))continue
   this.cycle.angles[k].slerp(this.cue.angles[k].premultiply(frame),influence)
  }
 }
 private startImpulse(id:Impulse,m:Motion,phase:number):Lift{
  this.entry.copy(this.outgoing)
  const target=this.wholeSteps&&(id==='C2'||id==='B2'||id==='C1'||id==='B1')?transfers[id]:undefined
  const end=target?1:impulses[id][2]
  let from:number=target?0:impulses[id][1],mirror=id==='C16'?m.turnRate>0:id==='B15'&&m.turnRate<0
  // Start the free leg on the inside of the turn. Mirror the whole
  // take, not just the knees, so the supporting shoulder changes too.
  if(this.pivotSteps&&id==='B1'){
   if(m.startTurn)mirror=m.turnRate<0
   // On a check step the planted side can be the opposite of a fresh
   // launch. Don't transfer the load to the other shoe mid-brake.
   else if(this.lift?.id==='B2'&&m.L.planted!==m.R.planted)mirror=m.L.planted
  }
  if(!corner(id)&&id!=='B1'&&id!=='C1'){
   let best=Infinity
   for(let side=0;side<2;side++){
    for(let sample=0;sample<=3;sample++){
     const at=(target?0:impulses[id][1])+sample/30
     this.cue.sample(target?.take??id,at,!!side)
     let cost=sample*.01
     for(const key of matchBones){
      const d=this.outgoing.angles[key].dot(this.cue.angles[key])
      const lower=key.startsWith('thigh')||key.startsWith('knee')
      cost+=(1-d*d)*(lower?2:1)
     }
     if(cost<best&&at<end){best=cost;mirror=!!side;from=at}
    }
   }
  }
  if(this.loadedSteps&&(id==='C2'||id==='B2')){
   // The supporting leg of the last stride has priority over a matching
   // arm swing. Compare the forward projection of both full leg chains.
   mirror=(this.outgoing.legDepth('R')>this.outgoing.legDepth('L'))===(id==='C2')
   from=0
  }
  // A quick tap is a check-step, not a full sprint brake.
  const braking=id==='B2'||id==='C2'
  const weight=braking?Math.min(1,this.lastSpeed/(id==='C2'?3.7:1.35)):1
  const afterPivot=this.loadedSteps&&id==='B2'&&(this.lift?.id==='C16'||this.lift?.id==='B15')
  const cut=this.contactGraph&&(id==='B9'||id==='B12'||id==='C11'||id==='C14')?this.pathCut(id,m):undefined
  return {id,phase,start:m.time-m.elapsed,from,mirror,weight,afterPivot,cut}
 }
 // B15 and C16 retain the glance after the mean heading has been
 // removed. Let the spine follow it, then return the gaze to the route
 // before the exit blend. Keep the measured head pitch and roll.
 private leadReversal(lift:Lift,age:number,free:number,entry:number,exit:number){
  const direction=(lift.id==='B15')!==lift.mirror?1:-1
  const cue=direction*smooth(age/.142)*smooth((.350-age)/.197)
  const rotation=cue*(lift.id==='C16'?.370:.274)
  const gaze=cue*.83+facing(this.entry.angles.head)*(1-entry)+free*(1-exit)
  const head=turn(gaze-facing(this.cycle.angles.head))
  for(const k of captureJoints){
   if(k==='pelvis'||k.startsWith('thigh.')||k.startsWith('knee.')||k.startsWith('foot.')||k.startsWith('toes.'))continue
   const shift=k==='head'?head:k==='neck'?rotation*.7+head*.3:
    k==='spine'?rotation*.32:k==='ribs'?rotation*.68:rotation
   this.cycle.angles[k].premultiply(temp.setFromAxisAngle(up,shift))
  }
 }
 // U uses the original N sweep. V needs admission from the measured
 // physical path. Only an already playing take can finish its tail at rest.
 private performBrake(m:Motion,state:PersonState,owned:boolean){
  const id=state.groundTravel?.clip,ground=state.ground
  if(!m.elapsed)this.brakeHandoff=-Infinity
  let cue=this.directBrake
  const {first,last,take}=transfers.C2,seconds=(last-first)/120
  if(this.mode==='V'&&!state.groundTravel?.bodyBraking){
   if(!cue)return false
   // A collision can end C2 at zero speed without a new input or
   // clearance plane. Only a completed path may keep playing its exit.
   if(this.lastTime-cue.start<seconds-1e-6)owned=false
  }
  if(!cue&&(id!=='C2'||this.lastSpeed<3.7||this.lift?.id==='C2'))return false
  const {x,y,z}=m.root
  if(!owned||!ground||state.clearance||m.time<m.pivotUntil||m.forward!==1||
     (id?id!=='C2':m.moving)||Math.abs(m.turnRate)>.05||
     ![ground(x,z),ground(x-.5,z),ground(x+.5,z),ground(x,z-.5),ground(x,z+.5)]
       .every(h=>h!=null&&Math.abs(h-y)<.003)){
   if(cue&&m.elapsed){
    // The new clip owns the clock from its first sample. Only the
    // outgoing pose and its registered displacement decay across it.
    this.interrupted.copy(this.outgoing)
    this.brakeHandoff=this.lastTime
   }
   this.directBrake=undefined
   return false
  }
  if(!cue){
   this.brakeHandoff=-Infinity
   // Right is the first loaded leg of 127_20. If release falls in
   // flight follow the lower shoe. Never reselect as the feet pass.
   let mirror=m.L.planted!==m.R.planted?m.L.planted:m.L.previousLift<m.R.previousLift
   // Mid-flight there is no stance foot. The first leg of the take
   // departs and the second must catch the fall in front of the root.
   // Picking the lower shoe here can pin the rear ankle a stride behind.
   if(this.mode==='V'&&!m.L.planted&&!m.R.planted&&Math.min(m.L.previousLift,m.R.previousLift)>.08){
    const lead=(m.L.previous.x-m.R.previous.x)*Math.sin(m.yaw)+(m.L.previous.z-m.R.previous.z)*Math.cos(m.yaw)
    mirror=lead<0
   }
   cue=this.directBrake={start:this.lastTime,mirror,travel:0}
   this.entry.copy(this.outgoing)
   this.lift=undefined
  }
  cue.travel+=m.elapsed*m.speed
  const age=m.time-cue.start
  if(age>seconds+.2){
   this.directBrake=undefined
   return false
  }
  this.clip=take;this.progress=Math.min(1,age/seconds)
  const enter=smooth(age/.16),exit=smooth((seconds+.2-age)/.2)
  this.influence=enter*exit
  this.cue.sample(take,this.progress,cue.mirror)
  if(exit===1)this.cycle.copy(this.cue)
  else this.cycle.mix(this.cue,exit)
  if(enter<1)this.cycle.mix(this.entry,1-enter)
  this.lastTime=m.time;this.lastSpeed=m.speed
  return true
 }
 // A single collision-resolved event carries the load and regain of
 // balance. Keep the lead shoe chosen at release through the catch.
 private catchStride(m:Motion,stop:StrideStop){
   if(this.stride?.stop!==stop){
     // The support marker on a raised toe can trail the ankle by a
     // shoe length. At toe-off that can select the opposite leg on a
     // 30 Hz sample. Compare the actual ankle sockets in the body frame.
     const dx=(m.L.ankle.x-m.R.ankle.x)*m.scale.x,dz=(m.L.ankle.z-m.R.ankle.z)*m.scale.z
     const mirror=dx*Math.sin(m.yawOffset)+dz*Math.cos(m.yawOffset)>0
     this.stride={stop,mirror}
     this.lift=this.swingBrake=undefined
     this.brakeRelease=this.anchorRelease=-Infinity
     this.entry.copy(this.outgoing)
   }
   this.clip='CMUBrake143'
   this.progress=stop.phase
   const enter=smooth(stop.age/.116),exit=smooth((1-stop.phase)/.27)
   this.influence=enter*exit
   this.cue.sample(this.clip,stop.phase,this.stride.mirror)
   if(this.mode==='X'){
     // Keep the returning foot and knee plane of 143_02. Couple the
     // deceleration of 127_20 to the same lead foot. Both takes have
     // pelvis-relative leg links but opposite recorded support sides.
     const load=this.decelerate??=new Performance()
     load.sample('CMUStopRun',stop.age/transfers.C2.seconds,!this.stride.mirror)
     const recovery=1-smooth((stop.age-.20)/.29)
     const body=.74*recovery
     this.cue.position.y+=body*(load.position.y-this.cue.position.y)
     for(const joint of captureJoints){
       if(joint.startsWith('thigh.')||joint.startsWith('knee.')||joint.startsWith('foot.')||joint.startsWith('toes.'))continue
       this.cue.angles[joint].slerp(load.angles[joint],body)
     }
   }
   if(exit===1)this.cycle.copy(this.cue)
   else this.cycle.mix(this.cue,exit)
   if(enter<1)this.cycle.mix(this.entry,1-enter)
   this.lastTime=m.time;this.lastSpeed=m.speed
 }
 private transfer(m:Motion,state:PersonState,idle:number){
  const request=state.groundTravel,id=request?.clip
  const owned=!!m.elapsed&&m.time-this.lastTime<.22&&m.time>this.lastTime&&
    !state.ready&&!state.reacting&&state.phase===undefined&&!!request
  if((this.mode==='W'||this.mode==='X'||this.mode==='N')&&owned&&request.strideStop&&!state.clearance&&state.ground)
   return this.catchStride(m,request.strideStop)
  if(this.stride){
   if(this.influence>.05&&m.elapsed){
    this.interrupted.copy(this.outgoing)
    this.anchorRelease=this.lastTime
   }
   this.stride=undefined
  }
  if(this.fullBrake&&this.performBrake(m,state,owned))return
  const anchor=this.mode==='T'&&owned?request.anchor?.event:undefined
  if(this.anchor&&this.anchor!==anchor){
   if(this.anchor.cancelled&&m.elapsed){
    this.interrupted.copy(this.outgoing)
    this.anchorRelease=this.lastTime
   }
   this.lift=undefined
  }
  if(!m.elapsed||anchor)this.anchorRelease=-Infinity
  this.anchor=anchor
  // A stick-directed jab sets both ready and reacting. Its heading is
  // already owned by DuelTurns, so retain the same lower-body handoff.
  if(!m.elapsed||m.moving||state.phase!==undefined||state.reacting&&!state.ready||id&&id!=='B2'){
   this.brakeRelease=-Infinity
   this.swingBrake=undefined
  }
  else if(this.weightedStops&&state.ready&&this.lift?.id==='B2'&&!this.lift.afterPivot&&
          (m.L.planted||m.R.planted)){
   // Guard can arrive on either side of the recorded heel strike. Start
   // from the leg pose that actually supported the last rendered frame.
   this.entry.copy(this.outgoing)
   this.brakeRelease=this.lastTime
   this.swingBrake=this.lift
  }
  if(!owned)this.lift=undefined
  if(!owned||m.moving||id)this.releaseAt=-Infinity
  else if(this.loadedSteps&&(this.lift?.id==='C16'||this.lift?.id==='B15')){
   // Below the travel dead zone a released reversal has no brake
   // clip. Carry its last complete pose into idle, including the dip.
   this.entry.copy(this.outgoing)
   this.releaseAt=this.lastTime
   this.lift=undefined
  }
  const pivot=this.pivot
  if(pivot?.active){
   if((anchor?.age??pivot.age)<=m.elapsed+.00001)this.entry.copy(this.outgoing)
   this.lift=undefined;this.lastTime=m.time;this.lastSpeed=m.speed
   this.clip='CMUPivot';this.progress=pivot.progress
   const fade=anchor?.pivotSprint?smooth((pivotSeconds-pivot.age)/.23):smooth((.46-pivot.age)/.136)
   const enter=smooth(pivot.age/.071)
   this.influence=enter*fade
   this.cue.sample(this.clip,this.progress,pivot.mirror)
   this.cycle.mix(this.cue,fade)
   if(enter<1)this.cycle.mix(this.entry,1-enter)
   return
  }
  if(pivot?.settling){
   // The ordinary B2 starts on a full walking stride. An interrupted
   // pivot is still between its own heel strikes, including when Walker
   // needs another few ticks to dissipate its small residual velocity.
   this.lift=undefined;this.lastTime=m.time;this.lastSpeed=m.speed
   this.clip='TevyIdle';this.progress=idle
   this.cycle.sample(this.clip,idle)
   return
  }
  if(owned&&isImpulse(id)&&!this.resumeStride){
   if(!this.lift||this.lift.id!==id||request.phase<this.lift.phase)
    this.lift=this.startImpulse(id,m,request.phase)
   this.lift.phase=request.phase
   if(anchor?.kind==='stop')this.lift.mirror=anchor.entry==='L'
  }
  this.lastTime=m.time;this.lastSpeed=m.speed
  if(this.gatheringReversal){
   this.clip='TevyIdle';this.progress=idle
   this.cycle.sample(this.clip,idle)
   // Keep the visible turn rate bounded until the stance has settled.
   m.activity=1-smooth((m.time-this.releaseAt)/reversalGather)
   this.cycle.mix(this.entry,m.activity)
   return
  }
  if(this.swingBrake){
   // If guard arrives mid-swing, let the recording carry the free shoe
   // up to the actual B2 heel strike. Never restart the take at its end.
   const {first,last,seconds,take}=transfers.B2
   const at=(m.time-this.swingBrake.start)/seconds
   if(first+(last-first)*at<210){
    this.entry.sample(take,at,this.swingBrake.mirror)
    this.brakeRelease=m.time
   }else this.swingBrake=undefined
  }
  if(this.finishingBrake){
   // Ready owns the clip and upper body on its first tick. The separate
   // world-space braking displacement is still applied by settleBrake.
   const w=1-smooth((m.time-this.brakeRelease)/brakeBlend)
   this.cycle.position.lerp(this.entry.position,w)
   for(const k of captureJoints){
    if(k==='pelvis'||k.startsWith('thigh.')||k.startsWith('knee.')||k.startsWith('foot.')||k.startsWith('toes.'))
     this.cycle.angles[k].slerp(this.entry.angles[k],w)
   }
   return
  }
  const lift=this.lift
  if(!lift)return
  const sprintCut=lift.cut?.key.startsWith('CurveRun')
  if(lift.cut&&!sprintCut)return this.rideCut(lift,m)
  const {id:key}=lift
  const target=this.wholeSteps&&(key==='C2'||key==='B2'||key==='C1'||key==='B1')?transfers[key]:undefined
  const take=target?.take??key
  const duration=anchor?.duration??target?.seconds??impulses[key][0]
  const end=target?1:impulses[key][2],enter=impulses[key][3],exit=target?.fade??impulses[key][4]
  const age=anchor?.age??m.time-lift.start
  const brake=lift.id==='B2'||lift.id==='C2'
  if(age>=duration||brake&&m.moving&&!id||!brake&&m.standing&&!id){this.lift=undefined;return}
  const phase=anchor?.progress??(lift.from+(end-lift.from)*age/duration)
  const t=lift.weight*smooth((duration-age)/exit)
  this.cue.sample(take,phase,lift.mirror)
  this.clip=take;this.progress=phase;this.influence=t*smooth(age/enter)
  const reversal=this.reversal,free=reversal?facing(this.cycle.angles.head):0
  this.cycle.mix(this.cue,t)
  if(age<enter)this.cycle.mix(this.entry,1-smooth(age/enter))
  if(reversal)this.leadReversal(lift,age,free,smooth(age/enter),t)
  if(sprintCut)this.rideCut(lift,m,true)
 }
 // B2 is in-place. At trailing toe-off (CMU 16_33 frame 167) the
 // stance ankle is .123 leg lengths ahead. Follow a quarter of the
 // remaining measured displacement, independently of the pose blend.
 private settleBrake(m:Motion){
  const lift=this.swingBrake??this.lift
  if(!m.elapsed)this.stopShift=0
  if(lift?.id==='B2'&&!lift.afterPivot&&(this.clip==='CMUStopWalk'||this.swingBrake)){
   const passed=Math.max(0,.123-(this.swingBrake?this.entry:this.cue).legDepth(lift.mirror?'L':'R'))
   this.stopShift=.818*.25*passed*smooth(passed/.04)*this.influence
   this.stopHeading=m.yaw
  }else{
   // Combat and fresh movement own the pose immediately. Keep the
   // outgoing displacement in world space as the body turns under it.
   this.stopShift=Math.max(0,this.stopShift-.36*m.elapsed)
  }
  if(this.stopShift){
   const angle=this.stopHeading-(m.yaw-m.yawOffset)
   this.position.x+=Math.sin(angle)*this.stopShift
   this.position.z+=Math.cos(angle)*this.stopShift
  }
 }
 private author(m:Motion,state:PersonState){
  // C5 can interrupt a V stop with forward speed left. Keep the swept
  // acceleration and return directly to the measured gait. Early releases
  // retain the sprint phase. Once the stop has taken the load, resume
  // just after heel strike on the receiving shoe.
  this.resumeStride=this.mode==='V'&&state.groundTravel?.clip==='C5'&&!!m.elapsed&&
   !state.ready&&!state.reacting&&state.phase===undefined&&(this.resumeStride||!!this.directBrake)
  if(this.resumeStride&&this.directBrake&&this.influence>.9){
   m.phase=(this.directBrake.mirror?.5:0)+.08
  }
  // Align first support under the left shoe. Use the original sample
  // interval within a cycle. The controller determines travelled distance.
  const idle=state.time*30/151-Math.floor(state.time*30/151)
  const loop=!!state.ground||!!state.clearance
  const walk=m.phase+7/24,run=m.phase+4/15
  const w=walk-Math.floor(walk),r=run-Math.floor(run)
  this.clip=m.standing?'TevyIdle':m.running?'GrabRun':'GrabWalk'
  this.progress=m.standing?idle:m.running?r:w
  this.influence=1
  if(!m.activity)this.cycle.sample('TevyIdle',idle)
  else if(this.measuredSteps){
   const straight=this.loadedSteps&&(m.time>=m.pivotUntil||m.time<m.walkPivotUntil)
   const {a,b,mix}=steps(m.secondStep,m.runMix,straight?m.speed:undefined,this.gait)
   this.clip=mix<.5?a:b;this.progress=m.phase
   this.cycle.sample(a,m.phase)
   if(mix>0){
    this.cue.sample(b,m.phase)
    this.cycle.mix(this.cue,mix)
   }
   if(m.activity<1){
    this.cue.sample('TevyIdle',idle)
    this.cycle.mix(this.cue,1-m.activity)
   }
  }else{
   if(m.runMix===1)this.cycle.sample('GrabRun',r,false,loop)
   else{
    this.cycle.sample('GrabWalk',w,false,loop)
    if(m.runMix){
     this.cue.sample('GrabRun',r,false,loop)
     this.cycle.mix(this.cue,m.runMix)
    }
   }
   if(m.activity<1){
    this.cue.sample('TevyIdle',idle)
    this.cycle.mix(this.cue,1-m.activity)
   }
  }
  if(this.mode==='H'||this.wholeSteps){
   this.transfer(m,state,idle)
   if(this.brakeCarry)this.cycle.mix(this.interrupted,this.brakeCarry)
   if(this.pivot&&m.time-this.pivot.released<.122){
    const age=m.time-this.pivot.released
    if(age<=m.elapsed+.00001)this.pivotExit.copy(this.outgoing)
    this.cycle.mix(this.pivotExit,1-smooth(age/.122))
   }
   // The live input owns the new clip and heading immediately. Transport
   // the outgoing load through the legs while combat can own the arms.
   const age=m.time-this.anchorRelease
   if(age>=0&&age<.14&&(!this.pivot||this.pivot.released!==this.anchorRelease)){
    const w=1-smooth(age/.14)
    this.cycle.position.lerp(this.interrupted.position,w)
    for(const k of captureJoints){
     if(k==='pelvis'||k.startsWith('thigh.')||k.startsWith('knee.')||k.startsWith('foot.')||k.startsWith('toes.'))
      this.cycle.angles[k].slerp(this.interrupted.angles[k],w)
    }
   }
   this.outgoing.copy(this.cycle)
  }else if(this.mode==='F'||this.mode==='G')this.cornerPose(m,state)
  const yaw=temp.setFromAxisAngle(up,m.yawOffset)
  this.position.copy(this.cycle.position)
  if(this.nativeGround&&m.forward<1)this.position.z*=m.forward
  this.position.applyQuaternion(yaw)
  if(this.weightedStops)this.settleBrake(m)
  for(const key of captureJoints)this.target[key].copy(this.cycle.angles[key]).multiply(this.basis[key]).premultiply(yaw)
 }
 read(m:Motion,state:PersonState){
  if(this.mode==='D'||this.nativeGround)return this.author(m,state)
  const {time}=state,action=m.standing?'idle':m.running?'run':'walk'
  const dt=time-this.lastTime
  const fixed=state.phase!==undefined&&!state.lockFeet
  if(fixed||!(dt>=0&&dt<.3))this.reset()
  if(this.previous){
   const prior=this.previous
   if(prior!==action&&(!this.event||!corner(this.event.clip)||!m.moving)){
    if(action==='idle')this.trigger(state.ready?'D3':prior==='run'?'C2':'B2',time,.34)
    else if(prior==='idle'){
     this.launchTime=time
     this.trigger(m.running?'C1':'B1',time,m.running?.455:.44)
    }else if(m.running&&time-this.launchTime<.18)this.trigger('C1',this.launchTime,.455,false,time)
    else this.trigger(m.running?'C5':'C4',time,.425)
   }
   const delta=turn(m.yaw-this.yaw)
   if(m.moving&&Math.abs(delta)>dt*1.5){
    if(time-this.turnTime>.09||delta*this.rotation<0){
     this.rotation=0
     this.turnRun=prior==='run'||m.running
    }
    this.turnTime=time;this.rotation+=delta
    const turnSize=Math.abs(this.rotation)
    if(turnSize>.32){
     const about=turnSize>Math.PI*.72,positive=this.rotation>0
     const clip=about?(this.turnRun?'C16':'B15'):this.turnRun?(positive?'C11':'C14'):(positive?'B9':'B12')
     if(!this.event||!corner(this.event.clip))this.trigger(clip,time,.39)
     if(about&&this.event&&this.event.clip!==clip)this.trigger(clip,time-.1,.49,positive===this.turnRun,time)
    }
   }
  }
  this.previous=action;this.yaw=m.yaw;this.lastTime=time
  const event=this.event
  const base=m.standing?'B1':m.running?'C3':'B3'
  this.clip=base;this.influence=0
  this.progress=m.standing?0:m.phase
  this.cycle.sample(base,this.progress)
  if(event){
   const t=(time-event.start)/event.duration
   if(t>=1)this.event=undefined
   else{
    this.clip=event.clip
    this.progress=t
    const entry=smooth((time-event.entered)/.168),exit=smooth((1-t)/.46)
    this.influence=entry*exit
    this.cue.sample(event.clip,t,event.mirror)
    this.cycle.mix(this.cue,exit)
    if(entry<1)this.cycle.mix(this.outgoing,1-entry)
   }
  }
  const yaw=temp.setFromAxisAngle(up,m.yawOffset)
  this.position.copy(this.cycle.position).applyQuaternion(yaw)
  for(const key of captureJoints)this.target[key].copy(this.cycle.angles[key]).multiply(this.basis[key]).premultiply(yaw)
 }
}
