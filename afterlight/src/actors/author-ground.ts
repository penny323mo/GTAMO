import {Quaternion,Vector3,type Matrix4,type Object3D,type SkinnedMesh} from 'three'
import {briskWeight,motionLevel,motionStride,sprintSupport,type Gait} from './cmu-blend.ts'
import {measuredRoll,rollSole} from './sole-roll.ts'
import type {Motion} from './locomotion.ts'
import {figureSurface} from './figure-adapter.ts'
import type {PersonState} from './person.ts'
import type {Joint,Leg} from './humanoid.ts'
import type {PivotMotion} from './pivot-motion.ts'
import type {PlayerCapture} from './player-capture.ts'
import type {StrideStop} from '../sim/stride-stop.ts'

type Side='L'|'R'
type Put=(j:Joint,q:Quaternion)=>void
const up=new Vector3(0,1,0),acrossSole=new Vector3(1,0,0)
const poleStart=.010,poleRange=.044
const brakeGatherTime=.18
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))
const smooth=(v:number)=>{const t=clamp(v,0,1);return t*t*(3-2*t)}
const blend=(a:number,b:number,t:number)=>a+(b-a)*t
const cycle=(x:number)=>x-Math.floor(x)
const wrap=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))
const step=(a:number,b:number,t:number)=>a+clamp(b-a,-t,t)

// The in-place recordings traverse about 1.70 and 3.40 metres per cycle
// through the loaded shoe. Retarget in metres using the actual leg length.
export function authorStride(run:number,ratio:number){
  return blend(1.696,3.404,run)*ratio/1.04444456809
}

/** Time and actual displacement only. No procedural leg or travel layer. */
export function authorClock(m:Motion,state:PersonState,root:Object3D,ratio:number,paired=false,walking=false,racing:Gait=false,contactGraph=false,pivotSteps=false,pivot?:PivotMotion){
  root.updateWorldMatrix(true,false)
  const e=root.matrixWorld.elements,yaw=Math.atan2(e[8],e[10])
  const elapsed=state.time-m.time,seek=state.phase!==undefined&&!state.lockFeet
  const previous=Math.hypot(e[12]-m.root.x,e[14]-m.root.z)
  const dt=!seek&&elapsed>0&&elapsed<.22&&previous<=elapsed*10+.12?elapsed:0
  const speed=Math.abs(state.speed),run=state.action==='run'||!state.action&&speed>2.6
  const moving=state.action?state.action==='walk'||run:speed>.08
  const start=moving&&!m.moving,stop=!moving&&!m.standing
  m.scale.setFromMatrixScale(root.matrixWorld)
  const dx=e[12]-m.root.x,dz=e[14]-m.root.z
  m.root.set(e[12],e[13],e[14])
  // Input can rotate the root 47 degrees in the first frame. Retain one
  // physical stance through a standing pivot. Combat owns its own facing.
  const cue=state.groundTravel?.clip
  const curve=contactGraph&&(cue==='B9'||cue==='B12')
  const tangent=curve&&dt>0&&moving&&previous>.00001?Math.atan2(dx,dz):yaw
  const before=m.yaw,turn=wrap(tangent+m.slide-before)
  const limited=dt&&(moving||m.activity>0)&&!state.reacting&&!state.ready
  const clip=state.groundTravel?.clip
  if(!dt||!moving||clip&&clip!=='B15'||state.ready||state.reacting)m.walkPivotUntil=-Infinity
  // A new reversal can meet both soles on the ground. Give the trailing
  // toe this first tick to peel off before crossing the centre line.
  const about=walking&&limited&&clip==='B15'
  const enter=about&&state.time>=m.walkPivotUntil
  // A reversed launch covers its first step before a normal walking
  // turn has finished. Use the first swept movement for classification,
  // and follow the bounded heading from Walker until the new heel lands.
  // B2 can interrupt the launch before Walker reaches idle. Its next
  // straight B1 must not inherit the previous swivel and unlock a sole.
  if(pivotSteps&&(!dt||start||!moving||state.ready||state.reacting||clip&&clip!=='B1'))
    m.startTurn=!!(start&&limited&&clip==='B1'&&previous>.00001&&
      Math.cos(Math.atan2(dx,dz)-before)<-.68)
  const launch=pivotSteps&&m.startTurn&&clip==='B1'
  const angle=enter&&m.phase%.5<.025?Math.min(.078,10.2*dt):(launch?16.3:10.2)*dt
  const recorded=pivot?.advance(m,state,dt,dx,dz,turn)??
    (state.groundTravel?.anchor?.event?.kind==='reverse'?turn:undefined)
  const rotation=recorded??(limited?clamp(turn,-angle,angle):turn)
  m.turnRate=dt?rotation/dt:0
  m.yawOffset=wrap(tangent-yaw+m.slide+rotation-turn);m.yaw=yaw+m.yawOffset
  const projection=dx*Math.sin(yaw)+dz*Math.cos(yaw)
  if(!dt||start)m.forward=1
  if(pivot?.active)m.forward=1
  else if(dt&&moving&&previous>.00001&&Math.abs(m.turnRate)<2)
    m.forward=step(m.forward,projection<-.7*previous?-1:1,dt*12)
  m.time=state.time;m.elapsed=dt
  if(start||!dt)m.startTime=state.time
  if(stop||!dt)m.stopTime=state.time-(dt?0:1)
  const size=m.scale.z*ratio
  // Shorten the visible step while the feet face across the actual
  // translation. Travel speed and root position still belong to Walker.
  if(dt&&Math.abs(m.turnRate)>3.5)m.pivotUntil=m.time+.33
  else if(!dt)m.pivotUntil=-Infinity
  // A sprint needs the turn clock only for this sample. Carrying the
  // walking recovery across toe-off would cap the next swing at 6.4 m/s.
  if(about||pivot?.active)m.walkPivotUntil=m.time+(state.groundTravel?.anchor?.event?.pivotSprint?dt*.5:.5)
  if(curve)m.walkPivotUntil=m.time+.5
  const straight=walking&&(m.time>=m.pivotUntil||m.time<m.walkPivotUntil)
  const switchRun=moving?(paired?motionLevel(speed,straight):smooth((speed-2.23)/2.74)):m.runMix
  const parallel=dx*Math.sin(before+rotation)+dz*Math.cos(before+rotation)
  const lateral=!curve&&previous>.00001&&m.time<m.pivotUntil?Math.min(clamp(parallel/previous,.43,1),1-.48*smooth(Math.abs(m.turnRate)/10.2)):1
  const amount=moving?clamp(speed/1.16,.32,1):0
  m.runMix=dt?step(m.runMix,switchRun,dt*6):switchRun
  m.activity=dt?step(m.activity,amount*lateral,dt*(moving?7.4:5.6)):amount
  if(pivot?.settling)m.activity=0
  if(paired&&(!dt||start))m.secondStep=false
  const length=paired?motionStride(m.secondStep,m.runMix,size,straight?speed:undefined,racing):authorStride(m.runMix,size)
  const stride=length*Math.max(.41,amount)
  const distance=previous>.000001?previous:speed*dt
  const arc=dt&&limited&&!curve?Math.abs(rotation)*blend(1/Math.PI,.10,m.runMix):0
  const advance=(moving?Math.hypot(distance/stride,arc):dt*.62*m.activity)*m.forward
  // Begin inside the loaded half of the stride, retaining its early
  // or late support. The controller still owns all translation and yaw.
  const half=m.L.planted!==m.R.planted?(m.L.planted?0:.5):m.phase>=.5?.5:0
  const sync=enter?half+.095+.30*(m.phase%.5):m.phase
  const at=state.phase??(pivot?.active?pivot.phase:!dt?state.time*speed/stride:start?(launch&&m.turnRate<0?.755:.255):sync+advance)
  if(paired&&dt&&!start&&!pivot?.active&&state.phase===undefined&&Math.abs(Math.floor(at))%2===1)m.secondStep=!m.secondStep
  const event=state.groundTravel?.anchor?.event
  if(event?.exit){
    const released=event.exit
    m.phase=cycle((released.side==='L'?0:.5)+.145+(event.distance-released.distance)/length)
  }else m.phase=cycle(at)
  m.cadence=moving?speed/stride:0
  m.stepLength=stride/2
  m.standing=!moving;m.moving=moving;m.running=run;m.speed=speed
  m.changing=!!dt&&(start||stop||Math.abs(m.turnRate)>3)
}

type Marker={p:Vector3;w:number}
// Keep an envelope of the real heel, ball and toe vertices. Each candidate
// retains its toe skin weight so that the sole can roll over the toe joint.
function outsole(mesh:SkinnedMesh|undefined,leg:Leg){
  const points:Marker[]=[]
  if(!mesh?.isSkinnedMesh){
    for(const z of [-leg.patch.heel,0,leg.patch.toe])
      for(const x of [-leg.patch.width,leg.patch.width])points.push({p:new Vector3(x,-leg.height,z),w:0})
    return points
  }
  const {position,skinWeight,skinIndex}=mesh.geometry.attributes
  const toe=mesh.skeleton.bones.findIndex(b=>b===leg.toes?.bone)
  const raw:Marker[]=[]
  for(let i=0;i<position.count;i++){
    if(position.getY(i)>.065||position.getX(i)*leg.s<=0)continue
    let w=0
    for(let k=0;k<4;k++)if(skinIndex.getComponent(i,k)===toe)w+=skinWeight.getComponent(i,k)
    raw.push({p:new Vector3().fromBufferAttribute(position,i).sub(leg.foot.origin),w})
  }
  const hull=new Set<Marker>()
  for(const start of [-1,.04,.14]){
    const band=raw.filter(v=>v.p.z>=start&&v.p.z<(start<0?.04:start<.14?.14:1))
    if(!band.length)continue
    for(const tilt of [0,.12,.5,1.4,8])for(let j=0;j<12;j++){
      const x=tilt*Math.sin(j*Math.PI/6),z=tilt*Math.cos(j*Math.PI/6)
      let low=Infinity,best=band[0]
      for(const m of band){
        const d=m.p.y+x*m.p.x+z*m.p.z
        if(d<low){low=d;best=m}
      }
      hull.add(best)
    }
  }
  // When the front bends independently a rigid toe vertex can become
  // the support even though an adjacent blended vertex obscures it in
  // bind pose. Sample each rigid end through heel-to-toe pitch separately.
  for(const weight of [0,1]){
    const part=raw.filter(v=>v.w===weight).sort((a,b)=>a.p.z-b.p.z)
    for(const side of [-.15,-.06,-.025,0,.025,.06,.15]){
      const lower:Marker[]=[]
      const height=(p:Vector3)=>p.y+side*p.x
      for(const candidate of part){
        const c=candidate.p
        while(lower.length>1){
          const a=lower[lower.length-2].p,b=lower[lower.length-1].p
          if((b.z-a.z)*(height(c)-height(a))>(c.z-a.z)*(height(b)-height(a)))break
          lower.pop()
        }
        lower.push(candidate)
      }
      for(const point of lower)hull.add(point)
    }
  }
  // A flexing outsole can put a weighted interior vertex below the
  // rigid convex hull. Keep the lowest point of each forefoot weight.
  const strips=new Map<number,Marker>()
  for(const m of raw)if(m.w>0&&m.w<1){
    const i=Math.round(m.w*20)*100+Math.round(m.p.x*150)
    if(!strips.has(i)||strips.get(i)!.p.y>m.p.y)strips.set(i,m)
  }
  for(const m of strips.values())hull.add(m)
  return [...hull]
}

