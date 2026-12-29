import {Euler,Quaternion,Vector3} from 'three'
import {Chain,clamp,mix,smooth} from './encounter-pose-ik.ts'
import type {GroundSample} from './locomotion.ts'
import type {createPerson} from './person.ts'

type Person=ReturnType<typeof createPerson>
const up=new Vector3(0,1,0),pole=new Vector3(),q=new Quaternion(),angles=new Euler()
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const beat=.14,delay=.16,rate=5.4
// A landing looks half a beat ahead. Allow both shoes to face the route.
const riseSteps=(angle:number)=>Math.max(2,Math.ceil(Math.abs(angle)/(rate*beat)+.5))

function begin(a:Person,riseFrom?:number){
 const j=a.joints,m=a.motion
 const rising=riseFrom!==undefined,first=rising?m.yaw+wrap(riseFrom-m.yaw):m.yaw
 const heading=rising?first:m.yaw+clamp((m.L.startYaw+m.R.startYaw)*.5,-.32,.32)
 const legs=(['L','R'] as const).map(side=>{
  const f=m[side],thigh=j['thigh.'+side],knee=j['knee.'+side],shoe=j['foot.'+side]
  const lead=rising?side===(m.yaw>first?'L':'R'):f.settleAt<.1
  return {side,s:side==='L'?1:-1,thigh,reach:knee.position.length()+shoe.position.length()-.001,
   chain:new Chain(j.pelvis.parent!,thigh,knee,shoe),offset:lead?0:1,
   start:(rising?f.sole:f.start).clone(),pitch:rising?f.pitch:f.startPitch,angle:first+(rising?f.heading:f.startYaw)}
 })
 return {heading,legs,stop:m.stopTime,first,last:m.yaw,travel:m.yaw-heading,handoff:Infinity,skip:0,
  poseYaw:m.yaw-m.yawOffset,rising,started:rising?m.time-m.elapsed:m.stopTime}
}
const turns=new WeakMap<Person,ReturnType<typeof begin>>()

// A route-end pause turns the heading without moving the capsule. Transfer
// weight before rotating the hips. Each landing faces the middle of its
// support interval and stays on that patch until the opposite foot lands.
export function turnResident(a:Person,browse:boolean,ground?:GroundSample,riseFrom?:number,remaining=0){
 const m=a.motion
 let turn=turns.get(a)
 // A fall can interrupt an existing route-end pause. Both feet are back
 // in stance, so turn from the recovered heading, not the old walking stop.
 // Reserve enough of the existing pause for the largest turn. A short
 // pause must hand the planted feet straight to the first walking stride.
 if(browse&&riseFrom!==undefined&&m.elapsed&&remaining>=riseSteps(Math.PI)*beat&&
    Math.abs(wrap(m.yaw-riseFrom))>.073){
  turn=begin(a,riseFrom);turns.set(a,turn)
 }
 let age=m.time-(turn?.started??m.stopTime)
 if(turn&&m.time-turn.handoff>beat&&age>=.318){turns.delete(a);return}
 if(!m.standing||age>=6*beat+(turn?.skip??0)||age<0||m.stopTurn){
  turns.delete(a)
  return
 }
 if(!turn||turn.stop!==m.stopTime){
  if(!browse||age>m.elapsed+1e-6||!m.elapsed)return
  turn=begin(a);turns.set(a,turn)
 }
 const owner=m.yaw-m.yawOffset
 // An interruption can arrive halfway through a swing. Land the current
 // step in the last sampled frame, then let the encounter direct the body.
 if(!Number.isFinite(turn.handoff)){
  turn.travel+=wrap(m.yaw-turn.last);turn.last=m.yaw;turn.poseYaw=owner
  if(!browse){
   turn.handoff=m.time
   turn.skip=Math.max(0,m.elapsed-1/60)
  }
 }
 age-=turn.skip
 const {travel,heading,legs,poseYaw:yaw,rising}=turn
 const steps=rising?riseSteps(travel):6
 if(age>=steps*beat){turns.delete(a);return}
 const facing=(at:number)=>{
  const arc=rate*Math.max(0,at-(rising?0:delay))
  return heading+clamp(travel,-arc,arc)-yaw
 }
 const release=smooth(0,beat,m.time-turn.handoff)
 const lag=facing(age)*(1-release),phase=age/beat,step=Math.floor(phase),t=phase-step
 const wave=Math.sin(Math.PI*t),shift=wave*wave*(1-release)
 const hips=a.joints.pelvis,scale=m.scale,c=Math.cos(owner),s=Math.sin(owner)
 const lead=legs[0].offset===step%2?1:-1
 hips.position.x-=lead*.015*shift
 hips.position.y-=.014*(1-release)*smooth(0,.8,phase)*(1-smooth(steps-.8,steps,phase))
 q.setFromAxisAngle(up,lag-m.yawOffset)
 hips.position.applyQuaternion(q);hips.quaternion.premultiply(q)
 a.joints.spine.rotation.y-=.3*lag
 for(const leg of legs){
  const f=m[leg.side],sign=leg.s,i=step-((step-leg.offset)&1)
  const moving=i===step,k=moving?smooth(.09,.91,t):1
  const first=i<2,from=first?turn.first-yaw:facing((i-.5)*beat)
  const to=facing((i+1.5)*beat),u=first?leg.start.x:sign*.108,v=first?leg.start.z:sign*.064
  const x=u*Math.cos(from)+v*Math.sin(from),z=v*Math.cos(from)-u*Math.sin(from)
  const endX=sign*(.108*Math.cos(to)+.064*Math.sin(to))
  const endZ=sign*(.064*Math.cos(to)-.108*Math.sin(to))
  const blend=i<0?0:k
  const px=mix(mix(x,endX,blend),sign*.108,release),pz=mix(mix(z,endZ,blend),sign*.064,release)
  const wx=m.root.x+c*px*scale.x+s*pz*scale.z,wz=m.root.z-s*px*scale.x+c*pz*scale.z
  const level=ground?.(wx,wz)??m.root.y,h=clamp((level-m.root.y)/scale.y,-.275,.275)
  const initial=first?(1-blend)*(1-release):0
  const lift=leg.start.y*initial+(moving?(1-release)*wave*(first?.052:.038*smooth(0,.35,Math.abs(to-from))):0)
  const angle=first?leg.angle-yaw:from+sign*.073
  f.heading=mix(wrap(angle+wrap(to+sign*.073-angle)*blend),sign*.073,release)
  f.pitch=leg.pitch*initial;f.sole.set(px,h+lift,pz)
  f.orientation.setFromUnitVectors(up,f.normal).multiply(q.setFromEuler(angles.set(f.pitch,f.heading,0,'YXZ')))
  f.ankle.set(0,.092,0).applyQuaternion(f.orientation).add(f.sole)
  f.planted=f.locked=lift<.001
  f.previous.set(wx,m.root.y+f.sole.y*scale.y,wz)
  f.previousYaw=owner+f.heading;f.previousPitch=f.pitch;f.previousLift=lift
  if(f.planted){f.anchor.copy(f.previous);f.anchorYaw=f.previousYaw}
  const base=pole.copy(leg.thigh.position).applyQuaternion(hips.quaternion)
  const sq=(f.ankle.x-hips.position.x-base.x)**2+(f.ankle.z-hips.position.z-base.z)**2
  hips.position.y=Math.min(hips.position.y,f.ankle.y-base.y+Math.sqrt(Math.max(.001,leg.reach**2-sq)))
 }
 for(const leg of legs){
  const f=m[leg.side],angle=lag+.023*leg.s
  leg.chain.solve(f.ankle,f.orientation,pole.set(Math.sin(angle),0,Math.cos(angle)))
 }
}

