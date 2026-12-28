import {Vector3} from 'three'
import {replyTake} from './reply-take.ts'
import {moves,type Motion,type EncounterPose,type StrikeContact} from '../life/encounters-pose.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import {clamp,mix,rotate,smooth,type Arm,type Body,type Chain} from './encounter-pose-ik.ts'

type Cue=StrikeContact&{reply:true;ready:boolean;velocity:number;plant:number;level:number;depth:number;lateral:number;obstacle?:number}
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
function cue(c?:StrikeContact):Cue|undefined{
 if(c&&'reply' in c&&c.reply===true)return c as Cue
}

// Simulation metres. The same contact sampled here is retained through recoil.
// Only turn within the original attack cone. A miss cannot bend round a corner.
export function replyContact(physics:Pick<Physics,'sight'>,n:Vec3,p:Vec3&{yaw:number},m:Motion,
    defending:EncounterPose|undefined,heroScale?:number,heading?:number):Cue{
 const x=p.x-n.x,z=p.z-n.z,d=Math.hypot(x,z),rise=p.y-n.y
 const yaw=d>.08&&x*Math.sin(m.yaw)+z*Math.cos(m.yaw)>=.52*d?Math.atan2(x,z):m.yaw
 const target=defending?.yaw??p.yaw,face=angle(target-yaw-Math.PI)
 const guard=defending?.action==='guard'&&defending.stage==='active'&&Math.cos(face)>=.32
 const size=clamp(heroScale??1,.86,1.12)
 // A legal two-tick block starts before both forearms have risen.
 // Catch the upper arm while it folds, then the nearer raised forearm.
 const guardAge=(defending?.phase??0)*(moves.guard[0]+moves.guard[1])+Math.max(0,moves.reply[0]-m.age)
 const lifting=guardAge<4.8,other=Math.sin(face)>.31
 const height=(guard?(lifting?1.315:other?1.386:1.408):1.338)*size+rise
 const level=clamp(height,1.06,1.643)
 const side=guard?(other?-.145:.145)*size:.062*size
 const front=(guard?(lifting?.066:other?.301:.359):.072-.009*Math.abs(Math.sin(face)))*size
 const lateral=guard?-side*Math.cos(face)-front*Math.sin(face):-side
 const depth=guard?front*Math.cos(face)-side*Math.sin(face):front
 const prior=cue(m.contact)
 // Finish the full stride at the first landing. Once planted, neither
 // a retreat nor a last-second guard is allowed to drag the ankles.
 // A 30 Hz render may feed the same position to two physics ticks.
 const velocity=mix(prior?.velocity??0,d-(prior?.gap??d),.32)
 const plant=m.age>=11&&prior?prior.plant:d+clamp(velocity*3,-.044,.064)
 // The step can adjust during windup. Late arrivals outside the support
 // stance or above/below the arm arc must miss, even inside the old cone.
 const gap=clamp(d,plant-.27,plant+.20)
 const ready=gap===d&&Math.abs(height-level)<(guard?.12:.19)&&
   (heading===undefined||Math.abs(angle(heading-yaw))<=.19)
 const result:Cue={reply:true,ready,velocity,plant,gap,rise,yaw,engaged:guard,depth,lateral,level}
 // Keep the last reachable aim on an abrupt miss. Chasing a target
 // beyond the step would pull both feet out from under the pelvis.
 if(!ready&&prior&&m.age>=11){
  result.gap=prior.gap;result.level=prior.level
  result.depth=prior.depth;result.lateral=prior.lateral
 }
 const u=Math.sin(yaw),v=Math.cos(yaw)
 // The old centre ray misses a low barrier or a rail at glove height.
 // Sweep the likely hand corridor and approaching knee separately.
 let room=d
 function ray(offset:number,height:number){
   const a={x:n.x+offset*v,y:n.y+height,z:n.z-offset*u}
   const b={x:a.x+u*d,y:a.y,z:a.z+v*d}
   room=Math.min(room,physics.sight(a,b))
 }
 for(const h of [level-.051,level,level+.051])for(const off of [lateral-.054,lateral,lateral+.054])ray(off,h)
 for(const side of [-.1,.1]){ray(side,.27);ray(side,.73)}
 if(room+.004<d||prior?.obstacle!==undefined){
  result.obstacle=Math.max(0,Math.min(prior?.obstacle??Infinity,room))
  result.ready=false
 }
 return result
}

export function setReplyPose(p:EncounterPose,m:Motion){
 const c=cue(m.contact)
 if(!c)return
 p.yaw=c.yaw;p.contact=c
 if(c.obstacle!==undefined)p.obstacle=c.obstacle
}

