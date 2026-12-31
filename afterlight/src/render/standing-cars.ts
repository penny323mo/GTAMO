import type {Obstacle} from '../sim/physics.ts'

type Vehicle={x:number;y:number;z:number;yaw:number;speed:number;kind:string}
type Size={half:number;side:number}
const heights:Record<string,number>={bike:1.12,car:1.46,bus:3.3}

function within(e:{x:number;y:number;z:number},at:Vehicle,size:Size,room:number){
  const s=Math.sin(at.yaw),k=Math.cos(at.yaw),dx=e.x-at.x,dz=e.z-at.z
  return e.y<at.y+(heights[at.kind]??1.46)+room&&Math.abs(dx*k-dz*s)<size.side+room&&Math.abs(dx*s+dz*k)<size.half+room+Math.abs(at.speed)*.3
}
/** Vehicles the foot camera should look round: those that have stopped, not
 * the ones driving past. A crawl does not flick a car in and out of view. */
export class StandingCars{
  readonly list:Obstacle[]=[]
  private held=new Set<Vehicle>()
  /** `eye` is where the camera stands. A moving vehicle counts once the lens is in it. */
  update(p:{x:number;z:number},cars:Iterable<{at:Vehicle;size:Size}>,eye?:{x:number;y:number;z:number}){
    this.list.length=0
    const held=new Set<Vehicle>()
    for(const {at,size} of cars){
      if(Math.abs(at.x-p.x)>size.half+9||Math.abs(at.z-p.z)>size.half+9||
        Math.abs(at.speed)>(this.held.has(at)?1.2:.3)&&!(eye&&within(eye,at,size,this.held.has(at)?.9:.35)))continue
      held.add(at)
      this.list.push({x:at.x,z:at.z,yaw:at.yaw,width:size.side*2,depth:size.half*2,base:at.y,height:heights[at.kind]??1.46})
    }
    this.held=held
    return this.list
  }
}
