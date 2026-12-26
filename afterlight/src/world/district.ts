import type {CityIndex} from './index.ts'
import type {Elevations} from './street.ts'
import type {View} from './stream.ts'
import type {District,Position} from './types.ts'
const radius=220
const west=-4,east=142,north=-16,south=12

function pack(district:District,heights:Elevations,{x,z,id}:Position&{id:number}):View{
  const altitude:Elevations=new Map()
  for(const r of district.roads)for(const node of r.nodes)altitude.set(node,heights.get(node)??0)
  return {event:'view',id,x,z,district,altitude}
}
export function selectView(index:CityIndex,heights:Elevations,q:Position&{id:number}){
  return pack(index.select(q.x,q.z,radius),heights,q)
}
export function onRoma({x,z}:Position){
  return x>=west&&x<=east&&z>=north&&z<=south
}
/** Union of every 220 m square along this short road. The worker sends one
 * permanent set of draw inputs, then independent live districts for routing. */
export function romaEnvelope(index:CityIndex,heights:Elevations):View{
  const x=(east+west)/2,z=(south+north)/2
  return pack(index.select(x,z,radius+(east-west)/2,radius+(south-north)/2),heights,{id:0,x,z})
}
export function romaDistance(x:number,z:number){
  return Math.hypot(Math.max(0,west-x,x-east),Math.max(0,north-z,z-south))
}
