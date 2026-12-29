import {pullLocal} from '../actors/door-pull.ts'
import type {Motor} from '../sim/motor.ts'
import type {Physics,Vec3} from '../sim/physics.ts'
import type {Position} from '../world/types.ts'
import {vehicleFootprint,type ParkedVehicle} from './traffic.ts'

function band(left:number,right:number,rear:number,front:number,base:number,top:number){
  return {x:(left+right)/2,z:(rear+front)/2,a:(right-left)/2,b:(front-rear)/2,base,top}
}

// Saloon-local metres. The union of the moving leaf, glass and dressed
// driver at 1.55, 1.79 and 1.98 m. Keep shoe, sill, window and head heights
// separate so a low kerb or a neighbouring bonnet can clear the upper reach.
const bands=[
  band(-1.81,-.96,-.47,.36,.01,.32),
  band(-1.43,-.77,-.34,1.09,.25,1.46),
  band(-1.86,-1.16,-.49,.66,.25,.59),
  band(-1.87,-1.16,-.56,.81,.51,.99),
  band(-1.84,-.96,-.61,.67,.91,1.46),
  band(-2.02,-1.76,-.30,.53,.91,1.46),
  band(-1.88,-.77,-.61,.57,1.38,2.10)
]

/** The hinged driver exit keeps its input-tick sweep until the door closes. */
export class ExitSpace{
  private car:Motor
  private c:number
  private s:number
  private mirror=1
  private space=bands
  private radius=1.2
  constructor(car:Motor,from?:Vec3){
    this.car=car;this.c=Math.cos(car.yaw);this.s=Math.sin(car.yaw)
    if(!from)return
    const dx=from.x-car.x,dz=from.z-car.z
    const side=dx*this.c-dz*this.s
    this.mirror=side>0?-1:1
    // The player may be at the rear handle. Reserve the short walk to
    // the front as well as the moving leaf, including on rotated bays.
    const home=pullLocal(1),x=side*this.mirror,z=dx*this.s+dz*this.c
    const n=Math.max(1,Math.ceil(Math.hypot(x-home.x,z-home.z)/.27))
    this.space=bands.slice()
    const a=.33+Math.abs(home.x-x)/(2*n),b=.33+Math.abs(home.z-z)/(2*n)
    for(let i=0;i<n;i++){
      const u=(i+.5)/n
      this.space.push({x:x+(home.x-x)*u,z:z+(home.z-z)*u,a,b,base:Math.max(0,from.y-car.y)+.01,top:2.1})
    }
    this.radius=Math.max(this.radius,Math.hypot(x+1.4,z-.23)+.51)
  }
  driver(p:Position){
    return (p.x-this.car.x)*this.c-(p.z-this.car.z)*this.s < -this.car.width/2
  }
  private intersects(p:Position,yaw:number,w:number,d:number,y:number,height:number){
    const dx=p.x-this.car.x,dz=p.z-this.car.z
    const x=(dx*this.c-dz*this.s)*this.mirror,z=dx*this.s+dz*this.c,base=y-this.car.y
    const angle=yaw-this.car.yaw,c=Math.cos(angle),s=Math.sin(angle)*this.mirror,u=Math.abs(c),v=Math.abs(s)
    // Project onto both pairs of local axes; a slanted rail's AABB can
    // overlap the landing while the actual rail misses the complete arc.
    return this.space.some(b=>{
      if(base>=b.top||base+height<=b.base)return false
      const i=x-b.x,j=z-b.z
      return Math.abs(i)<=b.a+w*u+d*v && Math.abs(j)<=b.b+w*v+d*u &&
        Math.abs(i*c-j*s)<=w+b.a*u+b.b*v && Math.abs(i*s+j*c)<=d+b.a*v+b.b*u
    })
  }
  clearStatics(world:Physics){
    const {x,y,z}=this.car
    let free=true
    world.visitSolids({x:x-1.4*this.c*this.mirror+.23*this.s,y:y+1.05,z:z+1.4*this.s*this.mirror+.23*this.c},
      {x:this.radius,y:1.06,z:this.radius},box=>{
        if(free&&this.intersects(box,box.yaw,box.width/2,box.depth/2,box.base??0,box.height??32))free=false
      })
    return free
  }
  vehicle(other:ParkedVehicle){
    if(other===this.car)return false
    const {side,half}=vehicleFootprint(other)
    return other.kind==='bus'?
      this.intersects(other,other.yaw,Math.max(1.22,side),Math.max(4.66,half),other.y,3.15):
      this.intersects(other,other.yaw,side,half,other.y,1.95)
  }
  // Project a moving vehicle along its own heading. The interval [0, d]
  // sweeps a rectangle with the same width and an extra d/2 at each end.
  // Find the first contact to feed the existing braking planner.
  approach(v:ParkedVehicle){
    const dx=v.x-this.car.x,dz=v.z-this.car.z
    if(dx*dx+dz*dz>32*32)return Infinity
    const {side,half}=vehicleFootprint(v),bus=v.kind==='bus'
    const a=Math.sin(v.yaw),b=Math.cos(v.yaw),p={x:v.x,z:v.z}
    const meets=(d:number)=>{
      p.x=v.x+a*d*.5;p.z=v.z+b*d*.5
      return this.intersects(p,v.yaw,bus?Math.max(1.22,side):side,
        (bus?Math.max(4.66,half):half)+d*.5,v.y,bus?3.15:1.95)
    }
    if(!meets(23))return Infinity
    let lo=0,hi=23
    for(let k=0;k<16;k++){
      const mid=(lo+hi)*.5
      if(meets(mid))hi=mid
      else lo=mid
    }
    return Math.max(0,lo-.22)
  }
  person(p:Vec3,advance=0){
    const dx=p.x-this.car.x,dz=p.z-this.car.z
    const x=(dx*this.c-dz*this.s)*this.mirror,z=dx*this.s+dz*this.c,base=p.y-this.car.y
    return this.space.some(b=>base<b.top&&base+1.98>b.base&&
      Math.max(0,Math.abs(x-b.x)-b.a)**2+Math.max(0,Math.abs(z-b.z)-b.b)**2<(.34+advance)**2)
  }
}
