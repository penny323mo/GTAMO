import type {Obstacle} from '../sim/physics.ts'

type Vehicle={x:number;y:number;z:number;yaw:number;speed:number;kind:string}
type Size={half:number;side:number}
const heights:Record<string,number>={bike:1.12,car:1.46,bus:3.05}

/** Vehicles the foot camera should look round: those that have stopped, not
 * the ones driving past. A crawl does not flick a car in and out of view. */
export class StandingCars{
  readonly list:Obstacle[]=[]
  private held=new Set<Vehicle>()
  update(p:{x:number;z:number},cars:Iterable<{at:Vehicle;size:Size}>){
    this.list.length=0
    const held=new Set<Vehicle>()
    for(const {at,size} of cars){
      if(Math.abs(at.x-p.x)>size.half+9||Math.abs(at.z-p.z)>size.half+9||
        Math.abs(at.speed)>(this.held.has(at)?1.2:.3))continue
      held.add(at)
      this.list.push({x:at.x,z:at.z,yaw:at.yaw,width:size.side*2,depth:size.half*2,base:at.y,height:heights[at.kind]??1.46})
    }
    this.held=held
    return this.list
  }
}
