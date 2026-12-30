import type {StrideStop} from '../sim/stride-stop.ts'
import type {AnchorMotion} from '../sim/anchor-motion.ts'
import {runningHips,runningShoe,runTarget} from './travel-run.ts'
import {travelAt,type travelPlayer} from './travel.ts'
import type {FootClearance} from './foot-clearance.ts'
import {newStride,readStride} from './recorded-stride.ts'
import { gaitReference } from './gait-reference.ts'
import { Euler, Quaternion, Vector3, type Bone, type Object3D } from 'three'

export type GroundSample=((x:number,z:number)=>number|undefined|null)&{
  step?:(x:number,z:number,yaw:number,size:number,stance:number)=>number
}
export type MotionInput={
  /** Controller-owned, collision-resolved timing. The pose never drives it. */
  groundTravel?:Readonly<{clip?:string;phase:number;pivoting?:boolean;anchor?:AnchorMotion;bodyBraking?:boolean;strideStop?:StrideStop}>
  time:number;speed:number;phase?:number
  /** Residents take shorter steps between kerbs than on an open pavement. */
  crossing?:boolean
  /** Absolute, continuous ground height in metres. Undefined excludes a missing tile. */
  ground?:GroundSample
  clearance?:FootClearance
  /** Signed radians per second, positive towards local +X. Otherwise inferred from the root. */
  turnRate?:number
  /** Explicit phase is normally a seek. Override to sample a moving root at a supplied phase. */
  lockFeet?:boolean
  /** An interrupted resident turns towards the other person while coming to rest. */
  reacting?:boolean
  /** Only a physical hit can initiate the stagger. Conversation and guard can also turn. */
  impact?:boolean
}

const TAU=2*Math.PI
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const cycle=(p:number)=>p-Math.floor(p)
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const smooth=(t:number)=>t*t*(3-2*t)
const treadEdge=(angle:number)=>angle>0?.19:-.091
const one=new Vector3(1,1,1),gait=gaitReference(0,0)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const approach=(a:number,b:number,step:number)=>a+clamp(b-a,-step,step)

const lastGather=23
function foot(){
  return {
    onStep:false,planted:false,transferred:false,pivotAt:-Infinity,phase:0,locked:false,stance:0,earlyRelease:1,
    sole:new Vector3(),ankle:new Vector3(),normal:new Vector3(0,1,0),
    orientation:new Quaternion(),anchor:new Vector3(),
    anchorYaw:0,releaseX:0,releaseZ:0,releaseYaw:0,toe:0,
    previous:new Vector3(),previousLift:0,previousPitch:0,previousYaw:0,pitch:0,heading:0,
    start:new Vector3(),startPitch:0,startYaw:0,settleAt:0,
    stop:new Vector3(),stopYaw:0
  }
}
type LegGeometry={length:number;offset:Vector3;height:number}
type FittedReach={origin:Vector3;L:LegGeometry;R:LegGeometry}
export function newMotion(){
  return {
    reach:undefined as FittedReach|undefined,
    L:foot(),R:foot(),travel:undefined as ReturnType<typeof travelPlayer>|undefined,take:newStride(),time:NaN,phase:0,secondStep:false,turnRate:0,cadence:0,stepLength:0,bank:0,
    anticipate:0,slide:0,speed:0,forward:1,changing:false,root:new Vector3(),scale:new Vector3(1,1,1),yaw:0,running:false,moving:false,
    stopHeading:0,stopTurn:0,staggerAt:-Infinity,releasedAt:-Infinity,
    // Only the shoe that landed first has a final gathering step. Its
    // landing remains fixed when a reply starts or a frame is repeated.
    get rightSupportIn():number{
      return this.R.settleAt<=.1&&Number.isFinite(this.staggerAt)?this.staggerAt+lastGather/60-this.time:-Infinity
    },
    walkPivotUntil:-Infinity,pivotUntil:-Infinity,activity:0,runMix:0,yawOffset:0,stopTime:0,startTime:-Infinity,startTurn:false,elapsed:0,standing:false,pelvisHeight:.922
  }
}
export type Motion=ReturnType<typeof newMotion>
type Foot=Motion['L']
type Limb={
  s:number; thigh:Bone;knee:Bone;foot:Bone;shoulder:Bone;elbow:Bone;hand:Bone;grip:Bone
}
type MotionRig={
  motion:Motion;pelvis:Bone;spine:Bone;chest:Bone;head:Bone;limbs:Limb[]
}

export function resetMotion(m:Motion){
  m.staggerAt=m.walkPivotUntil=m.pivotUntil=m.startTime=-Infinity;m.time=NaN;m.moving=m.running=m.standing=false;m.speed=m.turnRate=m.bank=0
  m.activity=m.runMix=m.yawOffset=m.elapsed=0
  m.startTurn=false;m.stopTurn=0;m.releasedAt=-Infinity;m.forward=1
  for(const f of [m.L,m.R]){
    f.pivotAt=-Infinity;f.onStep=f.locked=f.planted=f.transferred=false;f.earlyRelease=1
    f.releaseX=f.releaseZ=f.releaseYaw=0
  }
}

/** Full left-to-left cycles per second. Both cadence and stance set travelled distance. */
export function gaitCadence(action:'walk'|'run',speed:number){
  const v=Math.abs(speed)
  // The controller still travels 2.2 and 5.4 m/s. Let stride length, not
  // extra footfalls, supply the last part of each speed range.
  return action==='run'?clamp(1.25+.074*v,1.38,1.88):clamp(.51+.388*v,.64,1.48)
}
function hermite(t:number,a:number,b:number,m:number,n:number) {
  return a+t*(m+t*(3*(b-a)-2*m-n+t*(2*(a-b)+m+n)))
}
// Hermite tangents carry the ankle through intermediate keys. Only real
// reversals have zero slope. Clamping each key produced a visible double kick.
function arc(t:number,a:number,b:number,c:number,d:number) {
  const rise=b/.36,down=(d-b)/.52,land=d>0?-c/.33:0
  if(t<.16)return hermite(t/.16,0,a,0,rise*.16)
  if(t<.36)return hermite((t-.16)/.20,a,b,rise*.20,0)
  if(t<.67)return hermite((t-.36)/.31,b,c,0,down*.31)
  if(t<.88)return hermite((t-.67)/.21,c,d,down*.21,land*.21)
  return hermite((t-.88)/.12,d,0,land*.12,0)
}
function recover(t:number,half:number,velocity:number,run:number){
  // Tangents are metres per unit of swing. Scale the overrun with that
  // tangent so that a fast shoe cannot reverse twice before touchdown.
  const behind=half+velocity*mix(.051,.083,run),ahead=half+velocity*mix(.042,.040,run)
  if(t<.19){
    // The shoe still rolls off the ball before the lower leg swings.
    // Keep the early ankle path back without changing lift or cadence.
    const u=t/.19
    const roll=run*velocity*.09*u*u*(1-u)**3
    return hermite(u,-half,-behind,-velocity*.19,0)-roll
  }
  if(t<.861)return hermite((t-.19)/.671,-behind,ahead,0,0)
  return hermite((t-.861)/.139,ahead,half,0,-velocity*.139)
}
function positivePart(value:number,width:number){
  if(value<=-width)return 0
  if(value>=width)return value
  return (value+width)**2/(4*width)
}
const shoe=runTarget()
const frame=new Euler(),up=new Vector3(0,1,0)
const base=new Vector3(),direction=new Vector3(),knee=new Vector3(),pole=new Vector3()
const local=new Quaternion(),parent=new Quaternion(),rest=new Vector3(),axis=new Vector3()

/** The toes can turn farther than the knee. Keep the flexion plane
 * close to the hip-to-ankle line when the outside foot turns inward. */
export function kneePole(side:number,heading:number){
  return side*(.009+clamp((heading*side-.064)*.29,-.035,.17))
}

/** The pole points towards the knee. The ankle is independently aligned to the ground. */
export function solveLeg(leg:Limb,hips:Bone,target:Foot) {
  base.copy(leg.thigh.position).applyQuaternion(hips.quaternion).add(hips.position)
  const a=leg.knee.position.length(),b=leg.foot.position.length()
  const d=clamp(direction.subVectors(target.ankle,base).length(),Math.abs(a-b)+.001,a+b-.0001)
  direction.normalize()
  const along=(a*a+d*d-b*b)/(2*d)
  pole.set(kneePole(leg.s,target.heading),0,1)
  pole.addScaledVector(direction,-pole.dot(direction)).normalize()
  knee.copy(base).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  local.copy(hips.quaternion).invert()
  leg.thigh.quaternion.setFromUnitVectors(rest.copy(leg.knee.position).normalize(),
    axis.subVectors(knee,base).applyQuaternion(local).normalize())
  parent.copy(hips.quaternion).multiply(leg.thigh.quaternion)
  local.copy(parent).invert()
  leg.knee.quaternion.setFromUnitVectors(rest.copy(leg.foot.position).normalize(),
    axis.subVectors(target.ankle,knee).applyQuaternion(local).normalize())
  leg.foot.quaternion.copy(parent).multiply(leg.knee.quaternion).invert().multiply(target.orientation)
}

