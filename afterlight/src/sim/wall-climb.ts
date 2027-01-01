import {clamp} from '../world/types.ts'

type Body={x:number;y:number;z:number;yaw:number;speed:number}
type Spot={x:number;y:number;z:number}
/** Lowest and highest edge worth climbing, above the shoes. Lower ones are jumped or vaulted. */
export const lowest=.55,highest=2.5
/** Finger tips above the shoes with the arms stretched. */
const stretch=1.8,begin=.1
const smooth=(t:number)=>t*t*(3-2*t)

/** Up a wall that arms can reach: jump to the edge, hang, pull the chest over and stand. */
export class WallClimb{
  /** Share done, or undefined with both feet on the ground. */
  rise?:number
  ledge=0
  private from:Spot={x:0,y:0,z:0}
  private to:Spot={x:0,y:0,z:0}
  private face={x:0,z:0}
  private time=1.5
  start(p:Body,yaw:number,top:Spot&{near?:number}){
    this.from={x:p.x,y:p.y,z:p.z};this.to=top;this.ledge=top.y-p.y;this.rise=begin;p.yaw=yaw
    // From a stride away the jump carries the body up against the wall.
    const on=Math.max(0,(top.near??0)-.4);this.face={x:p.x+Math.sin(yaw)*on,z:p.z+Math.cos(yaw)*on}
    // A chest-high wall takes less time than one above the head.
    this.time=.95+.33*clamp(this.ledge,0,highest)
  }
  reset(){this.rise=undefined}
  /** Moves the body. True once it stands on top. */
  step(p:Body,dt:number){
    if(this.rise===undefined)return false
    const u=this.rise=Math.min(1,this.rise+dt*(1-begin)/this.time)
    const {from,to}=this,kick=smooth(clamp((u-begin)/.14,0,1)),pull=smooth(clamp((u-.25)/.33,0,1)),over=smooth(clamp((u-.36)/.28,0,1))
    const hang=Math.max(from.y,to.y-stretch)
    p.y=from.y+(hang-from.y)*kick+(to.y-hang)*pull
    const fx=from.x+(this.face.x-from.x)*kick,fz=from.z+(this.face.z-from.z)*kick;p.x=fx+(to.x-fx)*over;p.z=fz+(to.z-fz)*over;p.speed=0
    if(u<1)return false
    this.rise=undefined;return true
  }
}
