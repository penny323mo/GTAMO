import type {PerspectiveCamera} from 'three'
import type {TougeDrive} from '../sim/touge-drive.ts'
import {clamp} from '../world/types.ts'

type Car={yaw:number;speed:number;ride?:{u:number;v:number;r:number}}
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n))
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

/** What sells speed and weight in the Owner's racing game: the camera turns
 * after the car instead of with it, looks into the bend, widens with speed
 * and is shaken by a blow. The solver behind it still owns every wall. */
export class DriveLens{
  /** Camera bearing behind the car, relative to its nose. */
  lag=0
  trauma=0
  private dir?:number
  private aimX=0
  private aimY=0
  private last=0
  private level=0
  private time=0
  reset(){this.dir=undefined;this.lag=this.trauma=this.aimX=this.aimY=this.last=this.level=0}
  widen(speed:number){return 17*clamp((speed-3)/35,0,1)**.85}
  step(car:Car|undefined,elapsed:number,drive?:TougeDrive){
    if(!car){this.reset();return}
    const dt=clamp(elapsed,0,.1)
    if(!dt)return
    const u=car.speed,b=car.ride,lost=Math.abs(this.last)-Math.abs(u)
    // Brakes shed under 1 m/s in a slow frame. Anything more was a collision.
    if(lost>1.2+13*dt)this.trauma=Math.max(this.trauma,clamp(lost/14,.15,1))
    if(drive?.blow){this.trauma=Math.max(this.trauma,clamp(drive.blow/14,.15,1));drive.blow=0}
    this.trauma=Math.max(0,this.trauma-2.2*dt);this.time+=dt
    const travel=b&&u>3?Math.atan2(b.v,b.u):0
    const want=car.yaw+travel*(drive?.sliding?.35:.1)
    this.dir??=want
    // Near walking pace the parking camera needs the plain view along the car.
    const rate=4+14*(1-smooth(1,5,u))
    this.dir+=wrap(want-this.dir)*(1-Math.exp(-rate*dt))
    this.lag=clamp(wrap(this.dir-car.yaw),-.42,.42)*smooth(.5,4,u)
    if(Math.abs(this.lag)<.0005)this.lag=0
    const push=smooth(2,10,u),gain=(u-this.last)/dt;this.last=u
    const k=1-Math.exp(-5.5*dt)
    this.aimX+=(clamp((b?.r??0)*u*.034,-.46,.46)*push-this.aimX)*k
    this.aimY+=(clamp(gain*.013,-.16,.085)*push-this.aimY)*k
    this.level+=(smooth(16,38,u)-this.level)*(1-Math.exp(-4*dt))
  }
  apply(camera:PerspectiveCamera){
    camera.rotateY(this.aimX/12.6);camera.rotateX(this.aimY/12.6)
    const amp=.012*this.level**2+.16*this.trauma**2,t=this.time
    if(amp>.0002){
      camera.translateX(amp*(Math.sin(t*47)*.6+Math.sin(t*83+1.3)*.4))
      camera.translateY(amp*(Math.sin(t*59+.7)*.6+Math.sin(t*97)*.4))
    }
    camera.updateMatrixWorld()
  }
}
