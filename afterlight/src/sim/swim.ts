import {clamp} from '../world/types.ts'
import {wrap} from './walk.ts'

export type Floor={kind:'road'|'land'|'sea';y:number}
export type SwimInput={yaw:number;forward:number;right:number;fast?:boolean;up?:boolean}
type Body={x:number;y:number;z:number;yaw:number;speed:number}
type World={floor(x:number,z:number):Floor;clear(x:number,y:number,z:number):boolean
  slide(at:{x:number;y:number;z:number},dx:number,dz:number):{x:number;z:number}}
/** Shoes hang this far below the surface. */
export const draught=1.25
/** Highest quay that wet hands can reach from the water. */
const reach=2.3
export const climbTime=1.9
/** Wet fingers over the edge, arms stretched: this far above the shoes. */
const stretch=1.8

/** Somebody in the water: falling in, swimming, treading water and getting out.
 * Distances are metres and it never leaves a body inside a wall. */
export class Swimmer{
  state:'dry'|'fall'|'swim'|'climb'='dry'
  level=0
  /** Share of a climb done. */
  rise=0
  /** Strokes swum, in cycles, and how hard: 0 treads water, 1 swims, 2 races. */
  stroke=0
  effort=0
  /** Just went under, at this speed. Taken by whoever draws the splash. */
  splash=0
  ledge=0
  private vx=0;private vz=0
  private shove=0
  private from={x:0,y:0,z:0}
  private to={x:0,y:0,z:0}
  get wet(){return this.state==='swim'||this.state==='climb'}
  reset(){this.state='dry';this.vx=this.vz=this.shove=this.effort=this.rise=this.splash=0}
  fall(level:number){this.state='fall';this.level=level}
  /** In up to the chest: from here the water carries. */
  enter(p:Body,level:number,down=0){
    this.state='swim';this.level=level;this.shove=this.rise=0;this.effort=0
    this.splash=Math.max(.6,down)
    const v=Math.min(1.6,p.speed);this.vx=Math.sin(p.yaw)*v;this.vz=Math.cos(p.yaw)*v
    this.sunk=clamp(down*.07,0,.5)
  }
  /** Deeper than floating for a moment after a fall. */
  private sunk=0
  step(p:Body,input:SwimInput,world:World,dt:number){
    if(this.state==='climb'){
      this.rise=Math.min(1,this.rise+dt/climbTime)
      // Kick up and catch the edge, hang for a beat, pull the chest over it, then step on.
      const u=this.rise,kick=smooth(clamp(u/.2,0,1)),pull=smooth(clamp((u-.25)/.33,0,1)),over=smooth(clamp((u-.36)/.28,0,1))
      const hang=Math.max(this.from.y,this.to.y-stretch),back=.34*kick*(1-over)
      p.y=this.from.y+(hang-this.from.y)*kick+(this.to.y-hang)*pull
      p.x=this.from.x+(this.to.x-this.from.x)*over-Math.sin(p.yaw)*back;p.z=this.from.z+(this.to.z-this.from.z)*over-Math.cos(p.yaw)*back
      p.speed=0
      if(u>=1){p.x=this.to.x;p.y=this.to.y;p.z=this.to.z;this.state='dry'}
      return
    }
    const s=Math.sin(input.yaw),c=Math.cos(input.yaw),hard=Math.hypot(input.forward,input.right),push=hard<.09?0:Math.min(1,hard)
    const wx=push?(input.forward*s-input.right*c)/hard:0,wz=push?(input.forward*c+input.right*s)/hard:0
    const top=push*(input.fast?2.35:1.35)
    // Water gives way slowly: a swimmer gathers and loses speed over a second.
    const k=1-Math.exp(-dt*(push?1.9:1.3))
    if(push)p.yaw+=clamp(wrap(Math.atan2(wx,wz)-p.yaw)*(1-Math.exp(-4*dt)),-2.8*dt,2.8*dt)
    const along=Math.max(.15,Math.cos(Math.atan2(wx,wz)-p.yaw))
    this.vx+=(Math.sin(p.yaw)*top*along-this.vx)*k;this.vz+=(Math.cos(p.yaw)*top*along-this.vz)*k
    const move=world.slide(p,this.vx*dt,this.vz*dt)
    let nx=p.x+move.x,nz=p.z+move.z
    const land=world.floor(nx,nz)
    if(land.kind!=='sea'){
      if(push>.3||input.up)this.shove+=dt
      if((this.shove>.22||input.up)&&this.climb(p,wx||Math.sin(p.yaw),wz||Math.cos(p.yaw),world))return
      // Along the wall, by whichever axis is open.
      if(world.floor(nx,p.z).kind==='sea')nz=p.z
      else if(world.floor(p.x,nz).kind==='sea')nx=p.x
      else{nx=p.x;nz=p.z}
      const held=1-Math.exp(-6*dt);this.vx+=((nx-p.x)/dt-this.vx)*held;this.vz+=((nz-p.z)/dt-this.vz)*held
    }else this.shove=Math.max(0,this.shove-dt)
    if(input.up&&this.near(p,world))return
    const ox=p.x,oz=p.z
    p.x=nx;p.z=nz;p.speed=Math.hypot(nx-ox,nz-oz)/dt
    this.sunk*=Math.exp(-2.4*dt)
    p.y=this.level-draught-this.sunk
    const want=p.speed<.3?0:input.fast&&push>.5?2:1
    this.effort+=clamp(want-this.effort,-1.9*dt,1.9*dt)
    this.stroke+=dt*(this.effort<1?.42+.14*this.effort:.56+.02*(this.effort-1))
  }
  /** The jump button finds a way out at the swimmer's elbow. */
  private near(p:Body,world:World){
    for(const turn of [0,.6,-.6,1.2,-1.2,1.9,-1.9,3.1]){
      const a=p.yaw+turn
      if(world.floor(p.x+Math.sin(a)*.9,p.z+Math.cos(a)*.9).kind!=='sea'&&this.climb(p,Math.sin(a),Math.cos(a),world))return true
    }
    return false
  }
  private climb(p:Body,dx:number,dz:number,world:World){
    // A railing or a parked van may stand at the edge: look a little to both sides.
    for(const aside of [0,.45,-.45,.9,-.9])for(const on of [.75,1.05,1.4,1.8]){
      const x=p.x+dx*on+dz*aside,z=p.z+dz*on-dx*aside,g=world.floor(x,z)
      if(g.kind==='sea'||g.y-this.level>reach||g.y<this.level-.3||!world.clear(x,g.y+.03,z))continue
      this.from={x:p.x,y:p.y,z:p.z};this.to={x,y:g.y,z};this.ledge=g.y-this.level
      this.state='climb';this.rise=0;this.shove=0;this.vx=this.vz=0
      p.yaw=Math.atan2(dx,dz)
      return true
    }
    return false
  }
}
const smooth=(t:number)=>t*t*(3-2*t)