type Limbs=readonly {arm:Arm;leg:Chain;s:number}[]
export function createReplyMotion(actor:Body,limbs:Limbs){
 const j=actor.joints,hip=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
 const scale=new Vector3(),goal=new Vector3()
 const result={side:-1,pitch:0,advance:0,lift:0,plant:0,raise:0}
 const lead=limbs.find(l=>l.s<0)!.arm
 const lift=(v:number)=>Math.sqrt(Math.max(0,Math.sin(Math.PI*v)))
 function strike(p:EncounterPose){
  const c=cue(p.contact)
  if(!c)return
  hip.parent!.getWorldScale(scale)
  const t=p.stagePhase,prep=p.stage==='windup',active=p.stage==='active'
  const coil=prep?smooth(0,.29,t)*(1-smooth(.3,.72,t)):0
  const drive=prep?smooth(.17,.93,t):active?1:1-smooth(.015,.72,t)
  const turn=prep?smooth(.35,.96,t):active?1:1-smooth(.02,.69,t)
  const extend=prep?smooth(.535,1,t):active?1-.082*smooth(.03,1,t):.918*(1-smooth(0,.49,t))
  const body=prep?smooth(.018,.944,t):active?1:1-smooth(.035,.975,t)
  const limit=c.obstacle===undefined?Infinity:Math.max(.056,(c.obstacle-.078)/scale.z)
  const reach=Math.min(limit,clamp((c.gap-c.depth)/scale.z,.281,1.765))
  const level=clamp(c.level/scale.y,1.015,1.771)
  const lateral=clamp(c.lateral/scale.x,-.37,.30)
  const squat=Math.max(0,level-1.37)
  const aim=Math.min(limit,(c.gap-.096)/scale.z)
  const travel=clamp(aim-.784+squat*.37,0,1.053)
  const plant=clamp(Math.min(limit,(c.plant-.096)/scale.z)-.784,0,.98)
  const stride=clamp((plant-.081)*1.07,0,.918)
  const support=Math.max(0,plant-.222)
  // A turning pedestrian may still be gathering the right shoe from
  // recoil. Start the left step after it lands and share the remaining
  // windup between both steps. Contact and the source clip keep their clock.
  const supportIn=actor.motion?.rightSupportIn??-Infinity
  const start=clamp(t+supportIn*60/moves.reply[0],.07,.504)
  const transfer=.504+(start-.07)*.5
  const front=prep?smooth(start,transfer,t):active?1:1-smooth(.49,.969,t)
  const back=prep?smooth(transfer,.943,t):active?1:1-smooth(.043,.49,t)
  result.advance=stride*front;result.lift=Math.min(.086,stride*.39)*lift(front)
  result.raise=Math.min(.068,support*.39)*lift(back);result.plant=support*back
  // Start by loading the right hip. Once the forward sole lands, close
  // with the trailing foot. Reverse that order only after the fist folds.
  hip.position.x+=-.037*coil+.031*drive+.026*lift(back)
  hip.position.z+=travel*(.57*body+.215*(front+back))-.021*coil
  hip.position.y-=.046+.028*coil+.028*drive
  rotate(hip,0,.212*drive-.171*coil,0)
  rotate(spine,.079+.151*drive+.04*coil,.174*turn-.15*coil,.043*drive-.051*coil)
  rotate(chest,.065+.061*turn,.43*turn-.19*coil,.05*turn)
  rotate(head,-.109-.09*drive,-.694*turn+.38*coil,-.077*turn)
  const take=replyTake(p)
  take.trunk(chest,head,.816*turn-.511*coil)
  // Knee flexion follows the widest point of the split stance. Preserve
  // both femur and shin lengths rather than dragging a planted ankle.
  for(const {leg,s} of limbs){
   const dz=hip.position.z-.097*s*Math.sin(.212*drive-.171*coil)-leg.point.z-(s>0?result.advance:result.plant)
   const toe=leg.point.y+(s>0?result.lift:result.raise)
   hip.position.y=Math.min(hip.position.y,toe+.02+Math.sqrt(Math.max(.23,.808**2-dz*dz)))
  }
  lead.chain.capture()
  const shoulder=lead.chain.start
  // A small reserve in the elbow leaves a bend even for slight builds.
  const dz=.08+Math.sqrt(Math.max(.025,.548**2-(shoulder.x-lateral)**2-(shoulder.y-level)**2))
  hip.position.z+=clamp(reach-shoulder.z-dz,0,.145)*extend
  for(const {s,arm} of limbs){
   if(s<0){
    goal.set(mix(-.145-.042*coil,lateral,extend),mix(1.423-.038*coil,level,extend),
       Math.min(limit,mix(.307+hip.position.z-.06*coil,reach,extend)))
    const elbow=take.fist(goal,lateral,level,hip.position.z,reach)
    goal.z=Math.min(goal.z,limit)
    arm.reach(goal,mix(1.196,.029,extend),.991,.439+.183*coil,.181+.34*extend,undefined,elbow)
   }else{
    goal.set(.143+.049*drive,1.446-.043*drive,Math.min(limit,.301+hip.position.z+.083*turn))
    take.guard(goal,hip.position.z)
    goal.z=Math.min(goal.z,limit)
    arm.reach(goal,1.17,.976,.42,-.172)
   }
  }
  return result
 }
 return strike
}