// StreetLife samples distant skeletons at 12 or 24 Hz, but the capsule
// can rotate between those samples. Keep the last rendered pose and its
// shadow in world space until the next full pose replaces it.
export function holdResidentTurn(a:Person){
 if(!turns.has(a))return
 const m=a.motion,offset=wrap(m.yaw-a.root.rotation.y),delta=wrap(offset-m.yawOffset)
 if(Math.abs(delta)<1e-9)return
 q.setFromAxisAngle(up,delta)
 const hip=a.joints.pelvis
 hip.position.applyQuaternion(q);hip.quaternion.premultiply(q)
 m.yawOffset=offset
}

// An early guard can blend an older pelvis yaw with a new arm pose. Keep
// the encounter's ankle contacts, and bend each knee towards the drawn hips.
export function finishResidentTurn(a:Person){
 const turn=turns.get(a)
 if(!turn||!Number.isFinite(turn.handoff)||a.motion.time-turn.handoff>.24)return
 pole.set(0,0,1).applyQuaternion(a.joints.pelvis.quaternion)
 const yaw=Math.atan2(pole.x,pole.z)
 for(const {chain,s} of turn.legs){
  chain.capture()
  const angle=yaw+s*.045
  chain.solve(chain.point,chain.rotation,pole.set(Math.sin(angle),0,Math.cos(angle)))
 }
}

// A distant walker's root may have moved between two skeleton solves.
// Transfer its last drawn sole positions into the contact, before the
// caller moves the root. Never change the route, target or combat heading.
export function faceResident(a:Person,goal:number,time:number,hit:boolean,start?:number){
 const m=a.motion,root=a.root,dt=time-m.time
 if(hit&&m.moving&&start===undefined&&dt>0&&dt<.3){
  start=time-Math.min(1/60,dt)
  if(dt>1/60+.00001){
   const delta=wrap(root.rotation.y-m.yaw+m.yawOffset)
   const c=Math.cos(delta),s=Math.sin(delta)
   for(const f of [m.L,m.R]){
    const x=f.previous.x-m.root.x,z=f.previous.z-m.root.z
    f.previous.x=root.position.x+x*c+z*s
    f.previous.z=root.position.z+z*c-x*s
    f.previousYaw+=delta
   }
   m.yaw+=delta
   // The previous draw still displayed the old swing. On changing detail,
   // transfer that visible sample through one tick of braking, not a whole
   // interval of distant animation, before the first close reaction.
   m.time=start
  }
  root.rotation.y=m.yaw
 }
 if(start===undefined||!(dt>=0&&dt<.3)){
  root.rotation.y=goal
  return
 }
 // Leave the loaded leg facing down the pavement until the other shoe
 // catches the body, then follow the turn with the normal stride limit.
 const age=time-start,delta=wrap(goal-root.rotation.y)
 const limit=age<=4/60+.00001?Math.min(1/60,dt)*1.4:dt*10.2
 root.rotation.y+=clamp(delta,-limit,limit)
 if(age<4/60||Math.abs(delta)>limit)return start
}
