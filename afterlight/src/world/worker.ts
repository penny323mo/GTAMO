import type {City,Point} from './types.ts'
import {routePoints} from './atlas.ts'
import {CityIndex} from './index.ts'
import {StreetNetwork,testCircuit} from './network.ts'
import {gradedRoads, type Elevations} from './street.ts'

type Ask={event:'start';url:string} | {event:'view';x:number;z:number;id:number} | {event:'route';from:Point;to:Point;id:number}
let index:CityIndex, graph:StreetNetwork, heights:Elevations
async function load(url:string){
  const res=await fetch(url)
  if(!res.ok)throw Error('地圖 '+res.status)
  const bytes=await res.arrayBuffer(), prefix=new Uint8Array(bytes,0,2)
  const doc=prefix[0]===31 && prefix[1]===139
    ?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')))
    :new Response(bytes)
  const data=await doc.json() as City
  index=new CityIndex(data)
  graph=new StreetNetwork(data)
  heights=gradedRoads(data.roads)
  const lines:number[]=[]
  for(const r of data.roads){
    if(['service','living_street'].includes(r.kind))continue
    for(let i=1;i<r.points.length;i++)lines.push(...r.points[i-1],...r.points[i])
  }
  const network=new Float32Array(lines)
  self.postMessage({event:'ready',circuit:graph.routeThrough(testCircuit),meta:data.meta,network,land:data.land},{transfer:[network.buffer]})
}
self.onmessage=async(event:MessageEvent<Ask>)=>{
  const q=event.data
  try{
    if(q.event==='start')await load(q.url)
    if(q.event==='view'){
      const district=index.select(q.x,q.z,220)
      const altitude:Elevations=new Map()
      for(const r of district.roads)for(const id of r.nodes)altitude.set(id,heights.get(id)??0)
      self.postMessage({event:'view',id:q.id,x:q.x,z:q.z,district,altitude})
    }
    if(q.event==='route'){
      const a=graph.nearestNode(q.from),b=graph.nearestNode(q.to)
      const edges=a && b?graph.route(a,b):null
      self.postMessage({event:'route',id:q.id,path:routePoints(edges)})
    }
  }catch(e){self.postMessage({event:'failure',message:String(e)})}
}
