import {brakePath,pivotPath} from './anchor-keys.ts'
import {rootSpeed} from './pace-keys.ts'
import {pivotFrame,pivotFraction,pivotSeconds} from './pivot-arc.ts'

type Side='L'|'R'
type Point={x:number;z:number}
type Origin=Point&{yaw:number}
type Patch=Point&{side:Side;loaded:boolean;gap:number}
type Observation={root:Point;hip:Point;L:Patch;R:Patch}
// The fastest sample in 143_32 turns 13.28 rad/s at a half turn.
// At 1.2x the take remains under Walker's 16.3 rad/s steering limit.
const sprintRate=1.2,launchSeconds=.285
type Kind='stop'|'pivot'|'reverse'
const unit=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>{const t=unit(v);return t*t*(3-2*t)}
const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
function path(values:readonly number[],index:number){
 const at=Math.max(0,Math.min(values.length-1,index)),i=Math.min(values.length-2,Math.floor(at))
 return values[i]+(values[i+1]-values[i])*(at-i)
}

// A single sweep request, shared by the movement and displayed pose clocks.
// The floor solver publishes the actual supporting tread after IK. It never
// moves the capsule or rewinds an already resolved step.
export class AnchorEvent {
 kind:Kind
 age=0
 phase=0
 progress=0
 requestX=0
 requestZ=0
 achievedX=0
 achievedZ=0
 distance=0
 exit?:{side:Side;distance:number}
 load=0
 yaw?:number
 plant?:Patch
 cancelled?:'wall'|'input'|'reset'
 private sprintAt?:number
 private launchSpeed=0
 get pivotSprint(){return this.sprintAt!==undefined}
 readonly entry:Side
 readonly angle:number
 readonly startYaw:number
 readonly ux:number
 readonly uz:number
 readonly speed:number
 readonly goal:number
 private readonly brake:number
 private readonly inward:number
 private readonly vx:number
 private readonly vz:number
 constructor(kind:Kind,root:Origin,stance:Observation,x:number,z:number,dx:number,dz:number){
  this.kind=kind
  this.vx=x;this.vz=z
  this.speed=Math.hypot(x,z);this.goal=Math.hypot(dx,dz)
  this.ux=this.goal?dx/this.goal:x/this.speed
  this.uz=this.goal?dz/this.goal:z/this.speed
  this.startYaw=root.yaw
  this.angle=wrap(Math.atan2(this.ux,this.uz)-root.yaw)
  const {L,R}=stance
  const foot=L.loaded!==R.loaded?(L.loaded?L:R):L.gap<R.gap?L:R
  this.entry=foot.side
  this.plant=foot.loaded?foot:undefined
  // A trailing contact shortens the reachable braking arc. In flight the
  // nearest descending foot sets the mirror, without inventing a plant.
  const along=foot.loaded?((foot.x-stance.hip.x)*x+(foot.z-stance.hip.z)*z)/Math.max(.1,this.speed):0
  const reach=unit((along+.22)/.48)
  this.brake=(.399+.078*reach)*this.speed/5.4
  this.inward=.114+.018*reach
 }
 get carry(){
  if(this.kind!=='stop')return 0
  const tail=path(brakePath,28*this.progress)-brakePath[13]
  return Math.max(0,tail)*.001*unit(this.distance/brakePath[13]*1000)*
   (1-smooth((this.progress*112-76)/36))
 }
 // A late sprint can still be accelerating after frame 500. At that
 // point surrender yaw and gait to the normal stride, without a new take.
 get clip(){
  if(this.kind==='pivot')return this.phase<1?'B1':undefined
  return this.kind==='stop'?'C2':'C16'
 }
 get duration(){
  if(this.sprintAt!==undefined)return this.sprintAt+Math.max(launchSeconds,(pivotSeconds-this.sprintAt)/sprintRate)
  return this.kind==='stop'?.56:this.kind==='pivot'?pivotSeconds:.37
 }
 accepts(dx:number,dz:number){
  const goal=Math.hypot(dx,dz)
  if(this.kind==='stop')return goal<1e-5
  if(goal<=1e-5||(dx*this.ux+dz*this.uz)/goal<=.94)return false
  if(this.kind==='pivot'&&(this.pivotSprint||goal>2.85))return goal>2.85
  return Math.abs(goal-this.goal)<.84
 }
 advance(dt:number,dx:number,dz:number,sweptSpeed:number){
  const before=this.age
  this.age+=dt
  const t=this.age
  this.phase=unit(t/this.duration)
  if(this.kind==='stop'){
   // The measured 127_20 path through frame 154 carries the sweep.
   // The remaining approach to double support belongs to the pelvis.
   const frame=(s:number)=>13*unit(s/.20)
   const distance=(s:number)=>this.brake*path(brakePath,frame(s))/brakePath[13]
   const d=distance(t)-distance(before)
   this.requestX=this.ux*d;this.requestZ=this.uz*d
   this.progress=(frame(t)*4+60*unit((t-.20)/.36))/112
   this.load=smooth(this.progress*112/22)*(1-smooth((this.progress*112-31)/41))
  }else if(this.kind==='pivot'){
   const goal=Math.hypot(dx,dz)
   if(goal>2.85&&!this.pivotSprint){
    this.sprintAt=before
    this.launchSpeed=sweptSpeed
   }
   const run=this.sprintAt
   const prior=run===undefined?before:before+(before-run)*(sprintRate-1)
   const time=run===undefined?t:t+(t-run)*(sprintRate-1)
   this.phase=unit(time/pivotSeconds)
   const frame=pivotFrame(this.phase)
   this.progress=(frame-336)/164
   this.yaw=this.phase<1?this.startYaw+this.angle*pivotFraction(this.phase):undefined
   // Preserve the strike-to-strike arc, then give the live stick the
   // push-off as the left heel lands at frame 452 (mirrored if needed).
   const arc=(s:number)=>path(pivotPath,37*unit(s/pivotSeconds))*.001
   const mid=pivotFrame(unit((time+prior)/2/pivotSeconds))
   const exit=smooth((mid-414)/(460-414))
   const speed=Math.min(goal,.54*(arc(time)-arc(prior))/dt)
   let drive=speed+(goal-speed)*exit
   if(run!==undefined){
    // C1 reaches full stride at key 18. Give the sprint input a
    // response on this sweep without restarting the pivot's foot clock.
    const keys=rootSpeed.C1
    const k=18*unit(((before+t)*.5-run)/launchSeconds)
    const push=(path(keys,k)-keys[0])/(keys[18]-keys[0])
    drive=Math.max(speed+(Math.min(goal,2.2)-speed)*exit,this.launchSpeed+(goal-this.launchSpeed)*push)
   }
   const weight=dt*drive/goal
   this.requestX=dx*weight;this.requestZ=dz*weight
   this.load=smooth((frame-352)/28)*(1-smooth((frame-424)/36))
  }else{
   // C16's minimum horizontal speed occurs at key 11 of 20. Put that
   // sample over the selected stance and integrate both sides of zero
   // separately so crossing a render boundary never flips at full speed.
   const mid=(t+before)*.5,enter=this.inward,exit=.269
   const key=(s:number)=>s<enter?11*unit(s/enter):11+9*unit((s-enter)/(exit-enter))
   const keys=rootSpeed.C16
   const k=key(mid),minimum=keys[11]
   const from=mid<enter
   const strength=unit((path(keys,k)-minimum)/(keys[from?0:20]-minimum))
   this.requestX=(from?this.vx:dx)*strength*dt
   this.requestZ=(from?this.vz:dz)*strength*dt
   this.progress=key(t)/20
   this.yaw=this.startYaw+this.angle*smooth(t/.296)
   this.load=smooth(t/enter)*(1-smooth((t-enter)/(exit-enter)))
  }
 }
}

