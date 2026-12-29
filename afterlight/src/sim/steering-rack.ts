import {axleTyres,saloon,type AxleBody,type Shaft} from './axle-dynamics.ts'
import type {DriverInput,Motor} from './motor.ts'
import type {Physics} from './physics.ts'
import {separation} from './parking-impact.ts'
import {stickSteering} from './stick-steering.ts'
import {approach} from './walk.ts'
import {clamp} from '../world/types.ts'

const {mass,inertia}=saloon

/** At low speed the rear axle describes a circle. Compare a short reverse
 * arc with backing straight. A wall that vetoes the arc must not keep the
 * front tyres scrubbing away all the starting torque. Neither probe moves
 * a body. Rapier and traffic still have the final say on each actual step. */
export function reverseClearance(m:Motor,b:AxleBody,world:Physics,angle:number,h:number){
  if(!angle)return 0
  const reach=Math.hypot(m.width,m.length)/2+.9
  const s=Math.sin(m.yaw),c=Math.cos(m.yaw)
  const distance=-Math.max(.3,-b.u*.15),k=Math.tan(angle)/b.base
  const yaw=distance*k,half=Math.sin(yaw/2)
  const side=2*half*half/k-b.rear*Math.sin(yaw),along=Math.sin(yaw)/k+2*b.rear*half*half
  const straight={x:m.x+s*distance,z:m.z+c*distance,width:m.width,depth:m.length,yaw:m.yaw}
  const arc={x:m.x+s*along+c*side,z:m.z+c*along-s*side,width:m.width,depth:m.length,yaw:m.yaw+yaw}
  let fraction=1
  world.visitSolids({x:m.x,y:m.y+.77,z:m.z},{x:reach,y:.64,z:reach},box=>{
    const base=box.base??0
    if(base>=m.y+1.41||base+(box.height??32)<=m.y+.13)return
    const gap=separation(arc,box)
    if(gap>=.025)return
    const free=separation(straight,box)
    if(free>gap+.00001)fraction=Math.min(fraction,clamp((free-.025)/(free-gap),0,1))
  })
  // Do not snap from full lock to straight on the first reverse tick.
  return fraction===1?angle:approach(b.steer,Math.atan(Math.tan(angle)*fraction),.59*h/.095)
}

// Approximate the lateral room remaining on each axle under power or
// braking. Use static weight only on first attachment, before the springs
// have reported their first four loads.
function capacity(b:AxleBody,shaft:Shaft,mu:number,front:boolean){
  const i=front?0:2
  const share=(front?-b.rear:b.front)/b.base
  const load=b.loadFront===null?mass*9.81*share:b.loads[i]+b.loads[i+1]
  const limit=load*mu
  const tyre=axleTyres[front?0:1]
  const along=(shaft.torque-shaft.coast)*.5-(shaft.braking?tyre.brake:0)
  const reserve=shaft.braking?tyre.brakeReserve:tyre.powerReserve
  return Math.max(limit*reserve,Math.sqrt(Math.max(0,limit*limit-along*along)))
}

/** Turn the driver's requested curvature into a yaw-rate target and solve
 * for the front tyre slip that supplies the missing turning moment. Only
 * the road wheel angle changes. The ordinary tyre forces still accelerate
 * and turn the car, subject to the existing friction circles and sweeps. */
export function rackSteering(b:AxleBody,max:number,cmd:DriverInput,h:number,mu:number,shaft:Shaft){
  const right=cmd.right??0
  const {u,base,steer}=b
  const mechanical=stickSteering('car',base,max,u,steer,right,h)
  if(u<1.6||shaft.handbrake||b.sprung?.lever)return mechanical
  const level=clamp((Math.abs(right)-.06)/.94,0,1)
  if(!level&&(!steer||b.normalImpulse||b.contact?.diagnostics.phase!=='free'))return mechanical
  // The low-speed solver relaxes slip towards rolling geometry. Preserve
  // mechanical lock and digital parking manoeuvres in this range.
  const road=clamp((u-3.6)/2.5,0,1)
  const trim=cmd.stick===false?0:clamp((1-level)*2,0,1)*clamp((u-1.6)/.9,0,1)
  const blend=Math.max(road,trim)
  if(!blend)return mechanical
  const front=capacity(b,shaft,mu,true),rear=capacity(b,shaft,mu,false)
  const lateral=.93*Math.min(front/(-b.rear),rear/b.front)*base/mass
  const rate=Math.min(u*Math.tan(max)/base,.815,lateral/u)
  const input=-Math.sign(right)*level*(.39+.61*level),desired=input*rate
  const limit=Math.atan(base*rate/u)
  const rearSlip=Math.atan2(b.v+b.r*b.rear,u)
  const rearForce=rear>0?-rear*Math.tanh(axleTyres[1].stiffness*rearSlip/rear):0
  const returning=desired*b.r<0||Math.abs(desired)<Math.abs(b.r)
  const effort=inertia*(desired-b.r)/(returning?.065:.128)
  const fy=(effort-rearForce*b.rear)/b.front
  let goal=front===0?0:Math.atan2(b.v+b.r*b.front,u)+front/axleTyres[0].stiffness*Math.atanh(clamp(fy/front,-.94,.94))
  goal=goal*road+input*limit*(1-road)
  if(!level){
    const correction=.5*Math.abs(b.r)*base/u
    goal=Math.abs(b.r)<.018||b.r*goal>=0?0:clamp(goal,-correction,correction)
  }
  goal=clamp(goal,-limit,limit)
  const unwinding=steer*goal<0||Math.abs(goal)<Math.abs(steer)
  const response=1-Math.exp(-h/(unwinding?.018+.004*road:.067-.033*road))
  const target=Math.abs(goal-steer)<.001?goal:steer+(goal-steer)*response
  const speed=unwinding?Math.max(limit,Math.abs(steer))/.078:limit*3.2+Math.abs(steer)*5.6
  const next=approach(steer,target,speed*h)
  return mechanical+blend*(next-mechanical)
}
