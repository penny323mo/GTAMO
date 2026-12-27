import type {Props} from '../render/geometry.ts'
import type {Marker,Road} from '../world/types.ts'

// © OpenStreetMap contributors, see GEODATA.txt. Guard the whole approach:
// the existing dashed centreline is phased from its first node.
const approach=[
  [1846260831,-404.54,243.38],[1846260874,-433.82,247.30],
  [8676744419,-444.70,249.07],[2917006397,-448.43,249.68],[2917006396,-451.57,250.27]
] as const

// DSAT LC-15W. Offsets are measured from the crossing centre on each side.
export const walkLine={halfSpacing:2.075,depth:.15,edge:2.15}

// Align both sides of a divided carriageway with the connecting footway.
export type WalkLines=Map<number,{x:number;z:number}|undefined>
export function walkLines(crossings:readonly Marker[],paths:readonly Road[]):WalkLines{
  const lines:WalkLines=new Map()
  for(const m of crossings){
    lines.set(m.id,undefined)
    if(m.crossing!=='traffic_signals')continue
    const path=paths.find(p=>p.kind==='footway'&&p.layer===0&&!p.bridge&&!p.tunnel&&p.nodes.includes(m.id))
    if(!path)continue
    const i=path.nodes.indexOf(m.id),j=i===path.nodes.length-1?i-1:i+1
    const a=path.points[i],b=path.points[j]
    if(!a||!b||a[0]!==m.p[0]||a[1]!==m.p[1])continue
    const len=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(len>1)lines.set(m.id,{x:(b[0]-a[0])/len,z:(b[1]-a[1])/len})
  }
  return lines
}

// Centre of the bar, unit vector along traffic and distance upstream of the crossing centre, in metres.
export type SunStop=Readonly<{
  x:number;z:number;ux:number;uz:number;width:number;depth:number;setback:number
}>

export function sunStop(roads:readonly Road[],crossings:readonly Marker[],alt:ReadonlyMap<number,number>):SunStop|undefined{
  const road=roads.find(r=>r.id===708078919)
  if(!road||!road.oneway||road.lanes!==2||road.width!==6.95||road.layer!==0||road.bridge||road.tunnel||
    road.nodes.length!==approach.length||road.points.length!==approach.length)return
  if(!approach.every(([id,x,z],i)=>road.nodes[i]===id&&alt.get(id)===0&&
    road.points[i][0]===x&&road.points[i][1]===z))return
  const [ax,az]=road.points[1],[bx,bz]=road.points[2]
  const marker=crossings.find(m=>m.id===road.nodes[2]&&m.p[0]===bx&&m.p[1]===bz)
  if(!marker)return
  const len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len
  // Engineering estimate, not surveyed paint. DSAT LC-50W is 0.50 m deep.
  // Leave 2 m clear of the near line plus 2 cm for skew at the outside corner.
  // An older pack without the crossing tags retains its ordinary zebra.
  const depth=.50,setback=(marker.crossing==='traffic_signals'?walkLine.edge+2.02:2.74/2+1.80)+depth/2
  return {x:bx-ux*setback,z:bz-uz*setback,ux,uz,width:road.width-.70,depth,setback}
}

export function paintSunStop(props:Pick<Props,'stripe'>,stop:SunStop){
  const {x,z,ux,uz,width,depth}=stop
  props.stripe(x,.003,z,width,depth,0xf6f6f4,Math.atan2(ux,uz))
}