export class AnchorMotion {
 private last?:Observation
 event?:AnchorEvent
 observe(observation:Observation){
  this.last=observation
  const e=this.event
  if(!e)return
  const {L,R}=observation
  const preferred=e.plant?.side??e.entry
  e.plant=observation[preferred].loaded?observation[preferred]:L.loaded?L:R.loaded?R:undefined
  if(e.kind==='reverse'&&e.age>=.177&&e.plant&&!e.exit)e.exit={side:e.plant.side,distance:e.distance}
 }
 cancel(reason:NonNullable<AnchorEvent['cancelled']>){
  if(this.event)this.event.cancelled=reason
  this.event=undefined
  if(reason==='reset')this.last=undefined
 }
 request(root:Origin,x:number,z:number,dx:number,dz:number,dt:number){
  const v=Math.hypot(x,z),goal=Math.hypot(dx,dz),stance=this.last
  if(this.event){
   if(!this.event.accepts(dx,dz)){
    // A sprint can reverse while the last step is still braking. Keep the
    // actual support for the new cut, even below the normal sprint gate.
    // Once the pivot reaches sprint speed it can also brake or reverse.
    const sprint=this.event.pivotSprint&&v>3.7
    const turn=(sprint||this.event.kind==='stop'&&v>.55&&goal>3.7)&&x*dx+z*dz<-.8*v*goal
    this.cancel('input')
    const stop=sprint&&!goal
    if(!stance||!(turn||stop))return
    this.event=new AnchorEvent(turn?'reverse':'stop',root,stance,x,z,dx,dz)
   }else if(this.event.age+dt>=this.event.duration){this.event=undefined;return}
  }else{
   // A skipped draw may leave a measurement a few physics ticks old.
   // Decline a stale plant across a teleport, vehicle or pose reset.
   if(!stance||Math.hypot(root.x-stance.root.x,root.z-stance.root.z)>.32)return
   const kind=v>3.7&&!goal?'stop':v>3.7&&x*dx+z*dz<-.8*v*goal?'reverse':
    v<.1&&goal>0&&dx*Math.sin(root.yaw)+dz*Math.cos(root.yaw)<-.68*goal?'pivot':undefined
   if(!kind)return
   this.event=new AnchorEvent(kind,root,stance,x,z,dx,dz)
  }
  this.event.advance(dt,dx,dz,v)
  return this.event
 }
 resolve(move:Point,dt:number){
  const e=this.event
  if(!e)return false
  e.achievedX=move.x;e.achievedZ=move.z
  e.distance+=move.x*e.ux+move.z*e.uz
  if(Math.hypot(move.x-e.requestX,move.z-e.requestZ)<=.01*dt)return false
  this.cancel('wall')
  return true
 }
}
