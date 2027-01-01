import {raiseHalls} from './raise-halls.ts'
import type {RouteVehicle} from './carvalho-access.ts'
import {clipNamVanBank} from './nam-van-bank.ts'
import {attachNamVan} from './nam-van.ts'
import {attachCrossingTags} from './crossing-tags.ts'
import type {City,Point} from './types.ts'
import {routePoints} from './atlas.ts'
import {isMarineRoad,refineAmaralApproach,refineMarineRoads} from './marine-roads.ts'
import {easeStreets} from './ease.ts'
import {addInfill} from './infill.ts'
import {CityIndex} from './index.ts'
import {FootNetwork,driveRoute} from './errand.ts'
import {StreetNetwork,testCircuit} from './network.ts'
import {napePreload,selectView} from './district.ts'
import {gradedRoads, type Elevations} from './street.ts'

type Ask={event:'start';preloadStreet:boolean;url:string} | {event:'view';x:number;z:number;id:number} | {event:'route';from:Point;to:Point;id:number;vehicle?:RouteVehicle} |
  {event:'errand';from:Point;yaw:number;to:Point;drive:boolean;id:number}
let foot:FootNetwork|undefined,town:City
let index:CityIndex, graph:StreetNetwork, heights:Elevations
async function load(url:string,preloadStreet:boolean){
  let bytes:ArrayBuffer
  try{
    const res=await fetch(url)
    if(!res.ok)throw Error('地圖 '+res.status)
    bytes=await res.arrayBuffer()
  }catch(e){
    // Only preserve transport errors from the request and body read. Decoding
    // errors below must still surface immediately during navigation.
    if(e instanceof TypeError)self.postMessage({event:'failure',transport:'TypeError',message:e.message})
    else if(e instanceof DOMException&&e.name==='AbortError')
      self.postMessage({event:'failure',transport:'AbortError',message:e.message})
    else throw e
    return
  }
  const prefix=new Uint8Array(bytes,0,2)
  const doc=prefix[0]===31 && prefix[1]===139
    ?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')))
    :new Response(bytes)
  const data=await doc.json() as City
  await attachNamVan(data)
  await clipNamVanBank(data)
  attachCrossingTags(data)
  if(preloadStreet){data.roads=refineAmaralApproach(refineMarineRoads(data.roads));easeStreets(data);addInfill(data);raiseHalls(data)}
  index=new CityIndex(data)
  graph=new StreetNetwork(data);town=data
  heights=gradedRoads(data.roads)
  const lines:number[]=[]
  for(const r of data.roads){
    if(['service','living_street'].includes(r.kind))continue
    for(let i=1;i<r.points.length;i++)lines.push(...r.points[i-1],...r.points[i])
  }
  const network=new Float32Array(lines)
  const preload=preloadStreet?napePreload(index,heights,data.roads.filter(isMarineRoad)):{}
  self.postMessage({event:'ready',...preload,circuit:graph.routeThrough(testCircuit),meta:data.meta,network,land:data.land},{transfer:[network.buffer]})
}
self.onmessage=async(event:MessageEvent<Ask>)=>{
  const q=event.data
  try{
    if(q.event==='start')await load(q.url,q.preloadStreet)
    if(q.event==='view'){
      self.postMessage(selectView(index,heights,q))
    }
    // The walkers' network is only built once somebody asks for a way.
    if(q.event==='errand')self.postMessage({event:'errand',id:q.id,
      path:q.drive?driveRoute(graph,q.from,q.yaw,q.to):(foot??=new FootNetwork(town)).route(q.from,q.to,
        // Nobody walks into a wall or the sea: end on the street nearest to it.
        !index.solid(q.to[0],q.to[1]))})
    if(q.event==='route'){
      const a=graph.nearestNode(q.from,q.vehicle),b=graph.nearestNode(q.to,q.vehicle)
      const edges=a && b?graph.route(a,b,undefined,q.vehicle):null
      self.postMessage({event:'route',id:q.id,path:routePoints(edges)})
    }
  }catch(e){self.postMessage({event:'failure',message:String(e)})}
}
