import {clamp} from '../world/types.ts'
import {wrap} from './walk.ts'

export type Helm={throttle:number;turn:number}
export const hull={length:6.2,beam:2.1,/** Above the water, where somebody stands. */deck:.32,draught:.35}
type Water={wet(x:number,z:number):boolean;slide?(at:{x:number;y:number;z:number},dx:number,dz:number,yaw:number):{x:number;z:number}}

/** An open launch. It has no brakes and no grip: the bow turns first and the way
 * it carries follows, it climbs over its own wave and it coasts to a stop. */
export class Boat{
  x:number;z:number;yaw:number;level:number
  /** Ahead, and sideways to the left, metres a second. */
  u=0;v=0
  /** Turning, radians a second. */
  r=0
  pitch=0;roll=0;heave=0
  bump=0
  throttle=0
  manned=false
  private clock:number
  constructor(x:number,z:number,yaw:number,level:number){this.x=x;this.z=z;this.yaw=yaw;this.level=level;this.clock=Math.abs(x*3.1+z*1.7)%50}
  get speed(){return Math.hypot(this.u,this.v)*(this.u<0?-1:1)}
  get y(){return this.level+this.heave}
  /** World place of a point on board: to the left, and ahead. */
  on(side:number,ahead:number){const s=Math.sin(this.yaw),c=Math.cos(this.yaw);return {x:this.x+c*side+s*ahead,z:this.z-s*side+c*ahead}}
  step(helm:Helm,water:Water,dt:number){
    this.clock+=dt;this.bump=0
    const t=this.manned?clamp(helm.throttle,-1,1):0,turn=this.manned?clamp(helm.turn,-1,1):0
    this.throttle+=(t-this.throttle)*(1-Math.exp(-dt*3))
    const fast=Math.abs(this.u)
    // Hull drag peaks before the boat rises onto the plane, then eases.
    const hump=1+.9*Math.exp(-(((fast-4.5)/2)**2))
    this.u+=(this.throttle*(this.throttle>0?5.4:2.6)-this.u*(.16*hump+.0095*fast))*dt
    this.v*=Math.exp(-dt*(1.05+.05*fast))
    // The outboard steers with its thrust, the keel with the way on.
    const way=clamp(this.u/5,-1,1),aim=turn*(Math.max(Math.abs(this.throttle)*.42,Math.abs(way))*(this.u<-.4?-1:1))*(1.15-.035*Math.min(fast,16))
    this.r+=(aim-this.r)*(1-Math.exp(-dt*2.6))
    const d=this.r*dt,s0=Math.sin(d),c0=Math.cos(d),u=this.u,v=this.v
    // The body turns under the way it carries.
    this.u=u*c0+v*s0;this.v=v*c0-u*s0
    const yaw=wrap(this.yaw+d),s=Math.sin(yaw),c=Math.cos(yaw)
    let dx=(s*this.u+c*this.v)*dt,dz=(c*this.u-s*this.v)*dt
    if(water.slide&&Math.abs(dx)+Math.abs(dz)>1e-5){const m=water.slide({x:this.x,y:this.level,z:this.z},dx,dz,yaw);const lost=Math.hypot(dx-m.x,dz-m.z)/dt;if(lost>.4){this.bump=lost;this.u*=.5;this.v*=.5};dx=m.x;dz=m.z}
    const fits=(x:number,z:number,a:number)=>{
      const s=Math.sin(a),c=Math.cos(a)
      for(const [side,on] of [[0,.5],[.34,.36],[-.34,.36],[.48,0],[-.48,0],[.44,-.48],[-.44,-.48]] as const)
        if(!water.wet(x+c*side*hull.beam+s*on*hull.length,z-s*side*hull.beam+c*on*hull.length))return false
      return true
    }
    // Pushed against a wall already: anything that leads out of it will do.
    if(!fits(this.x,this.z,this.yaw)){
      let ox=0,oz=0;for(let k=0;k<12;k++){const a=k*Math.PI/6,x=Math.sin(a),z=Math.cos(a);for(const r of [1.5,3,4.5])if(water.wet(this.x+x*r,this.z+z*r)){ox+=x;oz+=z}}
      const l=Math.hypot(ox,oz)||1;this.x+=ox/l*dt*1.3;this.z+=oz/l*dt*1.3;this.yaw=yaw;this.u*=.97;this.v*=.97
    }else if(fits(this.x+dx,this.z+dz,yaw)){this.x+=dx;this.z+=dz;this.yaw=yaw}
    else{
      const way=Math.hypot(dx,dz)/dt
      this.bump=Math.max(this.bump,way)
      // Rub along the wall if one direction is open; otherwise bounce off it.
      if(fits(this.x+dx,this.z,this.yaw)){this.x+=dx;this.cast(dx/dt*.8,0)}
      else if(fits(this.x,this.z+dz,this.yaw)){this.z+=dz;this.cast(0,dz/dt*.8)}
      else{this.u*=-.3;this.v*=-.3}
      if(fits(this.x,this.z,yaw))this.yaw=yaw
      else this.r*=-.2
    }
    const k=1-Math.exp(-dt*3.2),q=this.clock
    const bow=clamp(.012*this.throttle*5+.11*Math.exp(-(((this.u-5)/2.6)**2))*Math.max(0,this.throttle)+.028*clamp(this.u/12,0,1),-.05,.16)
    const chop=Math.sin(q*6.1)*.012*clamp(fast/10,0,1)
    this.pitch+=(-bow+.014*Math.sin(q*1.13)+chop-this.pitch)*k
    this.roll+=(this.r*clamp(fast/7,0,1)*.2+.022*Math.sin(q*.87+1)-this.roll)*k
    this.heave=.035*Math.sin(q*1.31)+.02*Math.sin(q*2.07)+.1*clamp(fast/12,0,1)+Math.abs(chop)
  }
  private cast(x:number,z:number){const s=Math.sin(this.yaw),c=Math.cos(this.yaw);this.u=s*x+c*z;this.v=c*x-s*z}
}
