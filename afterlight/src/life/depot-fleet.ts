import type {Matrix4} from 'three'
import type {VehicleSupport} from '../sim/vehicle-support.ts'
import {createVehicle} from '../actors/index.ts'
import {Motor} from '../sim/motor.ts'
import type {Obstacle,Physics,Vec3} from '../sim/physics.ts'
import type {Walker} from '../sim/walk.ts'
import type {Position} from '../world/types.ts'
import type {Ride} from './player-fleet.ts'

/** A single mutable parking record, shared with the instanced buses and the
 * district's obstacle list. Active means a driving rig owns the vehicle. */
export type DepotBus={
  seed:number;x:number;z:number;y:number;yaw:number;color:number
  public:boolean;active:boolean;damage:number;solid:Obstacle;support?:Matrix4
}
export type DepotDoor={kind:'depot';seed:number;distance:number;plot:DepotBus}
type Selected={plot:DepotBus;ride:Ride;height:Obstacle['height']}

// The transit rig's sliding leaf spans +Z 3.26–4.22 on the kerb (+X) side.
// Keep the hand outside the box so Rapier can still test intervening walls.
const hand=1.242,front=3.74
function offset(b:Vec3&{yaw:number},u:number,v:number){
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw)
  return {x:b.x+c*u+s*v,z:b.z-s*u+c*v}
}
function visible(world:Physics,a:Vec3,b:Vec3){
  return world.sight(a,b)>=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-.004
}

export class DepotFleet{
  private readonly plots:readonly DepotBus[]
  private readonly world:Physics
  private readonly refresh:()=>void
  private readonly support?:VehicleSupport
  private selected?:Selected
  constructor(plots:readonly DepotBus[],physics:Physics,refresh:()=>void,support?:VehicleSupport){
    this.plots=plots;this.world=physics;this.refresh=refresh;this.support=support
  }
  get active(){return this.selected?.ride}
  get seed(){return this.selected?.plot.seed}
  nearest(p:Walker):DepotDoor|undefined{
    if(this.selected||p.action==='jump'||p.action==='vault'||!Number.isFinite(p.x+p.y+p.z))return
    let best:DepotDoor|undefined
    for(const b of this.plots){
      if(!b.public||b.active||b.solid.height===0||Math.abs(b.y-p.y)>.65)continue
      const dx=p.x-b.x,dz=p.z-b.z
      if(dx*dx+dz*dz>(9.25*.54)**2||dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw)<1.21)continue
      const door={...offset(b,hand,front),y:b.y+1.17}
      const distance=Math.hypot(door.x-p.x,door.z-p.z)
      if(distance>1.26||distance>=(best?.distance??Infinity))continue
      if(visible(this.world,{x:p.x,y:p.y+1.08,z:p.z},door))best={kind:'depot',seed:b.seed,distance,plot:b}
    }
    return best
  }
  board(seed:number,p:Walker){
    const fresh=this.nearest(p)
    if(!fresh||fresh.seed!==seed)return
    const {plot}=fresh
    const {height}=plot.solid
    plot.active=true;plot.solid.height=0
    try{
      this.refresh()
      const motor=new Motor(this.world,'bus',plot.x,plot.z,plot.yaw)
      motor.y=plot.y;motor.damage=plot.damage
      if(!motor.enter(p))return
      const model=createVehicle('bus',plot.color)
      const root=model.root
      if(plot.support){
        root.rotation.order='YXZ'
        plot.support.decompose(root.position,root.quaternion,root.scale)
      }else{
        root.position.set(plot.x,plot.y,plot.z)
        root.rotation.y=plot.yaw
      }
      Object.assign(model.root.userData,{role:'player-vehicle',depot:seed})
      model.pose({distance:0,steer:0,damage:motor.damage,door:motor.door})
      const ride={motor,model}
      this.selected={plot,ride,height}
      return ride
    }finally{
      if(!this.selected){
        plot.active=false;plot.solid.height=height
        this.refresh()
      }
    }
  }
  /** The generic motor dismounts beside the centre of the vehicle. This
   * body only opens at the front, so test actual landings at that leaf. */
  exit(p:Walker,floor?:(point:Position)=>number|undefined){
    const b=this.active?.motor
    if(!b?.stoppedForExit)return false
    const door={...offset(b,hand,front),y:b.y+1.17}
    for(const v of [front,front-.37,front+.37]){
      const landing=offset(b,1.84,v)
      const y=floor?floor(landing):b.y
      if(y===undefined||!Number.isFinite(y)||Math.abs(y-b.y)>.65)continue
      const eye={...landing,y:y+1.08}
      if(!this.world.isClear(landing.x,y,landing.z)||!visible(this.world,door,eye)||
        !visible(this.world,{x:b.x,y:b.y+1.1,z:b.z},eye))continue
      p.place(landing.x,landing.z,y);p.yaw=b.yaw
      b.speed=0;b.seated=false
      return true
    }
    return false
  }
  park(motor:Motor){
    if(!this.selected||this.selected.ride.motor!==motor)return
    const {plot,ride,height}=this.selected
    const {x,y,z,yaw,damage}=motor
    // Exit can land between physics and draw. Freeze the last supported
    // chassis, leaving the collision base at the physical road height.
    const {root}=ride.model
    this.support?.apply(motor,root)
    root.updateMatrix()
    plot.support=this.support&&(root.rotation.x||root.rotation.z||root.position.y!==y)?root.matrix.clone():undefined
    Object.assign(plot,{x,y,z,yaw,damage,active:false})
    Object.assign(plot.solid,{x,base:y,z,yaw,height})
    this.selected=undefined
    ride.model.dispose()
    this.refresh()
    return plot.seed
  }
}
