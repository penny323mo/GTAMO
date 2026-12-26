import {surface,type Elevations} from '../world/street.ts'
import type {Road} from '../world/types.ts'
import type {Crossing} from '../world/marine-roads.ts'

export type DeckLamp={x:number;y:number;z:number;deck:{id:Crossing;level:number;yaw:number;slope:number}}
export type Fixture={x:number;y:number;z:number;dx:number;dz:number;level:number}

/** Project once onto the same graded lane as the passing car. A rail can
 * continue over a gap between ramps, in which case there is no receiver. */
export function projectLamps(id:Crossing,fixtures:Fixture[],roads:Road[],alt:Elevations){
  const d={roads,water:[],land:[]}
  const lights:DeckLamp[]=[]
  for(const {x,y,z,dx,dz,level} of fixtures){
    const middle=surface(d,alt,x,z,level)
    if(middle.kind!=='road')continue
    const lane={...d,roads:[middle.road!]}
    const ahead=surface(lane,alt,x+1.7*dx,z+1.7*dz,middle.y)
    const behind=surface(lane,alt,x-1.7*dx,z-1.7*dz,middle.y)
    const rise=(ahead.kind==='road'?ahead.y:middle.y)-(behind.kind==='road'?behind.y:middle.y)
    const slope=rise/(ahead.kind==='road'&&behind.kind==='road'?3.4:1.7)
    lights.push({x,y,z,deck:{id,level:middle.y,yaw:Math.atan2(dx,dz),slope}})
  }
  return lights
}
