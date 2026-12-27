import {sunStop} from './sun-stop.ts'
import {StreetNetwork} from '../world/network.ts'
import {distance,type District,type Edge,type Position,type Road} from '../world/types.ts'
import {sunJunction} from './sun-yat-sen.ts'

// The two outer ways let a replacement arrive beyond the near field. Do
// not infer a turn from proximity or a matching street name.
const route=[488299000,708078919,708079739,562893034,753794122]

export function sunWestbound(d:District,alt:ReadonlyMap<number,number>){
  if(!d.restrictions||!sunJunction(d.roads,alt))return
  const roads:Road[]=[]
  for(const id of route){
    const r=d.roads.find(r=>r.id===id)
    if(!r||r.kind!=='primary'||!r.oneway||r.bridge||r.tunnel||r.layer!==0||r.width!==6.95||
       r.nodes.length<2||r.nodes.length!==r.points.length||r.nodes.some(n=>alt.get(n)!==0))return
    roads.push(r)
  }
  const net=new StreetNetwork({roads,restrictions:d.restrictions})
  const edges:Edge[]=[]
  for(const road of roads)for(let i=1;i<road.nodes.length;i++){
    const prev=edges.at(-1),from=road.nodes[i-1]
    if(prev&&(prev.to!==from||distance(prev.b,road.points[i-1])!==0))return
    const edge=net.edgesFrom(from,prev).find(e=>e.road===road&&e.to===road.nodes[i])
    if(!edge||!Number.isFinite(edge.length))return
    edges.push(edge)
  }
  return edges
}

// The four corners and the east crossing do not leave the 220 m square
// at the same time as the signal. Cropping any one can hide the approach.
export function croppedSunApproach({x,z}:Position){
  return x-220> -468.83||x+220< -444.70||z-220>240.40||z+220<254.25
}

// A view contains whole ways intersecting a 220 m square. Keep a previously
// checked path only while its missing parts lie wholly outside that square.
// Recheck every visible link and every current restriction before reuse.
export function retainSunPath(d:District,alt:ReadonlyMap<number,number>,focus:Position,prior:readonly Edge[]){
  if(!d.restrictions||!prior.length)return false
  const roads:Road[]=[]
  for(const old of new Set(prior.map(e=>e.road))){
    const r=d.roads.find(r=>r.id===old.id)
    if(!r){
      if(!old.points.every(([x])=>x<focus.x-220)&&!old.points.every(([x])=>x>focus.x+220)&&
         !old.points.every(([,z])=>z<focus.z-220)&&!old.points.every(([,z])=>z>focus.z+220))return false
      roads.push(old)
      continue
    }
    if(!r.oneway||r.layer!==0||r.bridge||r.tunnel||r.kind!==old.kind||r.width!==old.width||
       r.nodes.length!==old.nodes.length||r.points.length!==old.points.length||
       r.nodes.some((n,i)=>n!==old.nodes[i]||alt.get(n)!==0||distance(r.points[i],old.points[i])!==0))return false
    roads.push(r)
  }
  const net=new StreetNetwork({roads,restrictions:d.restrictions})
  return prior.every((e,i)=>net.edgesFrom(e.from,prior[i-1]).some(next=>next.to===e.to&&next.road.id===e.road.id))
}

// Keep the post fixed even if the player takes the last vehicle. Its
// lateral offset and phase are simulated, not surveyed.
export function sunApproach(d:District,alt:ReadonlyMap<number,number>){
  const node=d.lights.find(m=>m.id===2917006396)
  if(!node||node.p[0]!==-451.57||node.p[1]!==250.27||!sunJunction(d.roads,alt))return
  const stop=sunStop(d.roads,d.crossings,alt)
  if(!stop)return
  const x=node.p[0]+stop.uz*4.04,z=node.p[1]-stop.ux*4.04
  return {markerId:node.id,x,z,yaw:Math.atan2(stop.ux,stop.uz),stop}
}