// Keep the last world footprint independently of any heading correction on the
// visible pelvis. This also gives a stable starting point for a short gathering step.
function previousFoot(f:Foot,m:Motion,scale:Vector3,startingStop:boolean,reacting=false) {
  const u=Math.sin(m.yaw),v=Math.cos(m.yaw)
  if(startingStop){
    f.stop.copy(f.previous)
    f.stopYaw=f.previousYaw
  }
  const dx=f.previous.x-m.root.x,dz=f.previous.z-m.root.z
  f.previous.set((dx*v-dz*u)/scale.x,(f.previous.y-m.root.y)/scale.y,(dx*u+dz*v)/scale.z)
  f.previousYaw=wrap(f.previousYaw-m.yaw)
  if(startingStop){
    // previous.y is relative to the new root, including any road grade.
    // Only the shoe's clearance belongs in the gathering arc.
    f.start.y=f.previousLift
    f.startPitch=f.previousPitch
    f.settleAt=0
  }
  // During a turn the pelvis can still rotate as the controller comes
  // to rest. A struck resident instead follows the encounter heading.
  // Keep the first local footprint so a turn cannot cross the legs.
  if(startingStop||!reacting&&m.standing&&m.time-m.stopTime<.32){
    const x=f.stop.x-m.root.x,z=f.stop.z-m.root.z
    f.start.x=(x*v-z*u)/scale.x
    f.start.z=(x*u+z*v)/scale.z
    f.startYaw=wrap(f.stopYaw-m.yaw)
  }
}
function target(f:Foot,side:number,m:Motion,state:MotionInput,scale:Vector3,lock:boolean,routeYaw:number,cover?:Foot,land=false) {
  const run=m.runMix,p=cycle(m.phase+(side>0?0:.5)),s=m.speed
  const departure=smooth(clamp((m.time-m.startTime)/.143,0,1))
  const strength=clamp(s/mix(1.3,3,run),.07,1)*departure
  const stride=s/(m.cadence*scale.z)
  // Ground contact shortens as the runner accelerates into a sustained sprint.
  const support=.921-.165*smooth(clamp((s-4.8)/.6,0,1))*run
  const walkContact=.546-.026*smooth(clamp((s-1.35)/.75,0,1))
  // During a reversal the speed can pass through zero for one tick.
  // Keep the short support through that transfer, within the usual reach.
  const replacing=!m.standing&&p>=f.phase&&m.time-f.pivotAt<.14
  const pivoting=lock&&(m.time<m.pivotUntil||replacing)
  const turning=pivoting&&!m.standing
  const transfer=turning&&m.changing?clamp((4.9-s)*.64,0,1):0
  // An accelerating runner shortens support. Finish a replacement
  // already under way before advancing to the next toe-off.
  const budget=Math.min(mix(walkContact,.313+.064*transfer,run),support/Math.max(.001,stride))
  const duration=turning&&replacing?Math.max(f.stance,budget):budget
  const half=stride*duration*.5
  const wasDown=f.planted
  if(p<f.phase || m.standing || !lock)f.earlyRelease=1
  // When entering a sharp turn the first contact was planned before its
  // curvature was known. Release that shoe before the ankle reaches its yaw
  // limit. A clamped ankle yaw would pin the centre while scraping the toe.
  // Load the outside leg at the start of a turn. The first footprint
  // points into the corner, so only release on a yaw error that is growing.
  const launching=m.time-m.startTime<.14&&s<=2.21
  const twist=wrap(f.anchorYaw-m.yaw)
  const pivot=wasDown && f.locked && lock && p<duration && p>=f.phase && !m.standing &&
    (side*f.previous.x<(launching?.038:Math.abs(m.turnRate)<.7?.054:.063) || Math.abs(twist)>(launching?1.095:.85)&&twist*m.turnRate<=0 || Math.hypot(f.previous.z,f.previous.x-side*.11)>.538)
  // A hard change of heading can use up the support leg well before
  // the opposite foot comes down. Take a short replacement step within
  // this stance instead of suspending both legs until the next cycle.
  const stepTime=mix(.082,.061,run)
  const aboutFace=m.changing&&run>.55&&Math.abs(m.anticipate-m.yawOffset)>.95
  const replant=turning&&m.time<m.pivotUntil&&pivot&&(aboutFace||duration-p>stepTime*m.cadence*(run>.8?.85:1))
  if(pivot){
    if(replant){f.locked=false;f.pivotAt=m.time-m.elapsed}
    else f.earlyRelease=f.phase
  }
  const stance=Math.min(duration,f.earlyRelease)
  // A walk can restart on the other leg from the last recoil step.
  // Keep the actual supporting tread through the first weight transfer.
  const turn=Number.isFinite(routeYaw)?wrap(routeYaw-m.yaw):0
  const inside=side*turn>.25
  const carry=wasDown&&f.locked&&side*f.previous.x>.038&&(
    inside&&p>.72&&m.time-m.startTime<=.04||
    side*turn<-.25&&p>=stance&&p<stance+.018&&f.earlyRelease===1)
  const t=carry?0:Math.max(0,(p-stance)/(1-stance))
  f.planted=carry||p<stance
  f.phase=p
  f.stance=stance
  let pitch=arc(t,mix(.296,.822,run),mix(.369,1.021,run),mix(.045,.138,run),mix(-.19,-.264,run))*strength
  let lift=arc(t,mix(.065,.155,run),mix(.101,.348,run),mix(.082,.184,run),mix(.029,.061,run))*strength
  if(t>0){
    // Roll the back foot off the forefoot and the approaching shoe onto
    // its heel. Both rolls meet a stationary full sole at support.
    const push=t*(1-t)**19*mix(.079,.12,run)
    const land=(1-t)*t**19*mix(.09,.64,run)
    lift+=(push+land)*strength
    pitch+=(push*4.6-land*4.1)*strength
  }
  const k=side>0?10:26,take=m.take
  const free=Math.sin(Math.PI*t)**2
  const gaitWeight=free*(1-.52*clamp(Math.abs(m.turnRate)/3.3,0,1))
  const clip=m.travel?.pose,j=side>0?9:21
  const follow=clip?1-smooth(clamp(Math.abs(m.turnRate)/2.15,0,1)):0
  const flexion=take[k+14],toeHeight=take[k+15],ankleHeight=take[k+9]
  const rise=Math.max(0,ankleHeight-.073)*mix(.8,1.43,run)+Math.max(0,flexion-.63)*.051
  const solePitch=clamp(take[k+11]-.417,-.31,1.18)
  pitch=mix(pitch,solePitch*strength,.72*gaitWeight)
  lift=mix(lift,rise*strength,.68*gaitWeight)
  // Fold the trailing leg on the upswing without moving either support endpoint.
  const sprint=run*smooth(clamp((s-3.1)/2.3,0,1))
  const fold=4*t*(1-t)*(1.5-t)
  // Earlier heel recovery closes the shin while it is still behind
  // the thigh. Both lobes have zero velocity at lift-off and landing.
  const recovery=.09+9*(1-t)**8
  lift+=recovery*sprint*strength*fold*fold*gaitWeight*free
  // Retarget only the unconstrained arc of the swing leg. Both end
  // points and their velocities belong to the physical foot lock.
  if(clip){
    const fold=Math.max(0,clip[j+10]-.44)
    const arc=Math.max(0,clip[j+7]-.105)*mix(.81,1.12,run)+fold*.087
    const cue=gaitWeight*follow
    // The capture traverses a longer runway than our controller. Use
    // measured thigh extension to gather the lower leg before knee drive.
    const closing=smooth(clamp((clip[j+9]+.69)/.62,0,1))
    const roll=clamp(clip[j+11]-.484,-.29,1.19)
    pitch=mix(pitch,roll*strength,cue*.57)
    lift=mix(lift,arc*strength,cue*mix(.63,.225,run))
    lift+=.072*closing*fold*sprint*strength*cue
  }
  // Once the shoe is free, the captured ankle path and shoe rotation
  // replace the old arc. Blend only near the fixed support at either end.
  const blend=clamp(Math.min((t-.085)/.32,(1-t)/.3),0,1)
  const swingWindow=blend**3*(10+blend*(6*blend-15))
  const walkFoot=clip?swingWindow*follow*(1-run)**4*strength**3:0
  if(clip&&walkFoot){
    // The recordings use the ball joint as the toe marker and the ankle
    // for height. Remove the source shoe's bind pitch and the target offset.
    const angle=clamp(clip[j+11]-.49,-.34,1.28)
    const above=clip[j+7]-.092*Math.cos(angle)-.018
    lift=mix(lift,above,walkFoot)
    pitch=mix(pitch,angle,walkFoot)
  }
  // Transfer load over the forefoot as the heel leaves the pavement.
  // Bring in the recorded shoe pitch before the free swing. The other
  // leg is already supporting, so the toe may peel off without sliding.
  // A footprint that still belongs to the previous heading must first
  // lift clear. Turning it around the normal toe pivot would scrape it.
  const releaseWeight=clip&&t>0&&t<.36&&!m.standing?(1-run)**4*(1-smooth(clamp((t-.09)/.27,0,1))):0
  const offset=releaseWeight?Math.hypot(f.releaseX,f.releaseZ,.19*f.releaseYaw):0
  const aligned=1-smooth(clamp(offset/.023,0,1))
  const rocker=releaseWeight*aligned*follow*strength**3
  let edgeHeight=0
  if(clip&&rocker){
    const angle=clamp(clip[j+11]-.49,0,1.28)*hermite(clamp(t/.225,0,1),0,1,.47,0)
    pitch=mix(pitch,angle,rocker)
    if(m.elapsed>0)pitch=approach(f.previousPitch,pitch,18*m.elapsed)
    // Transfer the contact patch along the rounded trainer, from under
    // the ball to the tip. A fixed 19 cm edge lifts the toe at low pitch.
    edgeHeight=.137+.053*smooth(clamp(pitch/.94,0,1))
    lift=mix(lift,edgeHeight*Math.sin(pitch)+Math.max(0,pitch-.92)*.028,rocker)
  }
  const firstStride=m.time-m.startTime<.62
  if(aligned<1&&!turning&&!firstStride){
    const gather=releaseWeight*(1-aligned)*smooth(clamp(t/.10,0,1))
    lift+=Math.min(.022,.20*offset)*gather
  }
  // Full source authority once the shoe has cleared the support patch.
  // Keep the tangent and lift of the locked tread at both ends.
  const edge=clamp(Math.min(t,1-t)/mix(.22,.285,sprint),0,1)
  const airborne=edge**3*(10+edge*(6*edge-15))
  const runFoot=clip?airborne*follow*run*strength**2:0
  if(clip&&runFoot){
    runningShoe(shoe,clip,j,m.travel!.actions[3].getEffectiveWeight(),half,t)
    lift=mix(lift,shoe.lift,runFoot)
    pitch=mix(pitch,shoe.pitch,runFoot)
  }
  // A pivot only invalidates the straight runway, not heel recovery.
  // Keep captured vertical travel independent of lateral foot placement.
  // Start and end on the tangent of the existing ground contact.
  if(clip&&follow<1&&!f.planted&&!m.standing&&m.time-m.startTime>.20){
    const blend=airborne*(1-follow)*strength*smooth(clamp((t-.065)/.11,0,1))
    const roll=clamp(clip[j+11]-.49,-.34,1.28)
    pitch=mix(pitch,roll,blend*.8)
    const height=clip[j+7]-.092*Math.cos(pitch)-.018
    lift=mix(lift,height,blend)
  }
  const laneOffset=clamp(take[k+10]-mix(.108,.061,run),-.044,.052)
  const sideTravel=clip?mix(laneOffset,clamp(clip[j+8]-.112,-.027,.028),.72*follow):laneOffset
  const lateral=mix(.107,.1,run)+free*(.004+.238*sideTravel)-walkFoot*.004
  // Aim at the midpoint of the next support arc. Using a straight tangent on a
  // hairpin places the inside shoe across the outside leg halfway through stance.
  const horizon=(duration*.5-(p<stance?p:0))/m.cadence
  const ahead=clamp(m.turnRate*horizon,-.84,.84)
  const anticipation=p<stance?1:smooth(clamp((t-.425)/.575,0,1))
  const lane=side*lateral
  const radius=Math.abs(m.turnRate)>.001?s/m.turnRate:0
  const biasX=radius?(radius/scale.x-lane)*(1-Math.cos(ahead)):0
  const biasZ=radius?(radius-lane*scale.x)*Math.sin(ahead)/scale.z-s*horizon/scale.z:0
  const rawX=side*(.078+positivePart(side*(lane+biasX*anticipation)-.078,.021))
  const measured=clamp((take[k+8]+mix(.052,.025,run))*mix(1.17,1.56,run),-.525,.55)
  const reach=clip?clamp((clip[j+6]+mix(.045,.068,run))*mix(1.29,1.04,run),-.515,.55):measured
  const arcZ=mix(recover(t,half,stride*(1-stance),run),mix(measured,reach,.54*follow)*strength,gaitWeight*.78)
  const passZ=clip?(clip[j+6]+.044)*(half/.326)-.092*Math.sin(pitch):arcZ
  // At heel strike, the point above the heel is already travelling back
  // under the pelvis. Let the recorded heel lead decay before bearing weight.
  const bearing=smooth(clamp((t-.76)/.24,0,1))
  const rollIn=clip?bearing*(1-bearing)*(1-run)*follow*strength:0
  const released=clamp(t/.215,0,1)
  const toeOff=clip?(1-run)*follow*strength:0
  const toeZ=-half-stride*(1-stance)*t+.19*(1-Math.cos(pitch))
  const travelZ=mix(mix(arcZ,passZ,walkFoot)+rollIn*.022+(toeZ-arcZ)*(1-smooth(released))*toeOff*.5,toeZ,rocker)
  const flight=runFoot?mix(travelZ,shoe.z,runFoot):travelZ
  const rawZ=(p<stance?half-stride*p:flight)+biasZ*anticipation
  let x=rawX,z=rawZ,heading=side*(.064+clamp(take[k+12],-.093,.137)*gaitWeight*.45)+ahead*anticipation
  // Aim the short first step in the direction the controller is already
  // moving. Landing on the lagging pelvis tangent would cross the legs.
  if(launching&&Math.abs(m.turnRate)>.6&&!wasDown&&(p>.72||p<.09)){
    const h=clamp(m.anticipate-m.yawOffset,-1.83,1.83)
    const landing=clamp(half-.024,.17,.36)
    const cx=side*.154,cz=landing
    x=cx*Math.cos(h)+cz*Math.sin(h)
    z=cz*Math.cos(h)-cx*Math.sin(h)
    heading=h+side*.064
  }
  // During an about-face, land the free shoe along the resumed path.
  // Finish the swing above the rolling tread as the pelvis catches up.
  if(inside&&!wasDown&&(p>.72||p<.16)){
    const h=clamp(turn,-1.55,1.55),cx=side*.138
    const cz=clamp(half,.17,.36)
    x=cx*Math.cos(h)+cz*Math.sin(h)
    z=cz*Math.cos(h)-cx*Math.sin(h)
    heading=h+side*.064
    if(t>0){
      const up=smooth(clamp((m.time-m.startTime-.03)/.04,0,1))
      lift=Math.max(lift,Math.sin(pitch)*treadEdge(pitch)+.031*up/scale.y)
    }
  }
  const u=Math.sin(m.yaw),v=Math.cos(m.yaw)
  // Use the remaining fraction of the same arc each tick. Its starting
  // point is the last world footprint in the current pelvis frame.
  if(turning&&f.planted&&!f.locked&&m.time-f.pivotAt<.14){
    const aim=clamp(m.anticipate-m.yawOffset,-.72,.72)
    const prior=clamp((m.time-m.elapsed-f.pivotAt)/stepTime,0,1)
    const gather=clamp((m.time-f.pivotAt)/stepTime,0,1)
    const part=gather<1?(smooth(gather)-smooth(prior))/Math.max(1e-9,1-smooth(prior)):1
    x=mix(f.previous.x,side*.147+aim*.024,part)
    z=mix(f.previous.z,clamp(z,-.105,.13)*(1-Math.abs(aim))-side*.09*aim,part)
    heading=side*.064+aim
    if(gather<1){
      lift=.031*Math.sin(gather*Math.PI)
      f.planted=false
    }
  }
  if(!lock){f.locked=false;f.releaseX=f.releaseZ=f.releaseYaw=0}
  if(m.standing){
    const age=m.time-m.stopTime
    let gather=clamp((age-f.settleAt)/.156,0,1)
    let k=smooth(gather)
    let startX=f.start.x,startZ=f.start.z,from=f.startYaw
    let goalX=side*.108,goalZ=side*.064,aim=side*.073
    if(m.stopTurn&&f.settleAt>.1&&age<.318){
      const angle=wrap(m.stopHeading+m.stopTurn-m.yaw)
      goalX=side*(.108*Math.cos(angle)+.064*Math.sin(angle))
      goalZ=side*(.064*Math.cos(angle)-.108*Math.sin(angle))
      aim+=angle
    }
    if(m.stopTurn&&f.settleAt<.1&&age<.44){
      // For a larger corner, the free foot first lands across the
      // bisector. Only after the other foot supports can it step inward.
      const wide=smooth(clamp((Math.abs(m.stopTurn)-.38)/.47,0,1))
      const turn=wrap(m.stopHeading+(1-.55*wide)*m.stopTurn-m.yaw)
      const a=side*(.108+.035*wide),b=side*.064*(1-wide)
      const px=a*Math.cos(turn)+b*Math.sin(turn)
      const pz=b*Math.cos(turn)-a*Math.sin(turn)
      if(age<.318){goalX=px;goalZ=pz;aim+=turn}
      else if(wide>0){
        startX=px;startZ=pz;from=aim+turn
        gather=clamp((age-.318)/.122,0,1);k=smooth(gather)
      }
    }
    // A side impact must leave both shoes under their own hips as
    // the loaded foot comes down, before the other foot steps in.
    if(state.reacting&&side*startX<side*goalX)
      startX=mix(startX,goalX,smooth(clamp(age/stepTime,0,1)))
    x=mix(startX,goalX,k);z=mix(startZ,goalZ,k)
    // The rear foot lands first if a sprint stopped during flight.
    const settle=f.settleAt>.1?smooth(clamp(age/.045,0,1)):age>.318?1:k
    pitch=mix(f.startPitch,0,settle);heading=from+wrap(aim-from)*k
    const distance=Math.hypot(startX-goalX,startZ-goalZ,.16*wrap(aim-from))
    // A long recovery needs clearance earlier at toe-off and later at
    // heel strike, especially for a short runner with a wide last step.
    const reach=m.stopTurn?1:smooth(clamp((distance-.25)/.24,0,1))
    const rise=Math.sin(mix(k,gather,reach)*Math.PI)
    lift=Math.max(0,f.start.y*(1-settle))+Math.min(.056,distance*.33)*rise*(2-rise)
    f.planted=gather>=1 || (gather===0&&(wasDown||settle===1))
    const ticks=(m.time-m.staggerAt)*60+1e-6
    if(ticks<lastGather){
      // Catch a sharp recoil in four simulation ticks. Alternate support
      // at ticks 8 and 13, then gather each shoe into the resting stance.
      const lead=f.settleAt<=.1
      const land=lead?(ticks<8?4:ticks<18?13:lastGather):(ticks<13?8:18)
      const start=land===4?0:land===8?4:land-5
      const step=clamp((ticks-start)/(land-start),0,1)
      const last=clamp((ticks-60*m.elapsed-start)/(land-start),0,1)
      const planted=step<=.00001||last===1&&wasDown
      if(planted){
        // Previous is the same world tread in this tick's pelvis frame.
        x=f.previous.x;z=f.previous.z;heading=f.previousYaw
        pitch=lift=0
      }else{
        // Place the shoe for the middle of its load, ahead of the hips.
        // Preserve a short part of the original stride on first contact.
        const turn=land>=18?0:!start?Math.sign(m.turnRate)*.52:clamp(m.anticipate-m.yawOffset,-.42,.42)
        const reach=land===4?clamp(startZ,-.03,.03):0
        const tx=land>=18?goalX:side*.154*Math.cos(turn)+reach*Math.sin(turn)
        const tz=land>=18?goalZ:-side*.154*Math.sin(turn)+reach*Math.cos(turn)
        const n=smooth(step),prior=smooth(last)
        const part=!start?step:step===1?1:(n-prior)/Math.max(1e-8,1-prior)
        x=mix(start?f.previous.x:startX,tx,part)
        z=mix(start?f.previous.z:startZ,tz,part)
        // Limit the airborne shoe in world metres, as in a normal swing.
        const dx=x-f.previous.x,dz=z-f.previous.z
        const span=Math.hypot(dx*scale.x,dz*scale.z)
        const travel=6.8*Math.min(m.elapsed,ticks/60)
        if(span>travel&&travel>0){
          x=f.previous.x+dx*travel/span;z=f.previous.z+dz*travel/span
        }
        pitch=start?0:f.startPitch*(1-n)
        const direction=start?f.previousYaw:from
        heading=direction+wrap(aim+turn-direction)*part
        const edge=Math.sin(pitch)*treadEdge(pitch)
        lift=Math.max(start?0:f.start.y*(1-n),edge)+(start?.044:.053)*Math.sin(Math.PI*step)
      }
      f.planted=step===1||planted
    }else if(wasDown&&m.time===m.releasedAt){
      // The response can end one draw before the route starts moving.
      x=f.previous.x;z=f.previous.z;heading=f.previousYaw
      pitch=lift=0;f.planted=true
    }
    f.locked=f.planted
    f.anchor.set(m.root.x+v*x*scale.x+u*z*scale.z,m.root.y,m.root.z-u*x*scale.x+v*z*scale.z)
    f.anchorYaw=m.yaw+heading
    f.releaseX=f.releaseZ=f.releaseYaw=0
  }else if(f.planted) {
    if(!f.locked || !wasDown) {
      f.anchor.set(m.root.x+v*x*scale.x+u*z*scale.z,m.root.y,m.root.z-u*x*scale.x+v*z*scale.z)
      f.anchorYaw=m.yaw+heading
      f.locked=lock
    }else {
      const dx=f.anchor.x-m.root.x,dz=f.anchor.z-m.root.z
      x=(dx*v-dz*u)/scale.x
      z=(dx*u+dz*v)/scale.z
      heading=wrap(f.anchorYaw-m.yaw)
    }
    f.releaseX=x-lane;f.releaseZ=z-(half-stride*p);f.releaseYaw=heading-side*.064
  }else{
    f.locked=false
    if(pivot&&!replant){
      f.releaseX=f.previous.x-rawX;f.releaseZ=f.previous.z-rawZ
      f.releaseYaw=wrap(f.previousYaw-heading)
    }
    const fade=turning&&p<stance?0:1-smooth(clamp(t/.38,0,1))
    x+=f.releaseX*fade;z+=f.releaseZ*fade;heading+=f.releaseYaw*fade
  }
  if(!m.standing&&!f.locked&&departure<1){
    x=mix(f.start.x,x,departure);z=mix(f.start.z,z,departure)
    heading=mix(f.startYaw,heading,launching&&Math.abs(m.turnRate)>.6?smooth(Math.min(1,(m.time-m.startTime)/.086)):departure)
  }
  if(!m.standing&&!f.locked&&m.time-m.startTime<.20&&Math.abs(m.turnRate)>.6&&f.earlyRelease===1){
    const toe=Math.max(0,Math.sin(pitch)*treadEdge(pitch))
    lift=Math.max(lift,toe+Math.min(.033,(m.time-m.startTime)*1.28)*Math.sin(Math.PI*t))
  }
  // Speed changes can shorten the recovery window. Keep the shoe moving
  // continuously into the next plant, without declaring a lock before arrival.
  if(m.elapsed>0 && !m.standing && !(wasDown && f.locked && !pivot)){
    const dx=x-f.previous.x,dz=z-f.previous.z,distance=Math.hypot(dx,dz)
    // Match recovery speed to the remaining momentum through the final
    // braking ticks. A newly airborne shoe must not snap to a shortened step.
    const swingSpeed=6.8+.88*s
    const travel=(m.changing&&!turning?Math.min(swingSpeed,2.2+2*s):swingSpeed)*m.elapsed
    if(distance>travel){
      x=f.previous.x+dx*travel/distance;z=f.previous.z+dz*travel/distance
      f.locked=f.planted=false
      lift=Math.max(lift,Math.min(.044,(distance-travel)*.49))
    }
    pitch=approach(f.previousPitch,pitch,18*m.elapsed)
    const yawStep=(launching?21:14)*m.elapsed
    heading=f.previousYaw+clamp(wrap(heading-f.previousYaw),-yawStep,yawStep)
    if(Math.abs(pitch)>.0001)f.locked=f.planted=false
    if(f.locked)f.anchorYaw=m.yaw+heading
  }
  // At toe-off and heel-strike the supporting patch is on the edge of
  // the tread. A sudden change of stride must not move that patch to the
  // new gait's nominal location. Roll about it, then release as it lifts.
  const roll=firstStride?(f.earlyRelease<1||f.planted!==wasDown||t<.12&&Math.abs(f.previousYaw)>.18):
    f.planted&&!wasDown&&Math.abs(m.turnRate)>.6
  // A footprint placed across the direction of travel has a different
  // heel and toe tangent until the next undisturbed stride.
  const afterPivot=m.time-m.pivotUntil
  const pivotRoll=lock&&afterPivot>=0&&afterPivot<1.25/m.cadence&&(t<.18||t>.84)
  if(m.elapsed>0&&!m.standing&&!(wasDown&&f.locked)&&(m.changing||roll||pivotRoll)&&!turning){
    const height=Math.max(f.previousLift-Math.sin(f.previousPitch)*treadEdge(f.previousPitch),
      lift-Math.sin(pitch)*treadEdge(pitch))
    const release=smooth(clamp((height*scale.y-.014)/.013,0,1))
    if(release<1){
      const rate=mix(11.2,21,release)*m.elapsed
      if(firstStride&&f.planted)heading=f.previousYaw+clamp(wrap(heading-f.previousYaw),-rate,rate)
      if(f.locked)f.anchorYaw=m.yaw+heading
      const toe=Math.abs(pitch+f.previousPitch)<.003?0:treadEdge(pitch+f.previousPitch)
      const rx=toe*(Math.cos(f.previousPitch)*Math.sin(f.previousYaw)-Math.cos(pitch)*Math.sin(heading))
      const rz=toe*(Math.cos(f.previousPitch)*Math.cos(f.previousYaw)-Math.cos(pitch)*Math.cos(heading))
      const dx=x-f.previous.x-rx,dz=z-f.previous.z-rz
      const length=Math.hypot(dx*scale.x,dz*scale.z)
      const travel=mix(.19,6.8+.88*s,release)*m.elapsed
      if(length>Math.max(travel,pivotRoll?0:.011)){
        x=f.previous.x+rx+dx*travel/length
        z=f.previous.z+rz+dz*travel/length
      }
    }
  }
  // Release before the turn can drag a locked shoe across the other leg.
  if(!f.locked){
    const gathering=m.changing&&(Math.abs(m.turnRate)<.6||m.standing&&pivoting)&&side*f.previous.x>.026
    const guard=launching||gathering?.036:.05+.031*smooth(clamp((Math.abs(m.turnRate)-2.45)/1.2,0,1))
    const edge=m.elapsed>0&&side*f.previous.x<.081?Math.max(guard,side*f.previous.x+.21*m.elapsed):.081
    // Guard the ankle under the banked hip, accounting for the horizontal
    // offset of the ankle above a pitched, yawed shoe.
    const medial=turning?Math.max(0,side*(m.bank*.132-.092*Math.sin(heading)*Math.sin(pitch))):0
    const landing=side*(edge+medial+positivePart(side*x-edge-medial,.012))
    // Lift before moving the ankle out from under the planted hip.
    x=m.standing&&(m.stopTurn||f.settleAt>.1)?mix(x,landing,smooth(clamp(lift*scale.y/.038,0,1))):landing
  }
  // Release a loaded tread before sweeping it laterally, including
  // the single idle tick a braking Walker can report in mid-turn.
  if(pivoting&&(!f.locked||!wasDown||pivot)&&m.time-m.staggerAt>=lastGather/60){
    const distance=Math.hypot((x-f.previous.x)*scale.x,(z-f.previous.z)*scale.z)
    const low=f.previousLift-Math.sin(f.previousPitch)*treadEdge(f.previousPitch)
    const sweeping=distance>.53*m.elapsed||Math.abs(wrap(heading-f.previousYaw))>4*m.elapsed
    if((replant||sweeping)&&(!f.planted||low*scale.y<.016)){
      lift=Math.max(lift,Math.sin(pitch)*treadEdge(pitch)+.022/scale.y)
      f.planted=f.locked=false
    }
  }
  // A walk has no aerial phase. During a standing turn the leading foot
  // steps first. Keep the other world anchor until it accepts the load.
  const held=f.transferred&&p>.7&&p>=stance&&wasDown&&lock&&!m.standing&&run<.1&&
    side*f.previous.x>.069&&Math.abs(f.previousYaw)<1.18&&Math.abs(f.previous.z)<.38
  let transferLock=held
  f.transferred=held
  if(held){
    f.locked=f.planted=true
    x=f.previous.x;z=f.previous.z;heading=f.previousYaw
    f.anchorYaw=m.yaw+heading
    lift=pitch=0
  }
  if(land&&!f.planted){
    f.transferred=z>.08
    transferLock=true
    f.locked=f.planted=true
    x=side*Math.max(.117,side*x)
    z=clamp(z,-.28,.32)
    f.anchorYaw=m.yaw+heading
    f.earlyRelease=1;f.pivotAt=-Infinity
    lift=pitch=0
  }
  if(cover&&!cover.planted&&wasDown&&side*f.previous.x>.058&&Math.abs(f.previousYaw)<1.5&&Math.abs(f.previous.z)<.545){
    f.locked=f.planted=true
    x=f.previous.x;z=f.previous.z;heading=f.previousYaw
    transferLock=true
    f.anchorYaw=m.yaw+heading
    f.earlyRelease=1
    f.pivotAt=-Infinity
    lift=pitch=0
  }
  // Resolve the actual shoe target before querying the kerb or the slope.
  // A planted step must release from the corrected footprint as well.
  const trim=state.clearance?.clip(x,z,side,u,v,heading,scale.x,scale.z)
  if(trim){
    if(f.locked){f.releaseX+=trim.x-x;f.releaseZ+=trim.z-z}
    x=trim.x;z=trim.z
  }
  const wx=m.root.x+v*x*scale.x+u*z*scale.z,wz=m.root.z-u*x*scale.x+v*z*scale.z
  if(f.locked&&f.planted&&(!wasDown||trim))f.anchor.set(wx,m.root.y,wz)
  const lastStep=f.onStep
  f.onStep=false
  let h=0,slope=0,crossfall=0
  if(state.ground) {
    const ground=state.ground,centre=ground(wx,wz)
    if(centre!=null && Number.isFinite(centre)) {
      h=clamp((centre-m.root.y)/scale.y,-.275,.275)
      const a=ground(wx+u*.138,wz+v*.138),b=ground(wx-u*.092,wz-v*.092)
      const l=ground(wx+v*.072,wz-u*.072),r=ground(wx-v*.072,wz+u*.072)
      if(a!=null && b!=null && Number.isFinite(a-b))slope=clamp((a-b)/.23,-.47,.47)
      if(l!=null && r!=null && Number.isFinite(l-r))crossfall=clamp((l-r)/.144,-.47,.47)
      // A sole can straddle the raised edge. Bias the requested support
      // toward the upper level and damp the fictitious ramp across the lip.
      if(ground.step){
        const a1=ground(wx+u*.245*scale.z,wz+v*.245*scale.z)??centre
        const b1=ground(wx-u*.13*scale.z,wz-v*.13*scale.z)??centre
        const high=Math.max(a1,b1,l??centre,r??centre,centre)
        const low=Math.min(a1,b1,l??centre,r??centre,centre)
        // A steep continuous plane can span the same vertical distance as
        // a kerb. Check its departure from the measured local grade first.
        const lip=Math.max(Math.abs(a1-centre-slope*.245*scale.z),Math.abs(b1-centre+slope*.13*scale.z),
          Math.abs((l??centre)-centre-crossfall*.072),Math.abs((r??centre)-centre+crossfall*.072))
        if(high-low>.057&&lip>.006){
          h+=.73*(high-centre)/scale.y
          slope*=.60;crossfall*=.60
        }
        if(!f.planted&&m.elapsed>0){
          const last=f.previous.y-f.previousLift
          const limit=1.95*m.elapsed/scale.y
          h=clamp(h,last-limit,last+limit)
        }
      }
    }else if(centre==null&&ground.step&&Math.abs(m.root.y)<.001){
      h=ground.step(wx,wz,m.yaw+heading,scale.z,f.planted?side:0)/scale.y
      if(!f.planted&&m.elapsed>0&&h>0){
        // The heel may be just off the lip at toe-off. Ease into the
        // swing margin without ever relaxing actual tread contact.
        const rise=f.previous.y+2.7*m.elapsed/scale.y
        if(h>rise)h=Math.max(rise,ground.step(wx,wz,m.yaw+heading,scale.z,side)/scale.y)
      }
      // Only lift the portion of the swing which the lip would obstruct.
      lift=Math.max(0,lift-h)
      // A heel just beyond the far edge can be one whole kerb lower than
      // the preceding swing. Finish descending before declaring the plant.
      const falling=lastStep&&m.elapsed>0?f.previous.y-2.7*m.elapsed/scale.y:0
      f.onStep=h>0
      if(falling>lift+h){
        lift=falling-h
        f.planted=f.locked=false
        f.onStep=true
      }
    }
  }
  f.normal.set(-crossfall*scale.x,scale.y,-slope*scale.z).normalize()
  f.orientation.setFromUnitVectors(up,f.normal)
  f.orientation.multiply(local.setFromEuler(frame.set(pitch,heading,0,'YXZ')))
  f.toe=m.standing?0:-mix(.162,.275,run)*Math.sin(Math.PI*Math.min(1,t/.36))+
    gaitWeight*clamp(toeHeight-ankleHeight+.05,-.12,.07)
  // The reference is the centre of the sole. Keep the toe and heel clear in recovery.
  const clearance=Math.max(0,Math.sin(pitch)*mix(treadEdge(pitch),edgeHeight,rocker))
  if(transferLock)f.toe=0
  f.sole.set(x,h+Math.max(lift,transferLock?0:clearance+(m.standing?0:.001*Math.sin(t*Math.PI)+free*strength*mix(.053,.087,run)*(1-rocker))),z)
  f.ankle.set(0,.092,0).applyQuaternion(f.orientation).add(f.sole)
  if(f.planted)f.anchor.y=m.root.y+h*scale.y
  f.previousLift=f.sole.y-h
  f.previous.set(wx,m.root.y+f.sole.y*scale.y,wz)
  f.previousPitch=pitch;f.previousYaw=m.yaw+heading
  f.pitch=pitch;f.heading=heading
}


