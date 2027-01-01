import type {Road} from '../world/types.ts'
import {projectToSegment} from '../world/types.ts'
import {street} from './touge-drive.ts'
import {clamp} from '../world/types.ts'

/** How a thumb on glass steers. How far it is pushed says how tight the bend
 * should be at this speed, instead of how far the front wheels turn: those
 * reach the limit of the tyres within the first third of the throw. With the
 * thumb at rest the car runs true along the street it is in. */
type Car={x:number;z:number;yaw:number;speed:number}
export type Assisted={right:number;forward:number;assist:true;brake?:true}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
/** Widest angle of the front wheels at a speed. */
export const lockAt=(u:number)=>street.lock+(street.lockFast-street.lock)*clamp(Math.abs(u)/street.span,0,1)
/** Small pushes are lane corrections: half a throw asks for a good quarter of the bend. */
const shape=(x:number)=>{const t=clamp((Math.abs(x)-.08)/.92,0,1);return Math.sign(x)*t*(.36+.64*t)}
/** A full throw winds on over this many seconds and lets go in half of it. */
const wind=.26

/** The street a car is in, seen a little ahead: its direction there, and how
 * far the car would stand from the middle. Nothing at a crossing that leads
 * nowhere straight on, so the car never picks a turning for the driver. */
export function streetAhead(car:Car,roads:readonly Road[]){
  const d=clamp(car.speed*.75,5,20),x=car.x+Math.sin(car.yaw)*d,z=car.z+Math.cos(car.yaw)*d
  let best:{yaw:number;side:number;half:number}|undefined,score=Infinity
  for(const road of roads){
    const half=road.width/2
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1]!,b=road.points[i]!
      if(Math.min(a[0],b[0])>x+half+2||Math.max(a[0],b[0])<x-half-2||Math.min(a[1],b[1])>z+half+2||Math.max(a[1],b[1])<z-half-2)continue
      const p=projectToSegment(x,z,a,b)
      if(p.distance>half+2)continue
      let yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
      if(Math.cos(yaw-car.yaw)<0)yaw+=Math.PI
      const turn=Math.abs(wrap(yaw-car.yaw))
      if(turn>.6)continue
      const rank=turn*4+p.distance/half
      if(rank<score){score=rank;best={yaw,side:(x-p.x)*Math.cos(yaw)-(z-p.z)*Math.sin(yaw),half}}
    }
  }
  return best
}

export class DriveAssist{
  private seen?:ReturnType<typeof streetAhead>
  private wait=0
  private hold=0
  /** The bend asked for, after the jitter of a thumb is taken out. */
  private ask=0
  reset(){this.seen=undefined;this.wait=this.hold=this.ask=0}
  /** right and forward as the thumb gives them; base is the wheelbase. */
  steer(car:Car&{kind?:string},right:number,forward:number,roads:readonly Road[],base:number,dt:number,thumb:boolean,coasting=false):Assisted{
    const v=Math.abs(car.speed),u=clamp(right,-1,1),keys=Math.abs(u)===1&&!thumb
    // Keys are all or nothing, so they wind on over a third of a second.
    this.hold=!keys||!u||this.hold*u<0?u:clamp(this.hold+Math.sign(u)*dt*3.2,-Math.abs(u),Math.abs(u))
    const want=shape(this.hold),easing=want*this.ask<0||Math.abs(want)<Math.abs(this.ask)
    this.ask+=clamp(want-this.ask,-dt/wind*(easing?2:1),dt/wind*(easing?2:1))
    const ask=this.ask
    if(car.speed<2.4)return {right:clamp(u*(.3+.7*Math.abs(u)),-1,1),forward:this.drive(u,forward,v,thumb&&!coasting&&car.speed>=0),assist:true}
    const cap=Math.min(.88,street.lateral*.74/v)
    let rate=-ask*cap
    this.wait-=dt
    if(this.wait<=0){this.wait=.1;this.seen=streetAhead(car,roads)}
    const way=this.seen,free=1-smooth(.08,.5,Math.abs(u))
    if(way&&free){
      // Square up to the street, and off its edge before the kerb gets there.
      const room=Math.max(.4,way.half-1.35),over=Math.abs(way.side)>room?(Math.abs(way.side)-room)*Math.sign(way.side):0
      const aim=wrap(way.yaw-car.yaw)-clamp(over*.09,-.16,.16)
      rate+=free*clamp(aim*1.9,-.42,.42)
    }
    let turn=Math.atan(base*rate/v)/lockAt(v)
    if(car.kind&&car.kind!=='car'){
      // The older steering squares the throw of the stick itself.
      const y=clamp(Math.abs(rate)/Math.min(1.16,12/v),0,1)
      turn=Math.sign(rate)*(.06+.94*(Math.sqrt(.2025+2.2*y)-.45)/1.1)*(y>.002?1:0)
    }
    // Too fast for the bend that is asked for: brake into it, as a driver would.
    const late=thumb&&Math.abs(u)>.8&&v>17
    return {right:clamp(-turn,-1,1),forward:this.drive(u,forward,v,thumb&&!coasting),assist:true,...late?{brake:true as const}:{}}
  }
  /** A thumb pushed to the side is still asking to go. Full lock at speed lifts off by itself. */
  private drive(u:number,forward:number,v:number,thumb:boolean){
    let go=forward
    if(thumb&&forward>=0&&Math.abs(u)>.25)go=Math.max(go,Math.min(1,Math.hypot(u,forward))*.72)
    return go>0?go*(1-.85*smooth(.6,1,Math.abs(u))*smooth(11,17,v)):go
  }
}
