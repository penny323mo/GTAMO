import type {CityIndex} from './index.ts'
import type {Elevations} from './street.ts'
import type {View} from './stream.ts'
import type {Building,District,Position,Road} from './types.ts'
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
// Distinct from the minimum Rua de Roma contract. These bounds are carried
// on the *actual* data set; a caller cannot retain a small view by mistake.
export type Coverage={west:number;east:number;north:number;south:number}
export type Scenery={buildings:Building[];roads:Road[];altitude:Elevations}
export function coversView(resident:View,p:Position){
  const b=resident.coverage
  return b?p.x>=b.west&&p.x<=b.east&&p.z>=b.north&&p.z<=b.south:onRoma(p)
}
export function napePreload(index:CityIndex,heights:Elevations){
  const coverage={west:-185,east:272,north:-164,south:196}
  const x=(coverage.west+coverage.east)/2,z=(coverage.north+coverage.south)/2
  const core=index.select(x,z,radius+(coverage.east-coverage.west)/2,radius+(coverage.south-coverage.north)/2)
  const resident={...pack(core,heights,{x,z,id:0}),coverage}
  const wide=index.select(-188,0,1230,930)
  const {altitude}=pack(wide,heights,{x,z,id:0})
  const scenery:Scenery={buildings:wide.buildings,roads:wide.roads,altitude}
  return {resident,scenery}
}
export function romaDistance(x:number,z:number){
  return Math.hypot(Math.max(0,west-x,x-east),Math.max(0,north-z,z-south))
}