// Convert captured world directions to our rest-pose frames. The two arms
// have separate recordings. Retain the actor's arm length, not the FBX size.
const upArm=new Vector3(),fore=new Vector3(),torso=new Quaternion()
const armQ=new Quaternion(),elbowQ=new Quaternion(),twistQ=new Quaternion()
function playArms(rig:MotionRig,weight:number,bank:number){
  const {bones}=rig.motion.travel!
  const tilted=twistQ.setFromAxisAngle(axis.set(0,0,1),-bank)
  torso.copy(rig.pelvis.quaternion).multiply(rig.spine.quaternion).multiply(rig.chest.quaternion).invert()
  for(const arm of rig.limbs){
    const s=arm.s>0?'L':'R'
    armQ.copy(bones['upper'+s].quaternion).normalize()
    elbowQ.copy(armQ).invert().multiply(bones['lower'+s].quaternion).normalize()
    arm.shoulder.quaternion.slerp(armQ.premultiply(tilted).premultiply(torso),weight)
    arm.elbow.quaternion.slerp(elbowQ,weight)
    arm.hand.quaternion.slerp(local.copy(bones['palm'+s].quaternion).normalize(),weight)
  }
}
function retargetArms(rig:MotionRig,take:Float64Array,r:number,weight:number,bank:number){
  if(rig.motion.travel)return playArms(rig,weight,bank)
  torso.copy(rig.pelvis.quaternion).multiply(rig.spine.quaternion).multiply(rig.chest.quaternion).invert()
  const tilted=twistQ.setFromAxisAngle(axis.set(0,0,1),-bank)
  const brisk=(1-r)*smooth(clamp((rig.motion.speed-1.4)/.8,0,1))
  const drive=r*smooth(clamp((rig.motion.speed-3.1)/2.3,0,1))
  for(const arm of rig.limbs){
    const s=arm.s,k=s>0?10:26
    const raw=take[k]
    // Range correction for the controller's fast walk and the wider sprint.
    // Amplify the walk around each recorded midpoint without shifting contact.
    const swing=raw*mix(.997,1.04,r)+mix(.037+s*.059,-.021,r)
    const pitch=swing+(swing-.138)*brisk*(s>0?.34:.155)
    const back=smooth(clamp((pitch+.06)/.92,0,1))
    const spread=take[k+1]*.9+mix(.081,.038,r)+back*(.089*brisk+.22*drive)
    const open=clamp(spread,.085,.54)
    const hinged=(take[k+2]-mix(.285,1.72,r))*mix(.584,.976,r)+mix(.36,1.72,r)
      +.052*brisk+drive*(.12-.126*back)
    const flex=clamp(hinged,.16,2.04)
    const reach=clamp(take[k+3]*mix(.79,.91,r),-.585,.31)
    const sn=Math.sin(pitch),cs=Math.cos(pitch),sa=Math.sin(open),ca=Math.cos(open)
    const f=Math.cos(flex),g=Math.sin(flex)
    // Construct a second unit direction at the recorded flexion, resolving
    // its elbow plane with the measured inward movement of the wrist.
    const roll=clamp((Math.sin(reach)-sa*f)/(ca*g),-.84,.84)
    const plane=Math.asin(roll)
    const side=g*Math.sin(plane),front=g*Math.cos(plane)
    upArm.set(s*sa,-cs*ca,-sn*ca)
    fore.copy(upArm).multiplyScalar(f)
    fore.x+=s*side*ca
    fore.y+=cs*sa*side-sn*front
    fore.z+=sn*sa*side+cs*front
    upArm.applyQuaternion(tilted);fore.applyQuaternion(tilted)
    armQ.setFromUnitVectors(rest.copy(arm.elbow.position).normalize(),upArm)
    // Retain the shoulder girdle twist without changing the elbow target.
    armQ.premultiply(local.setFromAxisAngle(upArm,s*clamp(take[k+6]*.29,-.13,.18)))
    fore.applyQuaternion(local.copy(armQ).invert())
    elbowQ.setFromUnitVectors(rest.copy(arm.hand.position).normalize(),fore.normalize())
    arm.shoulder.quaternion.slerp(armQ.premultiply(torso),weight)
    arm.elbow.quaternion.slerp(elbowQ,weight)
    const wrist=clamp(take[k+4]*mix(.59,.247,r),.016,.137)
    local.setFromEuler(frame.set(-wrist,s*take[k+5]*.15,-s*wrist*.55,'YXZ'))
    arm.hand.quaternion.slerp(local,weight)
  }
}

