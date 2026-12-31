import type {Point,Position} from '../world/types.ts'

/** The rest of a route from beside the driver on: what is already behind is
 * dropped, and the line starts at the car itself. */
export function ahead(route:readonly Point[],p:Position):{line:Point[];off:number}{
  let best=Infinity,at=0,foot:Point=[p.x,p.z]
  for(let i=1;i<route.length;i++){
    const [ax,az]=route[i-1],[bx,bz]=route[i],dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz
    const t=l?Math.max(0,Math.min(1,((p.x-ax)*dx+(p.z-az)*dz)/l)):0,x=ax+dx*t,z=az+dz*t,d=Math.hypot(x-p.x,z-p.z)
    if(d<best){best=d;at=i;foot=[x,z]}
  }
  return at?{line:[[p.x,p.z],foot,...route.slice(at)],off:best}:{line:[],off:Infinity}
}

const reach=[14,34,3,58]
/** Decides when the way to the current destination has to be worked out again. */
export class Guide{
  route:readonly Point[]=[]
  private to?:Point
  private asked:Position={x:Infinity,z:Infinity}
  private wait=0
  /** How many times in a row no way was found. */
  private vain=0
  /** Returns the two ends to ask for, or nothing while the known way will do. */
  step(dt:number,car:Position&{yaw:number}|undefined,to:Point|undefined):[Point,Point]|undefined{
    if(!car||!to){this.route=[];this.to=undefined;this.wait=0;this.vain=0;return}
    this.wait-=dt
    const fresh=!this.to||Math.hypot(to[0]-this.to[0],to[1]-this.to[1])>12
    // The point ahead may lie on a car park's dead end beside the road. Ask again from others.
    const none=!fresh&&this.route.length<2&&this.vain<reach.length-1
    if(!fresh&&(this.wait>0||!none&&Math.hypot(car.x-this.asked.x,car.z-this.asked.z)<8||this.route.length>1&&ahead(this.route,car).off<16))return
    if(fresh){this.route=[];this.vain=0}else if(none)this.vain++
    else this.vain=0
    this.to=[...to];this.asked={x:car.x,z:car.z};this.wait=1.5
    // From a little way ahead: the node just passed is of no use on a one-way street.
    const far=reach[this.vain]
    return [[car.x+Math.sin(car.yaw)*far,car.z+Math.cos(car.yaw)*far],this.to]
  }
}
