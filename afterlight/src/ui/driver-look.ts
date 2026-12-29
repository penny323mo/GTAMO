import {clamp} from '../world/types.ts'

const turn=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n))

/** A second thumb moves the view, never the steering. Distances are CSS
 * pixels and output angles are offsets from the current vehicle heading.
 * Only an intentional canvas drag unlocks the view. */
export class DriverLook {
  yaw=0
  pitch=0
  active=false
  private down=false
  private moved=false
  private dx=0
  private dy=0
  private target=0
  private elevation=0
  private car?:number
  private released=0
  private home=0
  private tilt=0
  reset(){
    this.yaw=this.pitch=this.target=this.elevation=this.released=0
    this.down=this.moved=this.active=false
    this.car=undefined
  }
  press(){
    this.down=true;this.moved=false;this.dx=this.dy=0
  }
  drag(x:number,y:number,sensitivity:number){
    if(!this.down)return
    this.dx+=x;this.dy+=y
    if(!this.moved){
      if(Math.hypot(this.dx,this.dy)<9)return
      this.target=this.yaw;this.elevation=this.pitch
      this.active=this.moved=true
    }
    this.target=turn(this.target-this.dx*.00445*sensitivity)
    this.elevation=clamp(this.elevation+this.dy*.0029*sensitivity,-.12,.62)
    this.dx=this.dy=0
  }
  release(){
    this.down=false
    if(!this.moved)return
    this.moved=false;this.released=0
    this.home=this.target;this.tilt=this.elevation
  }
  step(heading:number,dt:number){
    const movement=this.car===undefined?0:turn(heading-this.car)
    this.car=heading
    if(!this.active)return
    if(this.moved){
      this.target=turn(this.target-movement)
      this.yaw=turn(this.yaw-movement)
    }else{
      this.released+=dt
      // Hold the glance before a monotonic, zero-velocity return. Lengthen
      // the return for a rearward look so a full half-turn cannot whip back.
      const u=clamp((this.released-.64)/(.54+Math.abs(this.home)*.23),0,1)
      const k=1-u*u*(3-2*u)
      this.target=this.home*k;this.elevation=this.tilt*k
      if(u===1&&Math.abs(this.yaw)<.02&&Math.abs(this.pitch)<.02){
        this.active=false;this.yaw=this.pitch=0;return
      }
    }
    this.yaw=turn(this.yaw+clamp(turn(this.target-this.yaw),-8.2*dt,8.2*dt))
    this.pitch+=clamp(this.elevation-this.pitch,-2.7*dt,2.7*dt)
  }
}
