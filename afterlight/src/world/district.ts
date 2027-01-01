import type {CityIndex} from './index.ts'
import type {Elevations} from './street.ts'
import type {View} from './stream.ts'
import type {Building,Point,District,Position,Road} from './types.ts'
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
export type TaipaBackdrop={towers:Building[];shoreline:Point[]}
export type GroundMap=Pick<District,'parks'|'land'|'paths'|'water'>
export type Scenery={buildings:Building[];roads:Road[];altitude:Elevations;marine?:Road[];taipa?:TaipaBackdrop;ground?:GroundMap;resorts?:Building[]}
/** Keep the world-scale query separate from the simulation radius. No
 * extra parcels are admitted to the walkable district by the backdrop. */
export function taipaBackdrop(index:CityIndex):TaipaBackdrop{
  const west=index.select(-1500,3000,1500,1250),east=index.select(905,3000,906,1250)
  const towers=[...new Set([...west.buildings,...east.buildings])].filter(b=>b.heightSource!=='unknown'&&
    (b.height??0)>=24&&b.points.every(([x,z])=>z>1770&&z<4140&&x>=-2990&&x<1810))
  const full=west.land.find(p=>p.id===2)?.points??[]
  const shoreline=full.filter(([x,z])=>z<4215&&x>-3020&&x<3100)
  return {towers,shoreline}
}
export function coversView(resident:View,p:Position){
  const b=resident.coverage
  return b?p.x>=b.west&&p.x<=b.east&&p.z>=b.north&&p.z<=b.south:onRoma(p)
}
export function napePreload(index:CityIndex,heights:Elevations,marine:Road[]=[]){
  const coverage={west:-271,east:337,north:-164,south:385}
  const x=(coverage.west+coverage.east)/2,z=(coverage.north+coverage.south)/2
  const core=index.select(x,z,radius+(coverage.east-coverage.west)/2,radius+(coverage.south-coverage.north)/2)
  const resident={...pack(core,heights,{x,z,id:0}),coverage}
  const wide=index.select(-188,0,1230,930)
  // Follow the westbound avenue to the Sai Van Bridge turn. Its 400 m
  // sightline extends past x=-2100. Stop beyond the west shore, and keep
  // the northern city out of this extra strip (x -2700..-1418, z -200..930).
  const saiVan=index.select(-2059,365,641,565)
  const buildings=new Map(wide.buildings.map(b=>[b.id,b]))
  for(const b of saiVan.buildings)buildings.set(b.id,b)
  // Keep all bridge legs and heights in the one-time backdrop packet.
  // The navigation window still owns only the roads near the player.
  const lanes=new Map(wide.roads.map(r=>[r.id,r]))
  for(const r of saiVan.roads)lanes.set(r.id,r)
  for(const r of marine)lanes.set(r.id,r)
  // At the Taipa landfall the bridge can outlive both local approach
  // roads. Keep just the connected carriageways in its far asphalt batch.
  const carvalho=marine.find(r=>r.id===22988070&&r.nodes[0]===247812353)
  if(carvalho){
    const [tx,tz]=carvalho.points[0]
    const shore=index.select(tx,tz,0)
    for(const r of shore.roads)
      if((r.id===138278270||r.id===241738665)&&r.nodes.includes(247812353))lanes.set(r.id,r)
    // The ridge backdrop fades before the navigation window reaches land.
    // Keep the original ground outline with its roads, never in navigation.
    const island=shore.land.find(p=>p.id===2)
    if(island&&!wide.land.some(p=>p.id===island.id))wide.land.push(island)
  }
  const roads=[...lanes.values()]
  const {altitude}=pack({...wide,roads},heights,{x,z,id:0})
  const {parks,paths,land,water}=wide
  const scenery:Scenery={buildings:[...buildings.values()],roads,marine,altitude,taipa:taipaBackdrop(index),ground:{parks,paths,land,water}}
  return {resident,scenery}
}
export function romaDistance(x:number,z:number){
  return Math.hypot(Math.max(0,west-x,x-east),Math.max(0,north-z,z-south))
}