const temp=new Vector3(),axis=new Vector3(),turn=new Quaternion()
// Motion.yaw is the facing of the visible body. The unmodified control
// root may already be further through the turn.
const frameYaw=(m:Motion)=>m.yaw-m.yawOffset
function world(target:Vector3,p:Vector3,m:Motion){
  return target.copy(p).multiply(m.scale).applyAxisAngle(up,frameYaw(m)).add(m.root)
}
function local(target:Vector3,p:Vector3,m:Motion){
  return target.copy(p).sub(m.root).applyAxisAngle(up,-frameYaw(m)).divide(m.scale)
}

/** A point on one shoe, never the centre of the procedural tread. */
class Contact {
  readonly knee=new Vector3()
  readonly base=new Vector3()
  readonly ankle=new Vector3()
  readonly raw=new Vector3()
  readonly foot=new Quaternion()
  readonly toes=new Quaternion()
  readonly normal=new Vector3(0,1,0)
  readonly previous=new Vector3()
  readonly launchOffset=new Vector3()
  readonly priorFoot=new Quaternion()
  readonly priorToe=new Quaternion()
  readonly residual=new Vector3()
  released=-Infinity
  duration=0
  readonly toeSpan=new Vector3()
  readonly anchors:Marker[]
  readonly flat=new Quaternion()
  readonly contactPoint=new Vector3()
  readonly projected=new Vector3()
  readonly marker=new Vector3()
  readonly second=new Vector3()
  readonly worldPoint=new Vector3()
  readonly leg:Leg
  gap=0
  floor=0
  phase=0
  load=false
  locked=false
  held=false
  blocked=false
  lastPhase=0
  startYaw=0
  entry=0
  reason='free'
  constructor(leg:Leg,mesh:SkinnedMesh|undefined){
    this.leg=leg
    this.anchors=outsole(mesh,leg)
    if(leg.toes)this.toeSpan.subVectors(leg.toes.origin,leg.foot.origin)
  }
  offset(target:Vector3,v:Marker,foot:Quaternion,toe:Quaternion){
    target.copy(v.p).applyQuaternion(foot)
    if(v.w){
      this.second.subVectors(v.p,this.toeSpan).applyQuaternion(toe)
      this.second.add(temp.copy(this.toeSpan).applyQuaternion(foot))
      target.lerp(this.second,v.w)
    }
    return target
  }
  // Follow the true surface under the transformed shoe, including step
  // discontinuities. A planar patch needs just four terrain samples.
  support(m:Motion,state:PersonState){
    const {x,y,z}=world(this.worldPoint,this.ankle,m),ground=state.ground
    const h=ground?.(x,z)??m.root.y
    const r=.14*m.scale.z
    const a=ground?.(x+r,z)??h,b=ground?.(x-r,z)??h
    const c=ground?.(x,z+r)??h,d=ground?.(x,z-r)??h
    const vertical=Math.abs(a+b-2*h)>.004||Math.abs(c+d-2*h)>.004
    this.normal.set((b-a)/(2*r),1,(d-c)/(2*r)).normalize()
    if(vertical)this.normal.copy(up)
    this.normal.applyAxisAngle(up,-frameYaw(m)).multiply(m.scale).normalize()
    let low=Infinity,best=this.anchors[0]
    for(const v of this.anchors){
      const p=this.offset(this.marker,v,this.foot,this.toes)
      let dy=p.dot(this.normal)/this.normal.y+(y-h)/m.scale.y
      if(vertical&&ground){
        const q=world(this.projected,p.add(this.ankle),m)
        dy=(q.y-(ground(q.x,q.z)??h))/m.scale.y
      }
      if(dy<low){low=dy;best=v}
    }
    this.gap=low
    this.floor=this.ankle.y-low
    return best
  }
  source(hip:Vector3,pelvis:Quaternion){
    const a=this.leg
    this.hip.copy(hip)
    this.base.copy(a.offset).applyQuaternion(pelvis).add(hip)
    this.knee.copy(this.base).addScaledVector(temp.copy(a.femur).applyQuaternion(a.thigh.delta),a.thighLength)
    this.raw.copy(this.knee).addScaledVector(temp.copy(a.tibia).applyQuaternion(a.knee.delta),a.shinLength)
    this.ankle.copy(this.raw)
    this.foot.copy(a.foot.delta)
    this.toes.copy(a.toes?.delta??a.foot.delta)
  }
  wasLoaded=false
  wasLocked=false
  readonly transverse=new Vector3()
  readonly hip=new Vector3()
  catchStep=false
  settle=0
  releasedAcross=false
  acquired=-Infinity
  lastBreak=-Infinity
  gatherUntil=-Infinity
  gatherError=0
  brakeGather=false
  private loweringBrake=false
  private catchOrigin=new Vector3()
  private catchEvent?:StrideStop
  private departed=0
  private toeOff=false
  private catching=false
  private get guided(){return this.brakeGather||this.loweringBrake||this.catching}
  resetGather(){
    this.gatherUntil=-Infinity
    this.loweringBrake=this.brakeGather=false
  }
  lastPatch?:Marker
  touch=0
  leave=0
  plan(m:Motion,recorded:boolean,walking:boolean,racing:Gait,rolling:boolean,bracing:boolean){
    const a=this.leg,s=a.side,body=m.yaw
    this.transverse.set(a.s*Math.cos(m.yawOffset),0,-a.s*Math.sin(m.yawOffset))
    this.releasedAcross=false;this.settle=0
    // A restart during the low part of the gather can ask for this shoe
    // again. Keep its last patch available to the new stance.
    const finishing=this.guided&&m.moving&&m[s].previousLift*m.scale.y<.012
    const wasLoaded=this.wasLoaded=(this.load||finishing)&&m.elapsed>0
    this.wasLocked=this.locked&&wasLoaded
    const run=m.runMix,phase=cycle(m.phase+(s==='R'?.5:0))
    // CMU phase zero is the measured first low-speed contact. A second
    // delayed strike here would place the heel behind its support patch.
    // The brisk walk carries the trailing toe for two to three additional
    // source samples after heel strike. Never extend the sprint stance.
    const overlap=walking&&(m.time>=m.pivotUntil||m.time<m.walkPivotUntil)?.013*briskWeight(m.speed):0
    const touch=this.touch=recorded?0:blend(-.008,.026,run),leave=this.leave=blend(.512+overlap,racing?sprintSupport(m.secondStep,s==='L',run):.247,run)
    const localPhase=cycle(phase-touch)+touch
    this.lastPhase=this.phase;this.phase=localPhase
    if(!m.elapsed||localPhase<this.lastPhase||localPhase>=leave||m.time>=m.pivotUntil||m.time-this.lastBreak>.042)this.blocked=false
    if(!m.elapsed)this.released=-Infinity
    const stopping=m.time-m.stopTime
    const idle=m.standing&&m.activity<.001
    const launch=m.time-m.startTime
    const initial=m.elapsed>0&&launch<.12&&m.activity<1
    const loading=localPhase<leave&&localPhase>=touch
    this.load=m.standing?(idle||wasLoaded&&stopping<.137):loading
    if(initial&&s==='R'&&phase>.5)this.load=false
    this.catchStep=this.catchStep&&wasLoaded&&m.time-this.acquired<.113&&(!m.standing||!idle)
    if(this.catchStep)this.load=true
    else if(this.blocked&&!idle)this.load=false
    if(!idle||!m.elapsed)this.gatherUntil=-Infinity
    if(m.time>=this.gatherUntil)this.brakeGather=false
    this.gatherError=0
    if(m.time<this.gatherUntil)this.load=false
    if(this.load&&wasLoaded){
      const p=local(this.projected,this.previous,m)
      const error=Math.hypot(p.x-this.raw.x,p.z-this.raw.z)
      if(idle&&stopping<.4)this.gatherError=this.wasLocked?error:1+error
      const lateral=temp.subVectors(p,this.hip).dot(this.transverse)
      let span=Math.hypot(p.x-this.base.x,p.z-this.base.z)
      // A trailing ankle advances around the forefoot. At low refresh
      // rates its old position can be out of reach even though the next
      // captured pose still fits over the same material point.
      if(rolling&&span>.52&&this.lastPatch&&localPhase>leave-.12){
        const prior=this.offset(this.contactPoint,this.lastPatch,this.priorFoot,this.priorToe)
        const now=this.offset(this.marker,this.lastPatch,this.foot,this.toes)
        prior.applyAxisAngle(up,-frameYaw(m)).sub(now)
        span=Math.hypot(p.x+prior.x-this.base.x,p.z+prior.z-this.base.z)
      }
      // At the end of a hard stop the knee flexes enough to carry
      // a trailing shoe beyond the ordinary running stride. Release it
      // only when the actual chain can no longer reach its tread.
      const planted=bracing&&span>.52&&p.distanceTo(this.base)<a.thighLength+a.shinLength-.00025
      this.releasedAcross=lateral<.021/m.scale.x||span>.52&&!planted
      if(this.releasedAcross||!m.standing&&m.runMix>.10&&m.time-this.acquired>.10&&(error>.30||Math.abs(wrap(body-this.startYaw))>1.12)){
        this.load=this.catchStep=false;this.blocked=!idle;this.lastBreak=m.time
      }
    }
  }
  // The recording carries the swing heel well past the in-game stop.
  // Preserve the take's bend plane and sole rotation. Only redirect the
  // unloaded shoe, from its last world position to the new support patch.
  private swingToCatch(m:Motion,state:PersonState,event:StrideStop){
    if(this.catchEvent!==event){
      this.catchEvent=event
      this.catchOrigin.copy(this.previous)
      this.departed=Math.max(0,event.age-m.elapsed)
      // A planted toe leaves from rest. Only carry the approach velocity
      // of a foot that was already swinging at the instant of release.
      this.toeOff=m[this.leg.side].previousLift*m.scale.y<.008
    }
    const from=local(this.projected,this.catchOrigin,m)
    const t=event.approach(this.departed), weight=smooth(t)+(this.toeOff?0:.75)*t*(1-t)**2
    const ahead=temp.set(Math.sin(m.yawOffset),0,Math.cos(m.yawOffset))
    const goal=this.hip.dot(ahead)+(.115+Math.min(.35,m.speed*m.speed/60))/m.scale.z
    const forward=blend(from.dot(ahead),goal,weight)
    this.ankle.addScaledVector(ahead,forward-this.ankle.dot(ahead))
    const y=from.y
    const patch=this.support(m,state)
    this.ankle.y=blend(Math.max(y,this.floor),this.floor,smooth(t))+.034*Math.sin(Math.PI*t)**2/m.scale.y
    this.catching=true
    return patch
  }
  brakeLanding(m:Motion){
    if(this.held&&this.wasLoaded)return
    // The take travels farther than Walker after its front foot lands.
    // Project the heel into the stopping frame before fixing it to the road.
    const ahead=temp.set(Math.sin(m.yawOffset),0,Math.cos(m.yawOffset))
    const offset=this.ankle.dot(ahead)-this.hip.dot(ahead)
    const room=(.115+Math.min(.13,m.speed*m.speed/(2*30)))/m.scale.z
    this.ankle.addScaledVector(ahead,clamp(offset,-room,room)-offset)
  }
  private rocker=0
  private cutUntil=-Infinity
  private stepReach(m:Motion,state:PersonState,patch:Marker,startingTurn:boolean,roll=false){
    const x=this.ankle.x-this.base.x,z=this.ankle.z-this.base.z
    const r=this.leg.thighLength+this.leg.shinLength-.00025
    const forward=x*Math.sin(m.yawOffset)+z*Math.cos(m.yawOffset)
    const planar=Math.hypot(x,z)
    const vertical=this.base.y-this.floor
    // A foot that has not landed yet is free to take a shorter stride.
    // Keep the load-bearing ankle on the reach sphere, never pull the
    // already planted shoe back towards the pelvis.
    if(!this.held){
      this.rocker=0
      // The slope is sampled under the proposed strike, not the hip.
      // Bound one adjustment by the measured shoe radius so a downhill
      // plant cannot jump from an unreachable slope to the body centre.
      const reach=Math.max(planar-this.leg.height,Math.sqrt(Math.max(0,r*r-(vertical-.046)**2)))
      if(planar>reach){
        this.ankle.x=this.base.x+x*reach/planar
        this.ankle.z=this.base.z+z*reach/planar
        patch=this.support(m,state)
      }
      return patch
    }
    if(forward>-.10)return patch
    // During the trailing part of stance the ball of the actual shoe is
    // the pivot. Let the heel rise instead of translating the whole person
    // down by the distance that the straightened leg can no longer reach.
    const deficit=vertical-Math.sqrt(Math.max(.0001,r*r-planar*planar))
    // A shoe can stay flat until the reach deficit consumes most of
    // the measured ankle-to-sole distance. Then the metatarsals pivot.
    const pivot=m.time<m.pivotUntil&&m.runMix<.05&&!this.catchStep
    const release=m.time<this.cutUntil
    if(!release&&this.locked&&!this.rocker&&deficit<this.leg.height*(pivot?1:.75))return patch
    const about=this.projected.set(0,0,1).applyQuaternion(this.foot)
    const prior=-Math.asin(clamp(about.y,-1,1))
    const pitch=clamp(prior+(deficit-(release?.016:.034))/.18,0,.90)
    this.rocker=Math.max(this.rocker,pitch)
    if(!this.rocker||prior>=this.rocker)return patch
    // A turning launch may have only partly reached its intended yaw.
    // Continue the roll about its current shoe frame.
    const angle=startingTurn?this.rocker-prior:this.rocker
    if(!startingTurn){this.foot.copy(this.flat);this.toes.copy(this.flat)}
    this.foot.multiply(turn.setFromAxisAngle(acrossSole,angle))
    this.toes.multiply(turn.setFromAxisAngle(acrossSole,.45*angle))
    // Transferring from the recorded heel rise to the stopping step
    // can exhaust reach in a single tick. Spend the remaining roll over
    // time, and let the pelvis solve the shortfall on the same tread.
    if(roll&&m.elapsed){
      const heel=turn.setFromAxisAngle(up,-frameYaw(m)).multiply(this.priorFoot)
      this.foot.copy(heel.rotateTowards(this.foot,18*m.elapsed))
      const front=turn.setFromAxisAngle(up,-frameYaw(m)).multiply(this.priorToe)
      this.toes.copy(front.rotateTowards(this.toes,18*m.elapsed))
    }
    const toe=this.support(m,state)
    const old=this.offset(this.contactPoint,toe,this.priorFoot,this.priorToe)
    old.multiply(m.scale).add(this.previous)
    const now=this.offset(this.marker,toe,this.foot,this.toes)
    const target=local(this.projected,old,m).sub(now)
    this.ankle.x=target.x;this.ankle.z=target.z
    this.locked=false;this.reason='roll'
    return this.support(m,state)
  }
  // A barefoot centre-line landing can put the medial edge of a fitted
  // trainer through the opposite foot. Widen the incoming patch, never
  // an existing anchor. Give the shoe its own half-width before loading.
  fitLanding(m:Motion,rolling:boolean){
    if(!m.moving||this.wasLoaded||this.catchStep)return
    const phase=cycle(this.phase-this.touch)
    const w=this.load?1:smooth((phase-.86)/.14)
    if(!w)return
    let inside=0
    for(const v of this.anchors)inside=Math.max(inside,-this.leg.s*v.p.x)
    const width=temp.subVectors(this.ankle,this.hip).dot(this.transverse)
    if(width<inside)this.ankle.addScaledVector(this.transverse,w*(inside-width))
    if(rolling)return
    // Plan a landing that can survive the entire remaining stance. A
    // discrete controller can travel 18 cm between two sprint samples.
    // Reserve the ankle radius for heel roll and the moving hip socket.
    const ahead=temp.set(Math.sin(m.yawOffset),0,Math.cos(m.yawOffset))
    const remaining=this.leave-(this.load?this.phase:this.touch)
    const rear=Math.min(.52,this.leg.thighLength+this.leg.shinLength)-this.leg.height
    const required=2*m.stepLength*remaining/m.scale.z-rear
    const forward=this.ankle.dot(ahead)-this.base.dot(ahead)
    if(forward<required)this.ankle.addScaledVector(ahead,w*Math.min(this.leg.height,required-forward))
  }
  // The last step of the take still points into the performer's old
  // path. Walker instead accelerates away from it. Place the incoming
  // heel ahead of that sweep before contact, then let the same tread
  // carry the visible pelvis until normal gait owns the opposite foot.
  pivotLanding(m:Motion,pivot:PivotMotion){
    if(this.wasLoaded)return
    const f=pivot.frame,left=(this.leg.side==='L')!==pivot.mirror
    const exit=left&&f>424
    const at=exit?(f-424)/28:left?(f-362)/18:(f-384)/30
    if(at<=0||!left&&f>424)return
    const w=smooth(at)
    const side=temp.subVectors(this.ankle,this.hip).dot(this.transverse)
    this.ankle.addScaledVector(this.transverse,w*Math.max(0,Math.abs(this.leg.foot.origin.x)*.9-side))
    if(exit){
      const ahead=temp.set(Math.sin(m.yawOffset),0,Math.cos(m.yawOffset))
      const forward=this.ankle.dot(ahead)-this.hip.dot(ahead)
      this.ankle.addScaledVector(ahead,w*(.19-forward))
    }
  }
  private returning=false
  private recoveryUntil=-Infinity
  private footSpeed=0
  private redirect(m:Motion,player:PlayerCapture){
    // Each recording is authored in a different stride space. If its
    // next swing or touch would skip a portion of the arc, transport that
    // error across the remaining swing rather than snapping on one tick.
    if(!m.elapsed||!player.loadedSteps){this.recoveryUntil=-Infinity;this.returning=false;return false}
    const clip=player.rollingBrake?'CMUStopWalk':player.clip
    if(player.anchor?.kind==='reverse'||m.time-player.anchorRelease<.14){
      this.recoveryUntil=m.time+.1
      this.footSpeed=11.8
    }
    if(player.pivot?.settling){this.recoveryUntil=m.time+m.elapsed*2;this.footSpeed=4.6}
    if(clip==='CMUStartRun'||clip==='CMUStopRun'||clip==='CMUStartWalk'||clip==='CMUStopWalk'||clip==='CMUPivot'){
      this.recoveryUntil=m.time+.1
      this.footSpeed=clip==='CMUStartRun'||clip==='CMUStopRun'?12:clip==='CMUPivot'?4.6:6.3
    }
    if(player.brakeCarry||m.standing&&player.brakeRecovery){
      // A take change can put the free ankle several shoe lengths away.
      // Recover the arc before allowing a normal sprint swing.
      this.recoveryUntil=m.time+.05
      this.footSpeed=m.moving?blend(3,12,1-player.brakeCarry):3
    }
    if(player.anchor?.pivotSprint){
      // The inside foot must reach the running heel strike before the
      // centre passes it. A walking recovery cap is slower than this swing.
      this.footSpeed=12
      this.returning=false
    }
    // During a continuous recorded launch the source swing already
    // owns its speed. Only bound actual take changes and recoveries.
    if(player.contactGraph&&clip==='CMUStartWalk'&&!this.load&&!this.wasLoaded&&player.influence>.38)return false
    const reversal=player.reversal
    if(this.held||!m.moving||m.time>=m.walkPivotUntil+.25||reversal==='C16')this.returning=false
    const walking=m.time<m.walkPivotUntil||this.returning||player.gatheringReversal
    if(this.held||!walking&&!reversal&&m.time>=this.recoveryUntil)return false
    const from=local(this.projected,this.previous,m)
    const dx=this.ankle.x-from.x,dz=this.ankle.z-from.z
    const length=Math.hypot(dx*m.scale.x,dz*m.scale.z)
    const reach=(reversal==='C16'?10.3:clip==='CMUPivot'?this.footSpeed:walking||reversal?6.4:this.footSpeed)*m.elapsed
    this.returning=walking&&!player.anchor?.pivotSprint&&length>reach
    if(length<=reach)return false
    // Retire the correction by distance, not a fixed timeout. A shorter
    // display interval can leave part of the same swing pending.
    if(!walking&&!reversal)this.recoveryUntil=Math.max(this.recoveryUntil,m.time+Math.max(.04,m.elapsed*2))
    this.ankle.x=from.x+dx*reach/length;this.ankle.z=from.z+dz*reach/length
    return true
  }
  prepare(m:Motion,state:PersonState,adaptive:boolean,player:PlayerCapture,measured:boolean){
    const a=this.leg,run=m.runMix,{touch,leave,phase:localPhase,wasLoaded}=this
    const rolling=measured&&!this.catchStep
    if(!m.elapsed)this.cutUntil=-Infinity
    else if(player.anchor?.kind==='reverse'||player.anchor?.pivotSprint)this.cutUntil=m.time+.26
    const turningLaunch=player.pivotSteps&&m.startTurn&&player.clip==='CMUStartWalk'
    const swivel=turningLaunch&&player.startingPivot
    const rollingStop=m.standing&&m.activity>0&&wasLoaded&&this.load&&!this.catchStep
    if(this.load&&!wasLoaded){
      this.acquired=m.time
      this.startYaw=m.yaw
    }
    const lowering=this.loweringBrake&&(player.finishingBrake||player.brakeCarry)&&this.load
    if(!lowering&&this.load&&(!wasLoaded||swivel)){
      const across=temp.set(1,0,0).applyQuaternion(this.foot)
      this.entry=Math.atan2(-across.z,across.x)+frameYaw(m)
    }
    this.held=wasLoaded&&this.load
    const toeDuration=player.contactGraph&&player.clip.startsWith('Curve')&&run<.05?.109:blend(.076,.019,run)
    if(adaptive&&!state.groundTravel?.phase&&m.moving&&m.time<m.pivotUntil&&!this.held&&!this.catchStep&&run<.05){
      // Direct steering has no recorded deceleration arc. During a slow
      // cut the body can complete its rotation before the
      // forward stride has recovered. Centre the incoming heel over the
      // remaining stance distance. Never adjust a planted material point.
      const phase=cycle(localPhase-touch)
      const approach=this.load?smooth(1-phase/.18):smooth((phase-.86)/.14)
      if(approach){
        const x=Math.sin(m.yawOffset),z=Math.cos(m.yawOffset)
        const ahead=(this.ankle.x-this.base.x)*x+(this.ankle.z-this.base.z)*z
        const halfStance=m.stepLength*(leave-touch)/m.scale.z
        const budget=Math.min(Math.max(a.height,this.toeSpan.z),m.speed*toeDuration/m.scale.z)
        const reach=approach*clamp(halfStance-ahead,0,budget)
        this.ankle.x+=reach*x;this.ankle.z+=reach*z
      }
    }
    // Keep heel strike and toe roll in physical time as stride lengths
    // change. A slow walk shouldn't spend half a step on a lifted heel.
    const heelDuration=blend(.037,.014,run)
    const heel=clamp(m.cadence*heelDuration,.012,.060)
    const toe=clamp(m.cadence*toeDuration,.025,.114)
    // Heel strike is shorter than a rendered frame on phones. Sample
    // the landing halfway through the current display interval, so a
    // missed sub-frame contact is not held at heel strike for another tick.
    // During a turn the heel still follows the blended walk/run duration.
    const heelSample=Math.min(.5*m.elapsed,heelDuration)*m.cadence
    const flatten=player.pivot?.active||player.anchor?.kind==='reverse'?1:this.catchStep?smooth((m.time-this.acquired+m.elapsed)/.029):m.standing?1:
      Math.min(smooth((localPhase-touch+heelSample)/heel),smooth((leave-localPhase)/toe))
    this.locked=rollingStop?this.wasLocked:this.load&&flatten>.99999
    // A rotating sole keeps one material point, not a flat lock.
    if(swivel)this.locked=false
    this.reason=this.load?this.locked?'support':'roll':'free'
    if(rollingStop){
      // A toe-off cannot snap back to a flat sole when the stick is
      // released. Retain the real supported pitch until weight transfers.
      turn.setFromAxisAngle(up,-frameYaw(m))
      this.foot.copy(this.priorFoot).premultiply(turn)
      this.toes.copy(this.priorToe).premultiply(turn)
    }else if(this.load){
      this.support(m,state)
      this.flat.setFromUnitVectors(up,this.normal).multiply(turn.setFromAxisAngle(up,this.entry-frameYaw(m)))
      if(rolling){
        this.locked=rollSole(this.foot,this.toes,this.flat)
        this.reason=this.locked?'support':'roll'
      }else{
        this.foot.slerp(this.flat,flatten)
        this.toes.slerp(this.flat,flatten)
      }
      if(this.held&&!this.locked&&(localPhase>leave-.12||this.catchStep)){
        // Sprint acceleration shortens the support window while the
        // heel is already rising. Rotate the same tread through toe-off
        // at a finite speed instead of snapping to the last running key.
        const max=18*m.elapsed
        const heel=turn.setFromAxisAngle(up,-frameYaw(m)).multiply(this.priorFoot)
        this.foot.copy(heel.rotateTowards(this.foot,max))
        const toe=turn.setFromAxisAngle(up,-frameYaw(m)).multiply(this.priorToe)
        this.toes.copy(toe.rotateTowards(this.toes,max))
      }
    }
    const sprintRelease=player.racing&&m.running&&run>.72&&!this.load&&m.time>=m.pivotUntil&&
      (wasLoaded||m.time<this.released+this.duration)
    const bendRelease=player.contactGraph&&player.clip.startsWith('Curve')&&m.runMix<.05
    if(player.loadedSteps&&m.elapsed&&(player.brakeRecovery||player.anchor?.kind==='reverse'||player.rolledSteps&&m.moving||sprintRelease||bendRelease||player.clip.startsWith('CMUSt')||player.clip==='CMUBrake143'||m.time<this.recoveryUntil)){
      // Release the heel under the actual leg instead of changing sole
      // angle by an entire key on the very first airborne sample.
      const rate=(rolling||player.anchor?.kind==='reverse'?18:player.pivot?.active||player.pivot?.settling?20:turningLaunch?Math.max(10,Math.abs(m.turnRate)):player.clip.endsWith('Run')||m.running?15:10)*m.elapsed
      const heel=turn.setFromAxisAngle(up,-frameYaw(m)).multiply(this.priorFoot)
      if(heel.angleTo(this.foot)>rate)this.locked=false
      this.foot.copy(heel.rotateTowards(this.foot,rate))
      const toe=turn.setFromAxisAngle(up,-frameYaw(m)).multiply(this.priorToe)
      if(toe.angleTo(this.toes)>rate)this.locked=false
      this.toes.copy(toe.rotateTowards(this.toes,rate))
    }
    let patch=this.support(m,state)
    if(adaptive&&m.moving&&!this.load&&this.normal.y<.995&&this.gap<.025){
      // On an uphill swing a pitched toe meets the ground before the
      // ankle. Level into the measured ramp before the weight transfers.
      const approach=cycle(localPhase-touch)
      if(approach>.86){
        const forward=this.marker.set(0,0,1).applyQuaternion(this.foot)
        this.flat.setFromUnitVectors(up,this.normal).multiply(turn.setFromAxisAngle(up,Math.atan2(forward.x,forward.z)))
        const amount=smooth((approach-.86)/.14)
        this.foot.slerp(this.flat,amount);this.toes.slerp(this.flat,amount)
        patch=this.support(m,state)
      }
    }
    // Carry the material point that has just taken the load, not an
    // all-purpose ankle anchor. This lets heel, ball and toe take turns.
    if(this.held||lowering){
      const pivot=!player.rolledSteps&&this.locked&&!this.wasLocked&&this.lastPatch?this.lastPatch:patch
      const point=this.offset(this.contactPoint,pivot,this.priorFoot,this.priorToe)
      point.multiply(m.scale).add(this.previous)
      const current=this.offset(this.marker,pivot,this.foot,this.toes)
      const target=local(this.projected,point,m).sub(current)
      this.ankle.x=target.x;this.ankle.z=target.z
    }
    if(adaptive&&m.moving&&this.load&&!rolling){
      const launch=player.loadedSteps&&m.time<m.pivotUntil&&player.clip==='CMUStartWalk'
      // During a recorded cut the sole has already turned away from the
      // original flat heading. Add just the missing pitch about the current
      // tread. Restoring the entry yaw here moves the ankle around the toe.
      patch=this.stepReach(m,state,patch,launch||bendRelease||player.rolledSteps,player.rolledSteps||player.brakeRecovery)
    }else this.rocker=0
    if(this.brakeGather){
      if(wasLoaded)this.residual.copy(this.previous)
      this.released=-Infinity
    }else if(this.held)this.released=-Infinity
    else if(wasLoaded&&(rolling||sprintRelease||bendRelease)&&m.elapsed){
      // The shoe and the recorded ankle rarely coincide on the final
      // loaded frame. Transport that exact IK offset into the free leg.
      // Comparing two positions from the same tick preserves the recorded
      // launch velocity, independent of how many frames cross toe-off.
      this.residual.copy(this.launchOffset).applyAxisAngle(up,-frameYaw(m))
      this.released=m.time-m.elapsed
      this.duration=Math.min(.097,.15/m.cadence)
    }else if(wasLoaded){
      // A rapid turn can take the support out of reach before its normal
      // toe-off. Carry only the residual from that actual world contact.
      local(this.residual,this.previous,m).sub(this.raw)
      const gap=Math.hypot(this.residual.x,this.residual.z)
      this.released=gap>.075||m.standing?m.time-m.elapsed:-Infinity
      this.duration=m.standing?.107:clamp(gap/5,.055,.120)
    }
    // A stop already warps the free ankle from its last grounded
    // position. Do not also apply the previous stride's release offset.
    if(this.catching&&player.clip==='CMUBrake143'&&this.load&&!wasLoaded)this.released=-Infinity
    const release=(m.time-this.released)/this.duration
    if(release<1){
      const w=1-smooth(release)
      this.ankle.x+=this.residual.x*w
      this.ankle.z+=this.residual.z*w
      this.reason='release'
    }
    if(this.load)this.released=-Infinity
    const side=temp.subVectors(this.ankle,this.hip).dot(this.transverse)
    // The base of support has to widen for a turn. At touchdown put
    // the shoe on its own side of the visible hip, using the measured
    // rest socket. A normal swing keeps its complete source trajectory.
    const pivot=m.time<m.pivotUntil
    const lane=this.load&&!wasLoaded&&pivot&&!m.standing?Math.abs(a.foot.origin.x)*.90:0
    const clearance=Math.max(lane,(m.standing?.072:pivot?.028:.012)/m.scale.x)-side
    if(clearance>0){
      const crossed=this.held&&side<.016/m.scale.x
      if(crossed){
        this.held=this.load=this.locked=false
        this.blocked=true;this.lastBreak=m.time
      }
      if(!this.held)this.ankle.addScaledVector(this.transverse,clearance)
      // A roll can release here, after the ordinary toe-off branch ran.
      // Carry the actual cleared offset into the next free sample too.
      if(crossed&&bendRelease&&m.elapsed){
        this.residual.subVectors(this.ankle,this.raw)
        this.released=m.time
        this.duration=Math.min(.097,.15/m.cadence)
      }
    }
    if(this.brakeGather){
      // Lift before translating or turning. The middle of this short
      // arc clears the street, with both endpoints over fixed treads.
      const at=1-(this.gatherUntil-m.time)/brakeGatherTime
      const mix=smooth((at-.21)/.58)
      this.ankle.lerp(local(this.projected,this.residual,m),1-mix)
      const across=temp.set(1,0,0).applyQuaternion(this.foot)
      const facing=player.pivot?.settling?m.yawOffset:Math.atan2(-across.z,across.x)
      this.foot.setFromUnitVectors(up,this.normal).multiply(turn.setFromAxisAngle(up,facing))
      this.foot.slerp(this.flat,1-mix)
      this.toes.copy(this.foot)
    }
    const projected=this.redirect(m,player)
    if((player.pivot?.active||player.pivot?.recovering&&m.moving)&&!this.held){
      const lane=(this.load?.053:.028)/m.scale.x
      const width=temp.subVectors(this.ankle,this.hip).dot(this.transverse)
      if(width<lane)this.ankle.addScaledVector(this.transverse,lane-width)
    }
    if(state.clearance){
      const across=temp.set(1,0,0).applyQuaternion(this.foot)
      const trim=state.clearance.clip(this.ankle.x,this.ankle.z,a.s,Math.sin(frameYaw(m)),Math.cos(frameYaw(m)),
        Math.atan2(-across.z,across.x),m.scale.x,m.scale.z)
      if(trim){
        this.ankle.x=trim.x;this.ankle.z=trim.z
        this.reason='obstacle';this.locked=false
      }
    }
    if(lowering||this.brakeGather||projected||this.held||this.catchStep||clearance>0||state.clearance||release<1)patch=this.support(m,state)
    const shoe=player.catchShoe(a.side)
    this.catching=false
    if(shoe&&!this.load)patch=this.swingToCatch(m,state,shoe)
    else this.catchEvent=undefined
    this.lastPatch=patch
    if(this.brakeGather)this.ankle.y=this.floor+.034*Math.sin(Math.PI*(this.gatherUntil-m.time)/brakeGatherTime)**2/m.scale.y
    if(this.load)this.ankle.y=this.floor
    this.loweringBrake=false
    if((player.finishingBrake||player.brakeCarry)&&this.load&&!wasLoaded){
      // Descend to the new patch at a bounded speed. Until then the
      // opposite shoe stays loaded and this one has no contact.
      const lower=(this.previous.y-m.root.y-1.28*m.elapsed)/m.scale.y
      if(lower>this.floor){
        this.ankle.y=lower
        this.loweringBrake=true
        this.load=this.locked=false
        this.reason='free'
      }
    }
    this.offset(this.contactPoint,patch,this.foot,this.toes)
  }
  attainable(m:Motion,adaptive=false){
    // Anticipate descent over the final approach to heel strike. Waiting
    // until the contact sample would lower the pelvis an entire step in
    // one frame on a downhill street.
    const approach=cycle(this.phase-this.touch)
    if(!this.guided&&!this.load&&!this.settle&&(m.standing||this.blocked||approach<.865||this.gap<.026))return 0
    const r=this.leg.thighLength+this.leg.shinLength-.00025
    const x=this.ankle.x-this.base.x,z=this.ankle.z-this.base.z
    const contact=this.guided?this.ankle.y:this.floor
    const correction=Math.min(0,contact+Math.sqrt(Math.max(.001,r*r-x*x-z*z))-this.base.y)
    const landing=adaptive&&m.moving?Math.max(correction,-.046):correction
    return this.load||this.guided?correction:landing*(this.settle||smooth((approach-.865)/.135))
  }
  // Soft reach for a rolling stance. At the captured hip-to-ankle
  // distance the slope is one. As the leg extends, use its own remaining
  // extension as the distance scale, so the knee cannot hit the straight
  // leg singularity in a single step. Lower only the shared pelvis,
  // preserving both bone lengths and the actual loaded sole.
  rollingDrop(transfer=false,braking=false){
    if(!this.load||this.locked&&!braking||!this.held&&!transfer)return 0
    const max=this.leg.thighLength+this.leg.shinLength-.00025
    const start=this.raw.distanceTo(this.base)
    const reserve=max-start
    const length=this.ankle.distanceTo(this.base)
    const extended=reserve>0&&length>start
    if(!extended&&!transfer)return 0
    let reach=extended?max-reserve*Math.exp((start-length)/reserve):max
    if(transfer){
      // During the heel/toe exchange, leave enough bend for the measured
      // knee pole, even when the outgoing take has a straight trailing leg.
      // Project each rigid bone along the hip-ankle axis at that radius.
      const a=this.leg.thighLength,b=this.leg.shinLength
      const bend=Math.min(poleStart+poleRange,a*.5,b*.5)
      reach=Math.min(reach,Math.sqrt(a*a-bend*bend)+Math.sqrt(b*b-bend*bend))
      if(reach>=length)return 0
    }
    const x=this.ankle.x-this.base.x,z=this.ankle.z-this.base.z
    return Math.min(0,this.ankle.y+Math.sqrt(Math.max(.001,reach*reach-x*x-z*z))-this.base.y)
  }
  solve(m:Motion,drop:number,put:Put,player:PlayerCapture){
    const a=this.leg,f=m[a.side],dt=m.elapsed
    this.base.y+=drop;this.knee.y+=drop;this.raw.y+=drop
    if(!this.load&&!this.guided){
      const f=(m.time-this.released)/this.duration
      const lift=Math.max(.016,player.toeClearance(a.side),m.standing&&f<1?.034*Math.sin(Math.PI*f):0)
      const residual=f<1?this.residual.y*(1-smooth(f)):0
      const clear=this.floor+lift/m.scale.y
      this.ankle.y=blend(Math.max(this.raw.y+residual,clear),clear,this.settle)
      if(m.elapsed&&m.time<this.recoveryUntil){
        const prior=(this.previous.y-m.root.y)/m.scale.y,span=this.footSpeed*.6*m.elapsed/m.scale.y
        this.ankle.y=Math.max(clear,clamp(this.ankle.y,prior-span,prior+span))
      }
      // The other foot may still be airborne at release. Spend the
      // remaining approach descending, not the last render tick alone.
      const front=player.frontApproach(a.side)
      if(front&&dt){
        const left=Math.max(0,.05-front.age)
        this.ankle.y=Math.min(this.ankle.y,this.floor+m[a.side].previousLift*left/(left+dt))
      }
      if(this.ankle.y-this.raw.y>1e-6)this.reason='clearance'
    }
    this.write(m,put,player)
  }
  write(m:Motion,put:Put,player:PlayerCapture){
    const a=this.leg,f=m[a.side]
    // A free leg is copied literally. The support solve rotates the
    // captured bend plane onto the corrected ankle vector, retaining roll.
    const delta=this.ankle.distanceTo(this.raw)
    if(delta>1e-6){
      const direction=axis.subVectors(this.ankle,this.base).normalize()
      const native=temp.subVectors(this.raw,this.base).normalize()
      const pole=this.projected.subVectors(this.knee,this.base).applyQuaternion(turn.setFromUnitVectors(native,direction))
      pole.addScaledVector(direction,-pole.dot(direction))
      // Near full extension the measured bend can cross zero, where
      // a knee direction inferred only from three positions flips 180°.
      // The source thigh's own forward axis remains well defined there.
      const hinge=temp.set(0,0,1).applyQuaternion(a.thigh.delta).applyQuaternion(turn)
      hinge.addScaledVector(direction,-hinge.dot(direction)).normalize()
      const arm=pole.length()
      pole.normalize()
      const strength=smooth((arm-poleStart)/poleRange)*smooth(pole.dot(hinge)/.53)
      pole.lerp(hinge,1-strength).normalize()
      const a1=a.thighLength,b=a.shinLength
      const d=clamp(this.ankle.distanceTo(this.base),Math.abs(a1-b)+.00001,a1+b-.00001)
      const along=(a1*a1+d*d-b*b)/(2*d)
      const bend=Math.sqrt(Math.max(0,a1*a1-along*along))
      this.knee.copy(this.base).addScaledVector(direction,along)
      const lateral=temp.subVectors(this.knee,this.hip).dot(this.transverse)
      const side=this.marker.copy(this.transverse).addScaledVector(direction,-direction.dot(this.transverse))
      const span=side.length()
      if(span*bend>.0001){
        const minimum=(.048/m.scale.x-lateral)/(span*bend)
        side.multiplyScalar(1/span)
        const dot=side.dot(pole)
        if(dot<minimum){
          const limit=Math.min(.999,minimum)
          pole.addScaledVector(side,-dot).normalize().multiplyScalar(Math.sqrt(1-limit*limit)).addScaledVector(side,limit)
        }
      }
      this.knee.addScaledVector(pole,bend)
      const original=temp.copy(a.femur).applyQuaternion(a.thigh.delta)
      put(a.thigh,turn.setFromUnitVectors(original,axis.subVectors(this.knee,this.base).normalize()).multiply(a.thigh.delta))
      original.copy(a.tibia).applyQuaternion(a.knee.delta)
      put(a.knee,turn.setFromUnitVectors(original,axis.subVectors(this.ankle,this.knee).normalize()).multiply(a.knee.delta))
    }
    // The ramp can rotate a descending shoe without moving the ankle.
    // Publish that sole orientation even if the knee needed no IK.
    if(delta>1e-6||(player.mode==='F'||player.measuredSteps)&&(!a.foot.delta.equals(this.foot)||player.rolledSteps&&a.toes&&!a.toes.delta.equals(this.toes))){
      put(a.foot,this.foot)
      if(a.toes)put(a.toes,this.toes)
    }
    player.contact[a.side]=this.load?1:0
    // Planted means the whole tread stands still. Through heel and toe
    // roll only one material point carries weight, exposed by contact[].
    f.planted=f.locked=this.locked
    f.phase=cycle(this.phase);f.stance=this.leave
    f.ankle.copy(this.ankle);f.orientation.copy(this.foot);f.normal.copy(this.normal)
    f.sole.copy(this.ankle).add(this.contactPoint)
    world(f.previous,temp.set(0,-a.height,0).applyQuaternion(this.foot).add(this.ankle),m)
    if(this.locked)f.anchor.copy(f.previous)
    f.previousLift=Math.max(0,this.ankle.y-this.floor)
    f.onStep=false
    world(this.previous,this.ankle,m)
    if(player.racing&&this.load)this.launchOffset.subVectors(this.ankle,this.raw).applyAxisAngle(up,frameYaw(m))
    this.priorFoot.copy(this.foot).premultiply(turn.setFromAxisAngle(up,frameYaw(m)))
    this.priorToe.copy(this.toes).premultiply(turn)
  }
}