export function stride(rig:MotionRig,state:MotionInput,action:'walk'|'run'|'idle',root:Object3D,bodyScale:Vector3=one) {
  const m=rig.motion,run=action==='run',standing=action==='idle'
  const speed=standing?0:Math.abs(state.speed)||(run?4.6:1.4)
  const elapsed=state.time-m.time
  root.updateWorldMatrix(true,false)
  // The source rig is in model metres. Its optional procedural body size and
  // the scene's live root scale are separate transforms, each applied once.
  const scale=m.scale.setFromMatrixScale(root.matrixWorld).multiply(bodyScale)
  if(!(Math.min(scale.x,scale.y,scale.z)>0) || !Number.isFinite(scale.lengthSq()))
    throw Error('Gait requires a finite, positive character scale')
  const e=root.matrixWorld.elements,frameYaw=Math.atan2(e[8],e[10]),ownerYaw=frameYaw+m.slide
  const moved=Math.hypot(e[12]-m.root.x,e[14]-m.root.z)
  const fixed=state.phase!==undefined && !state.lockFeet
  const continuous=!fixed && elapsed>=0 && elapsed<.3 && moved<Math.max(.87,elapsed*8.2)
    && (elapsed>0 || (speed===m.speed && standing===m.standing && run===m.running))
  if(!continuous)resetMotion(m)
  // During a sudden reversal, let the pelvis finish turning under the body.
  // This never writes to the physical root or alters the controller's heading.
  // Invert the Walker heading response for just the free foot. The
  // limit also applies to actors that supply a heading without a Walker.
  const aiming=continuous&&elapsed>0?wrap(ownerYaw-m.yaw+m.yawOffset)/Math.expm1(18*elapsed):0
  m.anticipate=clamp(aiming,-.95,.95)
  // The player controller has already rate-limited the turn. Keep its
  // visible root and stance in the same frame. Residents retain their
  // own slower facing because a crossing can change direction instantly.
  const launch=m.standing||state.time-m.startTime<.24
  const turn=wrap(ownerYaw-m.yaw)
  const facing=m.reach&&!launch&&!state.reacting&&!state.crossing&&Math.abs(m.yawOffset)<.001&&
    Math.abs(turn)<=16.3*elapsed+.00001
  const turnStep=10.2*elapsed
  let yaw=continuous?m.yaw+(facing?turn:clamp(turn,-turnStep,turnStep)):ownerYaw
  // When braking ends before the turn, keep the weight over the planted
  // foot until the opposite shoe lands. During an encounter the next
  // facing is still changing, so never latch an earlier braking angle.
  if(!standing||state.reacting||m.standing&&state.time-m.stopTime>=.44)m.stopTurn=0
  else if(continuous&&!m.standing&&!state.crossing&&m.time<m.pivotUntil){
    m.stopHeading=yaw
    const turn=wrap(ownerYaw-yaw)
    m.stopTurn=Math.abs(turn)<1e-6?0:turn
  }else if(m.stopTurn&&state.time-m.stopTime<.318){
    const progress=clamp((state.time-m.stopTime-.162)/.156,0,1)
    yaw=m.stopHeading+m.stopTurn*progress
  }
  const inferred=continuous && elapsed>.00001?wrap(yaw-m.yaw)/elapsed:0
  // A standing reverse launch can reach running speed while the hips
  // still face the opposite way. Transfer weight before the feet cross.
  const age=state.time-m.startTime
  const established=age>.15&&(Math.abs(m.turnRate)<2||m.time<m.pivotUntil||age>.62)
  // Ignore floating point noise at the 2.2 m/s walking limit.
  const reverseStart=age<.31&&(speed>2.2+1e-6||!!m.reach&&m.startTurn&&age>.047)
  if(Math.abs(inferred)>4.7&&m.moving&&(established||reverseStart)&&!state.crossing&&state.lockFeet!==false)
    m.pivotUntil=state.time+.135
  const requested=clamp(state.turnRate??inferred,-5.15,5.15)
  m.turnRate=continuous?mix(m.turnRate,requested,1-Math.exp(-15*elapsed)):requested
  m.yaw=yaw;m.yawOffset=wrap(yaw-frameYaw)
  // The controller snaps by one kerb. Keep the loaded hip in world
  // metres when the local reference plane moves under it.
  if(continuous&&state.ground?.step&&Math.abs(e[13]-m.root.y)<=.14)
    m.pelvisHeight+=(m.root.y-e[13])/scale.y
  // After a hit, a resident can resume the route while the body still
  // faces the aggressor. Look along the actual displacement on the first step.
  if(Number.isFinite(m.staggerAt)&&!state.reacting)m.releasedAt=state.time
  const routeYaw=action==='walk'&&!state.reacting&&!state.crossing&&moved>.00001&&
    state.time-m.releasedAt<.31?Math.atan2(e[12]-m.root.x,e[14]-m.root.z):NaN
  // A backwards guard step leaves both planted treads in front of the
  // retreating torso. Never pull the pelvis forwards to chase those anchors.
  if(continuous&&moved>.00001){
    const along=(e[12]-m.root.x)*Math.sin(yaw)+(e[14]-m.root.z)*Math.cos(yaw)
    m.forward=smooth(clamp(along/moved,0,1))
  }
  m.root.set(e[12],e[13],e[14])
  const startingStop=continuous && standing && !m.standing
  if(standing && !continuous)m.stopTime=state.time-1
  if(startingStop)m.stopTime=state.time-elapsed
  // A moving resident struck from the side turns faster than a normal
  // gather can follow. A distant rig's old sample is not part of this turn.
  if(!standing||!state.reacting)m.staggerAt=-Infinity
  else if(state.impact&&startingStop&&Math.abs(inferred)*elapsed>Math.min(1/60,elapsed))
    m.staggerAt=state.time-Math.min(1/60,elapsed)
  m.elapsed=continuous?elapsed:0
  if(continuous){
    previousFoot(m.L,m,scale,startingStop,state.reacting)
    previousFoot(m.R,m,scale,startingStop,state.reacting)
  }
  if(startingStop){
    // The lighter foot lands before the loaded one gathers into an idle
    // stance. In double support preserve both footprints on the first tick.
    const a=m.L,b=m.R
    const support=a.planted!==b.planted?(a.planted?a:b):a.previousLift<=b.previousLift?a:b
    support.settleAt=.162
    if(a.planted&&b.planted)(support===a?b:a).settleAt=.012
  }
  const restart=continuous && !standing && m.standing && m.activity<.04
  if(restart){
    m.startTime=state.time-elapsed
    m.startTurn=Math.abs(inferred)>3
    for(const f of [m.L,m.R]){f.start.copy(f.previous);f.startYaw=f.previousYaw}
  }
  const goal=run?1:0
  m.runMix=continuous?approach(m.runMix,goal,elapsed*6.85):goal
  const r=m.runMix
  const level=standing?0:clamp(speed/1.26,.05,1)
  m.activity=continuous?approach(m.activity,level,elapsed*8.15):level
  // Shorten a brisk walk around a corner. The outer shoe otherwise has
  // to stay on the pavement past the point where the body can pivot over it.
  const corner=.12*smooth(clamp((Math.abs(m.turnRate)-1.6)/2.1,0,1))*(1-r)
  // Keep the crossing stride length used by the authored pedestrian plans.
  // A changed free-walk clock would carry the swing foot over the far kerb.
  const walking=state.crossing?clamp(.591+.407*speed,.74,1.52):gaitCadence('walk',speed)
  const cadence=mix(walking,gaitCadence('run',speed),r)*(1+corner)/scale.z
  // The upper body can still be turning toward the impact. Pick the
  // swing leg from the route the feet actually need to follow.
  const routeTurn=restart&&Number.isFinite(routeYaw)?wrap(routeYaw-yaw):0
  const firstPhase=Math.abs(routeTurn)>1?(routeTurn>0?.87:.37):
    Math.abs(inferred)>3?(inferred>0?.87:.37):.227
  const clock=restart?firstPhase:continuous?m.phase+elapsed*(cadence+m.cadence)*.5:state.time*cadence
  m.phase=cycle(state.phase??(standing && !m.activity?.132:clock))
  m.changing=continuous&&Math.abs(m.speed-speed)>elapsed*3
  m.time=state.time;m.speed=speed;m.cadence=cadence;m.stepLength=speed/(2*cadence)
  m.moving=!standing;m.running=run;m.standing=standing
  const lock=!fixed && (state.lockFeet??(!continuous || moved>.00001 || elapsed<.00001))
  const take=readStride(m.phase,r,m.take)
  const motion=m.travel&&travelAt(m.travel,m.phase,speed,r)
  if(!standing&&!run&&lock&&m.reach&&m.startTurn&&m.time-m.startTime<.70){
    const left=m.L.planted&&(!m.R.planted||m.turnRate<0)
    const free=left?m.R:m.L,support=left?m.L:m.R
    const land=support.planted&&!free.planted&&(free.previousLift-Math.sin(free.previousPitch)*treadEdge(free.previousPitch))*scale.y>.013&&(
      (left?1:-1)*support.previous.x<=.07||Math.abs(support.previousYaw)>=1.4||Math.abs(support.previous.z)>.538&&free.previous.z>-.18)
    target(free,left?-1:1,m,state,scale,lock,routeYaw,undefined,land)
    target(support,left?1:-1,m,state,scale,lock,routeYaw,free)
  }else{
    target(m.L,1,m,state,scale,lock,routeYaw)
    target(m.R,-1,m,state,scale,lock,routeYaw)
  }
  const a=TAU*m.phase,intensity=m.activity,still=1-intensity
  const breath=Math.sin(state.time*1.67)*still,sway=Math.sin(state.time*.89)*still
  const thighDrive=take[23]-take[39]
  // Derive pelvis orientation and weight from the lead's motion tracks.
  // During a sharp change in direction the planted feet own that transfer.
  const transfer=1-smooth(clamp(Math.abs(m.turnRate)/2.15,0,1))
  const walk=motion?(1-r)*transfer:0
  const quick=smooth(clamp((speed-1.4)/.8,0,1))
  const oldYaw=(take[0]+mix(.12,.167,r))*.54+thighDrive*mix(.177,.23,r)
  // Hip lead is also visible in the captured separation of the two thighs.
  const strideYaw=motion?(motion[0]+.034-.01*quick)*.83+(motion[18]-motion[30])*(.20+.162*quick):oldYaw
  const hipYaw=mix(oldYaw,strideYaw,walk)*intensity
  const bankGoal=clamp(Math.atan(speed*m.turnRate/9.81)*.405,-.291,.291)
  const bank=m.bank=continuous?approach(m.bank,bankGoal,3.1*elapsed):bankGoal
  const hips=rig.pelvis
  const roll=mix((take[1]+mix(.009,.023,r))*.54,motion?motion[1]-.007*quick:0,walk)*intensity
  // Walking rises over the single supporting leg. Running compresses over
  // that leg and peaks in flight. Cross-fade their heights, not their phases.
  const load=(1+Math.cos(2*(a-.086)))*.5
  const compression=(1+Math.cos(2*(a-.92)))*.5
  const pelvicPitch=(.014+.022*r+.34*(take[9]+mix(.291,.336,r)))*intensity
  hips.rotation.set(pelvicPitch,hipYaw,roll,'YXZ')
  // In-place capture cancels global drift. Recover the weight shift of
  // the supporting leg from the two ankle offsets and pelvis excursion.
  const balance=(take[3]+.008)*.47+.118*(take[36]-take[20]-.031)
  // Weight stays over the inside shoe during a pivot. Limit the straight
  // clip's lateral motion by the bend already supplied by the controller.
  const travel=motion?motion[3]*mix(.379,.33,r)*transfer:0
  const sideLoad=motion?motion[3]*mix(.51,.78,quick):0
  hips.position.x=clamp(mix(balance+travel,sideLoad,walk),-.03,.03)*intensity+bank*.132+.005*sway
  if(m.time-m.staggerAt<.3){
    // Move the pelvis between the two supports before solving the knees.
    const left=m.L.ankle.x,right=m.R.ankle.x
    const centre=(left+right)*.5,gap=Math.max(0,(left-right)*.5-.1)
    hips.position.x=clamp(hips.position.x,centre-gap,centre+gap)
  }
  // The character's thigh sockets sit behind the pelvis origin. Centre
  // them over the support interval instead of crouching to reach the
  // forward tread. During a bank the controller owns the direction.
  const doubleSupport=load*load*load
  const behind=m.reach?-.5*(m.reach.L.offset.z+m.reach.R.offset.z):0
  hips.position.z=m.forward*walk*intensity*(behind+.38*doubleSupport*(m.L.ankle.z+m.R.ankle.z))
  const oldLevel=.903-mix(.044,.08,clamp((speed-1.1)/1.1,0,1))*load+(take[2]-.872)*.22
  // Remove the height of the source rigs, retaining the recorded rise
  // over support. The two reachable leg lengths below set the final limit.
  const extending=motion?smooth(clamp((.61-Math.min(motion[19],motion[31]))/.30,0,1)):0
  const carried=motion?.898+.011*quick+(.003+.006*quick)*extending+
    (motion[2]-(.923+.018*quick))*.82-(.014+.024*quick)*load:oldLevel
  const walkHeight=mix(oldLevel,carried,walk)
  const span=speed/(cadence*scale.z)*Math.min(m.L.stance,m.R.stance)
  // A treadmill does not carry the runner across a world-space support
  // patch. Centre compression on support and extension on flight. Use
  // the recorded pelvis signal for the unequal rise of the two steps.
  const flightWeight=.5-.5*Math.cos(2*(a-.76))
  const fallbackHeight=.848+smooth(clamp((flightWeight-.31)/.69,0,1))*.046+(take[2]-.867)*.25
  const clearance=Math.min(m.L.previousLift,m.R.previousLift)
  const captured=motion&&r?runningHips(motion,m.travel!.actions[3].getEffectiveWeight(),clearance):fallbackHeight
  const runHeight=mix(fallbackHeight,captured,transfer*r)-Math.max(0,span-.75)*.36
  let height=mix(.922,mix(walkHeight,runHeight,r),intensity)+.0017*breath
  // Lower the hips before the leading leg lands on the lower level.
  // Ignore ordinary grades and drops beyond a single walkable kerb.
  if(state.ground?.step&&!standing){
    const u=Math.sin(m.yaw)*scale.z,v=Math.cos(m.yaw)*scale.z
    let lower=0
    for(const d of [.33,.48,.64,.82]){
      const y=state.ground(m.root.x+u*d,m.root.z+v*d)
      if(y!=null&&m.root.y-y>.05&&m.root.y-y<.15)lower+=m.root.y-y
    }
    height-=lower*.224/scale.y
  }
  // A braking stride changes support duration faster than the runner
  // can lower the pelvis. Bound the requested compression first. Both
  // actual leg lengths and planted contacts still take priority below.
  if(m.elapsed>0&&(m.changing||state.ground?.step))height=Math.max(height,m.pelvisHeight-2.32*m.elapsed/scale.y)
  // Root height is constrained by both knees before either chain is solved.
  // A target rig with longer legs needs a smaller hip drop for the same
  // world-space step. The vertical rest offset is scaled at bind time.
  const legRatio=mix(1,m.travel?.legRatio??1,walk)
  // When both shoes are in flight, evaluate their reach against the same
  // requested pelvis. Applying one ankle first must not kick the other one.
  const freePair=motion&&run&&!m.L.planted&&!m.R.planted
  const requestedHeight=height
  for(const leg of rig.limbs) {
    const desired=freePair?requestedHeight:height
    const f=leg.s>0?m.L:m.R
    base.copy(leg.thigh.position).applyQuaternion(hips.quaternion)
    const sq=(f.ankle.x-base.x-hips.position.x)**2+(f.ankle.z-base.z-hips.position.z)**2
    const reach=leg.knee.position.length()+leg.foot.position.length()-.001
    let ceiling=f.ankle.y-base.y+Math.sqrt(Math.max(.001,reach*reach-sq/(legRatio*legRatio)))
    if(m.reach&&walk&&!standing){
      // The proxy has shorter legs and no fore/aft socket offset. Compute
      // the contact limit in the bound model, then map it back to the
      // motion rig. Otherwise double support pulls the hips down twice.
      const fit=leg.s>0?m.reach.L:m.reach.R
      base.copy(fit.offset).applyQuaternion(hips.quaternion).add(m.reach.origin)
      direction.set(0,fit.height,0).applyQuaternion(f.orientation).add(f.sole).sub(base)
      const ratio=m.travel!.legRatio
      const dx=direction.x-hips.position.x*ratio,dz=direction.z-hips.position.z*ratio
      const extent=fit.length-.001
      const cap=.93+(direction.y+Math.sqrt(Math.max(.001,extent*extent-dx*dx-dz*dz)))/ratio
      ceiling=mix(ceiling,cap,walk*intensity)
    }
    // A fully extended two-link leg has a singular derivative. Share the
    // extra reach progressively between loading the hip and picking up the
    // free foot. A locked shoe never leaves its ground anchor.
    const t=clamp((f.phase-f.stance)/(1-f.stance),0,1)
    const free=standing||f.planted?0:smooth(clamp(Math.min(t/(1+.78*walk*quick),(1-t)/(1+1.6*walk*quick))/mix(.09,.15,r),0,1))
    // The short pivot step carries weight under the hip. Ease back
    // the walking cushion around touchdown, retaining the hard reach.
    const cushion=.017+.004*walk*quick+.017*smooth(clamp(Math.abs((m.time-f.pivotAt)/.14-1),0,1))
    const extra=standing?Math.max(0,desired-ceiling):mix(Math.max(0,desired-ceiling),positivePart(desired-ceiling+mix(.001,.002,r),mix(cushion,.063,r)),intensity)
    const descent=m.elapsed>0?Math.max(0,desired-m.pelvisHeight+2.18*m.elapsed/scale.y):Infinity
    const rise=standing||f.planted?0:Math.max(extra*free,extra-descent)
    f.sole.y+=rise;f.ankle.y+=rise
    f.previous.y+=rise*scale.y;f.previousLift+=rise
    height=Math.min(height,desired-(extra-rise))
  }
  if(m.elapsed>0)height=Math.min(height,m.pelvisHeight+1.47*m.elapsed)
  hips.position.y=m.pelvisHeight=height
  for(const leg of rig.limbs)solveLeg(leg,hips,leg.s>0?m.L:m.R)
  gaitReference(m.phase,speed,r,gait)
  const tilt=take[4]+mix(.082,.101,r)
  // Reconstruct the line through hips, lower spine and neck in character
  // space. The courier stays upright enough to look down the road.
  const loadTilt=motion?.[4]??0,lowerTilt=motion?.[8]??0
  const forward=motion?mix(gait.spine.x+tilt*.58+.034*r,
    .43*loadTilt+.13*lowerTilt-.177*r,.8):gait.spine.x+tilt*.58+.034*r
  // Follow the load through the chest while keeping the gaze steadier.
  const carry=motion?(1-r)**3*quick*(loadTilt-.242):0
  const lean=mix(.024,forward+.6*carry,intensity)+.006*breath
  const upper=mix(-.027,motion?.25*(loadTilt-lowerTilt)+.04+.022*r:gait.chest.x+tilt*.34,intensity)-.014*breath
  const brisk=(1-r)*smooth(clamp((speed-1.4)/.8,0,1))
  const twist=(take[5]+mix(-.017,.019,r))*(mix(.92,.991,r)+.082*brisk)
  const poseRoll=(take[6]+.022)*.85
  const yawLine=(motion?mix(twist,(motion[5]+mix(.031,-.018,r))*mix(1.11+.04*brisk,.56+.35*smooth(clamp((speed-3.1)/2.3,0,1)),r),.5):twist)*intensity
  const shoulderRoll=(motion?mix(poseRoll,(motion[6]-mix(.007,.026,r))*mix(1.08,.53,r),mix(.26,.75,r)):poseRoll)*intensity
  rig.spine.rotation.set(lean,.46*(yawLine-hipYaw)+.026*still,
    .41*(shoulderRoll-roll)-.018*still-bank-.008*sway,'YXZ')
  rig.chest.rotation.set(upper,.54*(yawLine-hipYaw)-.038*still,
    .59*(shoulderRoll-roll)+.016*still-.24*bank,'YXZ')
  const sight=motion?.28*(motion[7]-loadTilt)+.032:.73*take[8]+.016+.011*compression*r
  const gaze=mix(.029,sight-.19*carry,intensity)+.008*breath
  rig.head.rotation.set(gaze-lean-upper-pelvicPitch,clamp(m.turnRate*.087,-.33,.33)-.84*yawLine+.071*sway,
    .68*bank-.63*shoulderRoll+.006*still+.66*intensity*(take[7]+.04),'YXZ')
  for(const arm of rig.limbs){
    const s=arm.s,{shoulder,elbow,hand,grip}=s>0?gait.L:gait.R
    arm.shoulder.rotation.set(mix(.086+.045*s,shoulder.x,intensity)+.012*breath*s,
      mix(-s*.042,shoulder.y,intensity),mix(s*.022,shoulder.z,intensity),'YXZ')
    arm.elbow.rotation.set(mix(-.207-.055*s,elbow.x,intensity)-.014*breath,
      elbow.y*intensity,elbow.z*intensity,'YXZ')
    arm.hand.rotation.set(mix(-.052,hand.x,intensity),mix(s*.054,hand.y,intensity),
      mix(-s*.055,hand.z,intensity),'YXZ')
    arm.grip.rotation.z=mix(-s*.31,grip,intensity)
  }
  if(intensity>0)retargetArms(rig,take,r,intensity,bank)
  if(Math.abs(m.yawOffset)>.00001){
    local.setFromAxisAngle(up,m.yawOffset)
    hips.position.applyQuaternion(local);hips.quaternion.premultiply(local)
    for(const f of [m.L,m.R]){
      f.sole.applyQuaternion(local);f.ankle.applyQuaternion(local)
      f.normal.applyQuaternion(local);f.orientation.premultiply(local)
    }
  }
}