export class AuthorGround {
  readonly feet:Contact[]
  private readonly balance=new Vector3()
  private exitSupport?:Contact
  private cutExit=false
  private readonly pressure=new Vector3()
  private readonly change=new Vector3()
  private readonly contactAxis=new Vector3()
  private readonly com=new Vector3()
  // The visible hips share a signed lateral corridor with a loaded shoe.
  // Its existing world contact wins over the blended bend and toe poses.
  // Never change the collision centre, display clock or stepping distance.
  private supportBalance(m:Motion,player:PlayerCapture,hip:Vector3,pelvis:Quaternion){
    const target=this.pressure.set(0,0,0)
    const dt=m.elapsed
    if(!dt){this.resetBalance();return}
    const launch=player.clip==='CMUStartWalk'||player.pivot?.active
    const bend=player.clip.startsWith('Curve')&&!player.clip.startsWith('CurveRun')
    // Keep the offset needed by the last foot of the bridge until
    // that shoe rolls away. Otherwise the torso recentres across it.
    if(this.exitSupport&&!this.exitSupport.load)this.exitSupport=undefined
    // The successor can already be under load when the outgoing take
    // ends. Keep its support corridor while the pelvis recentres.
    const transfer=!launch&&!bend&&this.cutExit&&m.runMix<.05&&this.balance.lengthSq()>.000001
    const follow=launch||bend||this.exitSupport||transfer
    let sum=0
    const axis=this.contactAxis.set(Math.cos(m.yaw),0,-Math.sin(m.yaw))
    const centre=world(this.com,hip,m)
    let lo=-.15,hi=.15
    if(follow&&m.moving)for(const f of this.feet){
      if(!f.load)continue
      const left=f.leg.side==='L',touch=player.support(f.leg.side)
      if(touch===false||touch===undefined&&cycle(m.phase+(left?0:.5))>.51)continue
      f.source(hip,pelvis)
      const goal=world(f.projected,f.raw,m)
      const w=f.locked?1:.75
      if(launch||bend){this.exitSupport=f;this.cutExit=bend}
      if(launch||bend||f===this.exitSupport){
        target.x+=(f.previous.x-goal.x)*w
        target.z+=(f.previous.z-goal.z)*w
        sum+=w
      }
      const side=axis.dot(f.previous)-axis.dot(centre)
      const margin=.042*m.scale.x
      if(left)hi=Math.min(hi,side-margin)
      else lo=Math.max(lo,side+margin)
    }
    if(sum)target.multiplyScalar((player.pivot?.active?.42:.73)/sum).clampLength(0,.108)
    if(lo<=hi)target.addScaledVector(axis,clamp(axis.dot(target),lo,hi)-axis.dot(target))
    this.change.subVectors(target,this.balance).clampLength(0,dt*(sum?1.55:1))
    this.balance.add(this.change)
    if(lo<=hi){
      const prior=axis.dot(this.balance)
      this.balance.addScaledVector(axis,clamp(prior,lo-.017,hi+.017)-prior)
    }
    this.balance.clampLength(0,.158)
    hip.add(this.change.copy(this.balance).applyAxisAngle(up,-frameYaw(m)).divide(m.scale))
  }
  // Plan for the pelvis to unload its lateral correction on the next
  // support. Follow the swing from the measured shoe rather than dragging
  // a foot across the ground after it has landed.
  private unload(f:Contact,m:Motion){
    if(!this.cutExit||!m.moving||m.runMix>=.05||!m.elapsed||f.wasLoaded||f.catchStep)return
    const w=f.load?1:smooth((cycle(f.phase-f.touch)-.71)/.29)
    if(!w)return
    const weight=this.balance.dot(this.contactAxis)*f.leg.s/m.scale.x
    if(weight<0)f.ankle.addScaledVector(f.transverse,-weight*w)
  }
  private reachDrop=0
  private follow=0
  private readonly stepAxis=new Vector3()
  private followSupport(m:Motion,hip:Vector3){
    // The COM trails a departing stance foot before the body passes it.
    // Only the pelvis moves in actor space. Walker and its collision
    // velocity, and any existing world-space footprints, stay untouched.
    const axis=this.stepAxis.set(Math.sin(m.yawOffset),0,Math.cos(m.yawOffset))
    let behind=0
    if(m.elapsed&&m.moving)for(const f of this.feet){
      if(!f.wasLoaded||!f.load)continue
      const p=local(f.projected,f.previous,m)
      behind=Math.max(behind,p.sub(f.base).dot(axis)*-1)
    }
    const target=clamp((behind-.095)*.42,0,.085)
    this.follow=m.elapsed?step(this.follow,target,m.elapsed*(target>this.follow?1.4:.8)):0
    if(!this.follow)return
    hip.addScaledVector(axis,-this.follow)
    for(const f of this.feet){
      f.hip.copy(hip)
      f.base.addScaledVector(axis,-this.follow)
      f.knee.addScaledVector(axis,-this.follow)
      f.raw.addScaledVector(axis,-this.follow)
      f.ankle.copy(f.raw)
    }
  }
  private readonly carry=new Vector3()
  private readonly pressurePoint=new Vector3()
  private transferHeight=NaN
  // Transfer the measured remainder over the actual patch. This displacement
  // lives in the rig only. Keep a cancelled transfer in world space until
  // the torso has shed it, including a redirect on the very next sweep.
  private transferLoad(m:Motion,player:PlayerCapture,hip:Vector3){
    const e=player.anchor,dt=m.elapsed
    const goal=this.pressurePoint.setScalar(0)
    if(!dt){this.carry.setScalar(0);this.transferHeight=NaN;return}
    if(e){
      const p=e.plant,x=Math.cos(m.yaw),z=-Math.sin(m.yaw)
      const across=p?clamp((p.x-m.root.x)*x+(p.z-m.root.z)*z,-.14,.14)*e.load*.24:0
      goal.set(e.ux*e.carry+across*x,0,e.uz*e.carry+across*z)
    }
    const recovery=(m.time-player.anchorRelease)/.25
    if(e||recovery<1){
      // Limit the velocity of the captured weight change before leg reach
      // and ground clearance. IK still has authority to lower the body.
      if(Number.isFinite(this.transferHeight)){
        const previous=this.transferHeight
        const target=blend(previous,hip.y,1-Math.exp(-37*dt))
        const reach=step(previous,target,2.2*dt/m.scale.y)
        hip.y=blend(reach,hip.y,smooth(((e?.phase??recovery)-.64)/.36))
      }
    }
    this.transferHeight=hip.y
    this.carry.add(goal.sub(this.carry).clampLength(0,dt*.74))
    hip.add(goal.copy(this.carry).applyAxisAngle(up,-frameYaw(m)).divide(m.scale))
  }
  private lastSupport=-Infinity
  constructor(root:Object3D,legs:Leg[]){
    const mesh=figureSurface(root,'Trainers')
    this.feet=legs.map(leg=>new Contact(leg,mesh))
  }
  // Choose the in-place sample that most closely continues the actual
  // loaded landing. Neither phase nor the procedural foot channels enter
  // this comparison. Retain the complete upper and lower body during it.
  private resumed=-Infinity
  private readonly fromHip=new Vector3()
  private readonly from={} as PlayerCapture['target']
  private readonly shown={} as PlayerCapture['target']
  resume(m:Motion,state:PersonState,player:PlayerCapture,links:Record<string,Joint>,hip:Vector3,
    worldBefore:Matrix4,elapsed:number){
    if(!(elapsed>0&&elapsed<.12)||state.phase!==undefined)return
    this.resumed=state.time-elapsed
    this.fromHip.copy(hip)
    for(const key of Object.keys(player.target) as (keyof PlayerCapture['target'])[]){
      const from=this.from[key]??=new Quaternion()
      this.shown[key]??=new Quaternion()
      if(links[key])from.copy(links[key].delta)
    }
    m.elapsed=elapsed
    const e=worldBefore.elements,yaw=Math.atan2(e[8],e[10])
    for(const f of this.feet){
      f.source(hip,links.pelvis.delta)
      f.previous.copy(f.ankle).applyMatrix4(worldBefore)
      f.launchOffset.set(0,0,0)
      f.priorFoot.copy(f.foot).premultiply(turn.setFromAxisAngle(up,yaw))
      f.priorToe.copy(f.toes).premultiply(turn)
      const edge=temp.set(1,0,0).applyQuaternion(f.priorFoot)
      f.startYaw=yaw;f.entry=Math.atan2(-edge.z,edge.x)
      const h=state.ground?.(f.previous.x,f.previous.z)??m.root.y
      f.load=f.anchors.some(v=>f.previous.y+f.offset(f.marker,v,f.foot,f.toes).y*m.scale.y<h+.012)
      f.released=-Infinity
    }
    if(m.standing)return
    let best=Infinity,phase=0
    for(let i=0;i<24;i++){
      m.phase=i/24
      player.read(m,state)
      let loss=0
      for(const f of this.feet){
        const s=f.leg.side
        const t=cycle(m.phase+(s==='R'?.5:0))
        if(f.load!==(t>=.026&&t<blend(.512,.247,m.runMix)))loss+=.23
        for(const k of ['thigh.','knee.','foot.','shoulder.']){
          const key=(k+s) as keyof PlayerCapture['target']
          const d=this.from[key].dot(player.target[key])
          loss+=(1-d*d)*(k==='thigh.'||k==='knee.'?1:.28)
        }
      }
      if(loss<best){best=loss;phase=m.phase}
    }
    m.phase=phase
  }
  display(m:Motion,hip:Vector3,to:PlayerCapture['target']){
    const t=(m.time-this.resumed)/.14
    if(t>=1||t<0)return to
    const w=smooth(t)
    hip.lerp(this.fromHip,1-w)
    for(const k in to){
      const key=k as keyof PlayerCapture['target']
      this.shown[key].slerpQuaternions(this.from[key],to[key],w)
    }
    return this.shown
  }
  private resetBalance(){
    this.balance.set(0,0,0);this.change.set(0,0,0)
    this.exitSupport=undefined;this.cutExit=false
  }
  reset(){
    this.resetBalance()
    this.resumed=-Infinity
    this.carry.setScalar(0);this.transferHeight=NaN
    this.reachDrop=this.follow=0
    this.lastSupport=-Infinity
    for(const f of this.feet){
      f.resetGather()
      f.catchStep=f.blocked=f.locked=f.load=f.held=false
    }
  }
  private readonly brakeOffset=new Vector3()
  private readonly departing=new Vector3()
  private readonly brakeEntry=new Vector3()
  private readonly brakeCarry=new Vector3()
  private registerBrake(m:Motion,state:PersonState,hip:Vector3,pelvis:Quaternion,put:Put,player:PlayerCapture){
    const cue=player.directBrake!
    const age=m.time-cue.start,enter=age-m.elapsed<.2-1e-6
    const [first,second]=cue.mirror?this.feet:[this.feet[1],this.feet[0]]
    if(enter){
      this.departing.copy(first.previous)
      this.brakeEntry.copy(this.brakeCarry).applyAxisAngle(up,-frameYaw(m)).divide(m.scale)
      this.reachDrop=0
    }
    for(const f of this.feet){
      f.source(hip,pelvis)
      if(enter){
        const edge=temp.set(1,0,0).applyQuaternion(f.priorFoot)
        f.entry=Math.atan2(-edge.z,edge.x)
      }
      f.flat.setFromAxisAngle(up,f.entry-frameYaw(m))
      // A rolling or airborne sole can still be pitched at transfer.
      // Rotate through the remaining angle before advertising a flat lock.
      turn.setFromAxisAngle(up,-frameYaw(m))
      f.foot.copy(f.priorFoot).premultiply(turn).rotateTowards(f.flat,6*m.elapsed)
      f.toes.copy(f.priorToe).premultiply(turn).rotateTowards(f.flat,6*m.elapsed)
      f.lastPatch=f.support(m,state)
      f.offset(f.contactPoint,f.lastPatch,f.foot,f.toes)
    }
    // Register the complete pose on the lead shoe. Re-anchor to the
    // returning shoe at 127_20 frame 174. No joint is re-solved between
    // the handoffs; the common translation belongs to the skin alone.
    const landing=age>=.6-1e-6||age>.55&&first.gap<=second.gap
    const anchor=landing?first:second
    const shift=this.brakeOffset.copy(local(anchor.projected,anchor.previous,m)).sub(anchor.raw)
    shift.y=-Math.min(first.gap,second.gap)
    const handoff=smooth((age-.2+m.elapsed)/.128)
    if(handoff<1){
      shift.y=-second.gap
      shift.lerp(this.brakeEntry,1-handoff)
    }
    this.brakeCarry.copy(shift).multiply(m.scale).applyAxisAngle(up,frameYaw(m))
    hip.add(shift)
    for(const f of this.feet){
      f.base.add(shift);f.knee.add(shift);f.raw.add(shift);f.hip.copy(hip)
      f.ankle.copy(f.raw)
      if(f===second&&handoff<1){
        f.ankle.copy(f.projected)
        f.ankle.y=f.floor
      }
      if(f===first&&handoff<1){
        // Carry the last physical contact through toe-off rather than
        // jumping to a different stride width on the release tick.
        f.ankle.lerp(local(f.projected,this.departing,m),1-handoff)
        f.ankle.y=Math.max(f.floor+.025*Math.sin(Math.PI*handoff)/m.scale.y,f.ankle.y)
      }
      f.load=f.held=f===anchor&&Math.abs(f.ankle.y-f.floor)<.0001
      f.locked=f.load&&f.foot.angleTo(f.flat)<1e-6&&f.toes.angleTo(f.flat)<1e-6
      if(f.locked)this.lastSupport=m.time
      f.write(m,put,player)
    }
  }
  apply(m:Motion,state:PersonState,hip:Vector3,pelvis:Quaternion,put:Put,player:PlayerCapture){
    const cue=player.directBrake
    if(cue){
      const age=m.time-cue.start
      if(age<.2-1e-6){
        this.brakeOffset.set(0,smooth((age-.10)/.10)*.020,-cue.travel*.5/m.scale.z)
        hip.add(this.brakeOffset)
      }else if(player.influence===1)return this.registerBrake(m,state,hip,pelvis,put,player)
      else hip.addScaledVector(this.brakeOffset,player.influence)
      this.brakeCarry.copy(this.brakeOffset).multiply(m.scale).applyAxisAngle(up,frameYaw(m))
      if(age>=.2-1e-6)this.brakeCarry.multiplyScalar(player.influence)
    }else if(player.brakeCarry){
      hip.addScaledVector(temp.copy(this.brakeCarry).applyAxisAngle(up,-frameYaw(m)).divide(m.scale),player.brakeCarry)
    }
    let drop=0
    const adaptive=player.mode==='F'||player.measuredSteps,rolling=measuredRoll(player,m)
    if(player.contactGraph)this.supportBalance(m,player,hip,pelvis)
    if(player.mode==='T')this.transferLoad(m,player,hip)
    for(const f of this.feet){
      f.source(hip,pelvis)
      const contact=player.support(f.leg.side)
      f.plan(m,player.measuredSteps,player.loadedSteps,player.gait,rolling,player.clip==='CMUBrake143'&&!!contact)
      if(contact!==undefined&&!f.releasedAcross){
        f.load=contact;f.catchStep=false;f.blocked=false
        f.gatherError=0;f.gatherUntil=-Infinity
        if(contact&&player.brakeRecovery&&player.clip==='CMUStartRun'&&m.time<m.pivotUntil){
          // A backwards launch can pass the old support before the
          // recorded toe-off. Do not pin the leg beyond its reach.
          const prior=local(f.projected,f.previous,m)
          if(Math.hypot(prior.x-f.base.x,prior.z-f.base.z)>.48)f.load=false
        }
      }
    }
    const [left,right]=this.feet
    if(player.loadedSteps&&player.clip==='CMUStopRun'&&m.elapsed&&left.load!==right.load){
      // A stop may arrive half a stride away from the recorded support.
      // Keep the old patch for the descent of the new foot. Switching on
      // the first blended key can plant a heel still high in the air.
      const next=left.load?left:right,stance=left.load?right:left
      if(!next.wasLoaded&&stance.wasLoaded&&!stance.releasedAcross&&
        m[next.leg.side].previousLift*m.scale.y>7.2*m.elapsed){
        next.load=false;next.settle=1
        stance.load=true
      }
    }
    if(adaptive&&m.moving&&m.time<m.pivotUntil&&left.load&&right.load){
      // A pivot may return the swing shoe to the stance window just one
      // frame after it left the ground. If the other foot still carries
      // the body, finish recovering this shoe before taking another step.
      const next=left.wasLoaded?right:left
      const stance=next===left?right:left
      if(!next.wasLoaded&&stance.wasLoaded&&m.time-next.released<next.duration){
        next.load=next.catchStep=false
      }
    }
    if(left.load&&right.load&&left.catchStep!==right.catchStep){
      const catching=left.catchStep?left:right,normal=left.catchStep?right:left
      if(normal.wasLoaded)catching.load=catching.catchStep=false
    }
    const settling=player.pivot?.settling
    if(settling){
      // An interrupted transfer keeps the closer loaded shoe until the
      // other is back on the ground. A single gather never frees both.
      for(const f of this.feet){
        f.catchStep=false
        if(f.wasLoaded&&!f.releasedAcross)f.load=true
        if(m.moving&&!f.wasLoaded)f.load=false
      }
      if(m.moving&&left.load&&right.load){
        const ahead=temp.set(Math.sin(m.yaw),0,Math.cos(m.yaw))
        const rear=ahead.dot(left.previous)<ahead.dot(right.previous)?left:right
        rear.load=false
      }
    }
    if(m.standing&&!m.activity&&left.load&&right.load){
      // Bring the trailing foot back under the hip only after the other
      // shoe accepts the load. Never rotate a high heel onto a flat plate
      // in place, or leave the previous corner's wide stance at rest.
      const trailing=left.gatherError>right.gatherError?left:right
      const stable=!settling||m.time-player.pivot!.released>.126&&Math.abs(m.turnRate)<1
      if(stable&&trailing.gatherError>.075&&(!player.finishingBrake&&!player.brakeCarry&&!settling||left.wasLocked&&right.wasLocked)){
        trailing.load=trailing.catchStep=false
        trailing.brakeGather=player.finishingBrake||!!player.brakeCarry||!!settling
        trailing.gatherUntil=m.time+(trailing.brakeGather?brakeGatherTime:.107)
      }
    }
    // A normal sprint has flight, but C16 brakes through a planted
    // reversal. Keep the supporting material point while it remains
    // reachable. Otherwise land the nearer shoe with the smaller swing.
    if(player.reversal==='C16'&&m.elapsed&&m.moving&&!left.load&&!right.load&&
       player.reversalAge>=.055&&player.reversalAge<=.230){
      let best=Infinity,take:Contact|undefined
      for(const f of this.feet){
        const p=local(f.projected,f.previous,m)
        const lateral=temp.subVectors(p,f.hip).dot(f.transverse)
        const gap=Math.hypot(p.x-f.base.x,p.z-f.base.z)
        if(f.wasLoaded&&(lateral<=.028||gap>=.49||f.releasedAcross))continue
        const cost=f.wasLoaded?-.22+Math.max(0,m.time-f.acquired-.1):
          Math.max(0,f.raw.y-f.leg.height)+f.raw.distanceTo(p)*.42
        if(cost<best){best=cost;take=f}
      }
      if(take){
        take.load=take.catchStep=true;take.blocked=false
        take.phase=take.leave*.5
      }
    }
    // An outgoing support cannot carry a sprint past its reach sphere.
    // Release before the next push would pull the pelvis down over the
    // trailing leg. Preserve the opposing shoe through the zero crossing.
    if(player.anchor?.kind==='reverse'&&(player.anchor.age<.05||player.anchor.age>.165)){
      for(const f of this.feet){
        if(!f.load||!f.wasLoaded)continue
        const p=local(f.projected,f.previous,m)
        const span=Math.hypot(p.x-f.base.x,p.z-f.base.z)
        if(span>.305){
          const support=f===left?right:left
          if(player.anchor.age>=.05&&player.anchor.age<=.205&&!support.load){
            if(support.wasLoaded||support.releasedAcross)continue
            support.load=support.catchStep=true;support.blocked=false
          }
          f.load=f.catchStep=false;f.blocked=true;f.lastBreak=m.time
        }
      }
    }
    // A turning restart can put the old foot behind both hip sockets.
    // Release it during double support before it drags the pelvis down.
    const start=player.pivot?.active&&!player.sprintExit||player.loadedSteps&&player.clip==='CMUStartWalk'&&m.startTime<m.pivotUntil
    if(start&&left.load&&right.load)for(const f of this.feet){
      const p=local(f.projected,f.previous,m)
      const span=Math.hypot(p.x-f.base.x,p.z-f.base.z)
      if(span>.42){
        f.releasedAcross=true;f.load=f.catchStep=false
      }
    }
    // The authored walk brake can request a gather just as the new
    // stance crosses the hip. Keep the reachable patch through handoff.
    const check=settling||m.standing&&player.brakingReversal||start
    if(check&&!left.load&&!right.load){
      const stance=left.wasLoaded&&!left.releasedAcross?left:right.wasLoaded&&!right.releasedAcross?right:undefined
      if(stance){stance.load=true;stance.gatherUntil=-Infinity}
    }
    if(!left.load&&!right.load&&m.elapsed){
      const brake=m.standing&&m.time-m.stopTime>=.049
      const turn=m.moving&&m.runMix<.05
      const missed=m.moving&&m.time-this.lastSupport>(m.time<m.pivotUntil?.18:.213)&&Number.isFinite(this.lastSupport)
      if(m.standing&&!brake){
        // Begin lowering the nearer shoe as soon as a sprint is cut
        // in mid-flight. Its partner finishes the recorded recovery.
        const near=left.raw.y<right.raw.y?left:right
        near.settle=smooth((m.time-m.stopTime+m.elapsed)/.066)
      }
      if(brake||turn||missed||settling){
        const take=left.wasLoaded!==right.wasLoaded?(left.wasLoaded?right:left):
          left.raw.y<right.raw.y?left:right
        if(!take.wasLoaded){
          take.load=take.catchStep=true
          take.blocked=false
        }
      }
    }
    if(player.mode==='F')this.followSupport(m,hip)
    for(const f of this.feet){
      if(player.support(f.leg.side)!==undefined){
        if(player.clip==='CMUStopRun'||player.clip==='CMUStopWalk'||player.clip==='CMUBrake143'&&f.load||player.rollingBrake)f.brakeLanding(m)
      }else if(player.measuredSteps)f.fitLanding(m,rolling)
      if(player.pivot?.active)f.pivotLanding(m,player.pivot)
      if(player.contactGraph&&player.clip.startsWith('CMUBrisk'))this.unload(f,m)
      f.prepare(m,state,adaptive,player,rolling)
      if(f.load)this.lastSupport=m.time
      drop=Math.min(drop,f.attainable(m,adaptive))
    }
    // A directed guard can rotate the old contact across the hip while
    // its partner is still lowering. Preserve the lower tread through
    // that exchange, even when neither flat lock is valid any more.
    const braced=player.clip==='CMUBrake143'&&player.progress>=.34
    if((player.brakeRecovery&&m.standing||braced)&&!left.load&&!right.load){
      const f=m.L.previousLift<m.R.previousLift?left:right
      f.resetGather()
      f.load=true;f.locked=f.held=false
      f.ankle.y=f.floor
      drop=Math.min(drop,f.attainable(m,adaptive))
      this.lastSupport=m.time
    }
    // A double stance can lose both shoes in prepare when the leading
    // ankle crosses the hip. Retry only the reachable outside contact.
    const pivot=player.contactGraph&&player.reversal==='B15'
    if((start||pivot||settling)&&!left.load&&!right.load&&left.wasLoaded&&right.wasLoaded){
      let prior:Contact|undefined,score=0
      for(const f of this.feet){
        const p=local(f.projected,f.previous,m)
        const span=Math.hypot(p.x-f.base.x,p.z-f.base.z)
        const outside=temp.subVectors(p,f.hip).dot(f.transverse)
        if(span<.48&&outside>score){score=outside;prior=f}
      }
      if(prior){
        const f=prior
        f.load=f.held=true;f.locked=f.wasLocked;f.blocked=f.releasedAcross=false;f.released=-Infinity
        f.reason=f.locked?'support':'roll'
        f.ankle.copy(local(f.projected,f.previous,m))
        f.foot.copy(f.priorFoot).premultiply(turn.setFromAxisAngle(up,-frameYaw(m)))
        f.toes.copy(f.priorToe).premultiply(turn)
        f.lastPatch=f.support(m,state)
        f.ankle.y=f.floor
        f.offset(f.contactPoint,f.lastPatch,f.foot,f.toes)
        drop=Math.min(drop,f.attainable(m,adaptive))
        this.lastSupport=m.time
      }
    }
    // A toe roll can shift the centre over the midline after the
    // reach check. Transfer onto the other foot's measured contact
    // patch before lifting the old one. Keep its current authored pitch.
    if(!left.load&&!right.load&&(m.moving&&m.runMix<.05||check||player.gatheringReversal)){
      const take=left.wasLoaded?right:right.wasLoaded?left:left.gap<right.gap?left:right
      if(!take.wasLoaded){
        take.acquired=m.time;take.startYaw=m.yaw
        const edge=temp.set(1,0,0).applyQuaternion(take.foot)
        take.entry=Math.atan2(-edge.z,edge.x)+frameYaw(m)
        take.blocked=take.locked=false;take.load=take.catchStep=true
        take.ankle.y=take.floor
        drop=Math.min(drop,take.attainable(m,adaptive))
        this.lastSupport=m.time
      }
    }
    if(player.pivot?.active||settling)
      for(const f of this.feet)drop=Math.min(drop,f.rollingDrop(true,true))
    if(pivot)
      for(const f of this.feet)drop=Math.min(drop,f.rollingDrop(false,true))
    if(player.contactGraph&&player.clip.startsWith('Curve')&&m.runMix<.05)
      for(const f of this.feet)drop=Math.min(drop,f.rollingDrop())
    // The last support of a recorded corner can outlive the take. Give
    // both rolling feet a common reachable pelvis until that shoe leaves.
    // A launch can also set exitSupport, but owns a separate landing.
    if(player.contactGraph&&m.runMix<.05&&this.cutExit&&this.exitSupport&&player.clip.startsWith('CMUBrisk'))
      for(const f of this.feet)drop=Math.min(drop,f.rollingDrop(true))
    // Following an extended support, recover its reach correction
    // progressively as that foot rolls off instead of popping upright.
    if(m.elapsed)drop=Math.min(drop,this.reachDrop+m.elapsed*(adaptive?.78:1.65))
    this.reachDrop=drop
    hip.y+=drop
    for(const f of this.feet)f.solve(m,drop,put,player)
    const anchor=state.groundTravel?.anchor
    if(anchor&&player.mode==='T'&&!state.ready&&!state.reacting&&state.phase===undefined){
      const patch=(f:Contact)=>{
        const p=world(f.worldPoint,m[f.leg.side].sole,m)
        return {side:f.leg.side,x:p.x,z:p.z,loaded:f.load,gap:m[f.leg.side].previousLift*m.scale.y}
      }
      const centre=world(this.com,hip,m)
      anchor.observe({root:{x:m.root.x,z:m.root.z},hip:{x:centre.x,z:centre.z},L:patch(left),R:patch(right)})
    }
  }
}
