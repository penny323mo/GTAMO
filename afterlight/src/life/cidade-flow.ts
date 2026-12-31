/** StarWorld arm of the three-way refuge. © OpenStreetMap contributors, ODbL 1.0.
 * Positions are from the packed 2026-12-25 Macau extract. No local phase was
 * surveyed. The short crossing uses a vehicle reservation, never a clock. */
import {besideHotel} from '../world/hotel-street.ts'
import {StreetNetwork} from '../world/network.ts'
import {mix,type District,type Edge,type Position,type Road} from '../world/types.ts'
import {walkLine} from '../roma/sun-stop.ts'

export const cidadeNode=3761482572
export const cidadeApproach=1476224885
export const cidadeNext=1476224886
const cx=-453.68,cz=-226.50
const dx=cx+468.60,dz=cz+226.30,length=Math.hypot(dx,dz)
const ux=dx/length,uz=dz/length
// The usual 1.53 m pavement setback ends just short of the island. These
// two standing points lie on land, clear of the lane, and inside the cut.
const run=9
export const cidadeWalk={x:cx-run*ux,z:cz-run*uz,ux,uz,length:2*run}
export const cidadeRange=(p:Position)=>Math.hypot(p.x-cx,p.z-cz)
type Survey=[number,[number,number,number][]][]
const through:Survey=[
  [753347554,[
    [1846266726,-305.41,-241.86],[13432714231,-311.03,-242.32],[7038854230,-316.56,-243.21],
    [4972921741,-322.0,-244.55],[2168717193,-326.79,-246.13],[13432714228,-346.86,-256.85],
    [13432714230,-352.04,-259.53],[13432714229,-357.44,-261.76],[1942291785,-362.99,-263.54],
    [1846266728,-368.67,-264.84],[1846266735,-374.39,-265.62],[4212647177,-398.3,-267.05],
    [4212647172,-414.08,-268.01],[1846255110,-442.54,-269.71],
  ]],
  [753347549,[
    [1846255110,-442.54,-269.71],[2168717187,-444.05,-269.68],[10553696883,-445.55,-269.51],
    [13432714254,-447.04,-269.22],[5241286718,-448.5,-268.82],
  ]],
  [1476224885,[
    [5241286718,-448.5,-268.82],[14051519321,-450.05,-266.71],[14051519318,-451.39,-264.02],
    [14051519319,-452.3,-260.92],[14051519320,-452.89,-258.03],[14051519317,-453.11,-254.93],
    [2168717123,-453.36,-236.17],[3761482572,-453.68,-226.5],[9507691651,-453.65,-220.3],
  ]],
  [1476224886,[
    [9507691651,-453.65,-220.3],[9507691652,-453.45,-173.16],
  ]],
  [208241185,[
    [9507691652,-453.45,-173.16],[247812423,-453.37,-156.26],[9507691647,-453.32,-146.03],
    [6697476428,-452.83,-35.82],[4116150445,-452.72,-8.51],[1942400757,-452.68,-0.01],
  ]],
]
const exit:Survey[number]=[893983710,[[1942400757,-452.68,-.01],[2185571598,-452.57,23.79]]]
const arms:Survey=[
  [709204020,[
    [4071460761,-482.85,-249.54],[9505105695,-481.63,-247.54],[518471408,-480.36,-245.48],
    [4071460759,-468.6,-226.3],
  ]],
  [709204021,[
    [4071460759,-468.6,-226.3],[3761482572,-453.68,-226.5],
  ]],
  [709204022,[
    [4071460759,-468.6,-226.3],[1942291770,-473.16,-222.72],
  ]],
]
const beside:Survey=[
  [770718157,[
    [13546023057,-470.86,-216.61],[7042832217,-471.21,-218.65],[13546023054,-471.91,-220.62],
    [1942291770,-473.16,-222.72],[13546023055,-474.25,-224.06],[13546023053,-475.81,-225.44],
    [7042832216,-477.59,-226.54],[3761482571,-479.53,-227.32],[1942291774,-481.57,-227.78],
    [13546023056,-483.56,-227.88],
  ]],
  [819799018,[
    [1942406521,-469.81,23.79],[4116150444,-469.91,-0.99],[4116150446,-469.98,-15.83],
    [6697476429,-470.07,-35.82],[3283791961,-470.21,-68.14],[9507691650,-470.52,-138.43],
    [13546023057,-470.86,-216.61],
  ]],
  [206824223,[
    [5241286718,-448.5,-268.82],[14051519324,-451.65,-267.06],[14051519322,-454.31,-265.14],
    [14051519323,-456.99,-263.04],[1942291782,-471.38,-251.65],[9505158918,-477.91,-246.76],
    [518471408,-480.36,-245.48],[9505158917,-485.16,-242.99],[518469818,-492.91,-240.41],
    [5430606895,-500.99,-239.11],[5430606897,-506.5,-239.17],
  ]],
]

type Height=ReadonlyMap<number,number>
function match(source:readonly Road[],[id,rows]:Survey[number]){
  const selected=source.filter(r=>r.id===id),r=selected[0]
  if(selected.length!==1||r.bridge||r.tunnel||r.layer!==0||r.access||
     r.nodes.length!==rows.length||r.points.length!==rows.length||
     !rows.every(([n,x,z],i)=>{const p=r.points[i],q=besideHotel(n,[x,z]);return r.nodes[i]===n&&p&&(p[0]===x&&p[1]===z||p[0]===q[0]&&p[1]===q[1])}))return
  return r
}

function checkedLeg(d:District,alt:Height,row:Survey[number]){
  const r=match(d.roads,row),lead=row[0]===753347554||row[0]===753347549
  if(!r||!r.oneway||r.lanes!==(lead?2:4)||r.width!==(lead?6.95:13.25)||
     r.widthSource!==(lead?'estimated':'lanes')||r.foot!==(lead?'no':'')||r.surface!=='asphalt'||
     r.kind!==(lead?'primary':'secondary')||r.maxspeed!==null||r.nodes.some(n=>alt.get(n)!==0))return
  return r
}

/** A driver can still be visible on the last road when the intersection
 * drops out of the district. Never retain a continuation on a changed way. */
export function cidadeLeg(d:District,alt:Height,id:number,excluded:ReadonlySet<number>){
  if(id!==753347554&&id!==208241185&&id!==exit[0])return
  const r=checkedLeg(d,alt,id===753347554?through[0]:through[through.length-1])
  if(!r||excluded.has(r.id))return
  const edges=checkedEdges(d,alt,[r],excluded)
  if(edges?.some(e=>e.road.id===id))return edges
}

/** Validate the whole legal chain, including both upstream links. Starting
 * on the 49 m fragment would strand a driver with its nose on the crossing. */
export function cidadeRoute(d:District,alt:Height,excluded:ReadonlySet<number>){
  if(!d.restrictions||!d.paths.some(p=>p.id===709204021))return
  for(const row of arms){
    const p=match(d.paths,row)
    if(!p||p.kind!=='footway'||p.width!==2.4||p.widthSource!=='estimated'||p.foot||p.oneway||
       p.nodes.some(n=>(alt.get(n)??0)!==0))return
  }
  for(const [id,x,z] of [[cidadeNode,cx,cz],[1942291770,-473.16,-222.72],[518471408,-480.36,-245.48]]){
    const markers=d.crossings.filter(m=>m.id===id),m=markers[0]
    if(markers.length!==1||m.p[0]!==x||m.p[1]!==z||m.crossing!==undefined&&m.crossing!=='traffic_signals')return
  }
  if(d.lights.some(m=>m.id===cidadeNode||Math.hypot(m.p[0]-cx,m.p[1]-cz)<7))return
  for(const row of beside){
    const r=match(d.roads,row),north=row[0]===206824223
    if(!r||!r.oneway||r.widthSource!=='lanes'||r.lanes!==(north?2:3)||r.width!==(north?6.95:10.1)||
       r.kind!==(north?'primary':'secondary')||r.nodes.some(n=>alt.get(n)!==0))return
  }
  const roads:Road[]=[]
  for(const row of through){
    const r=checkedLeg(d,alt,row)
    if(!r||excluded.has(r.id))return
    roads.push(r)
  }
  return checkedEdges(d,alt,roads,excluded)
}

/** The ordinary local end of 208241185 puts a car on zebra n4116150445.
 * Only carry the queue past it on the mapped, permitted continuation. */
function checkedEdges(d:District,alt:Height,roads:Road[],excluded:ReadonlySet<number>){
  if(!d.restrictions)return
  // StreetNetwork applies via-node turn rules. Do not guess through a
  // multi-way restriction it cannot express, even on a cached approach.
  if(d.restrictions.some(rule=>!rule.except?.split(';').includes('motorcar')&&
      rule.members.some(([role,k,id])=>role==='from'&&k==='w'&&roads.some(r=>r.id===id))&&
      rule.members.some(([role,k])=>role==='via'&&k==='w')))return
  const graph=new StreetNetwork({roads,restrictions:d.restrictions}),edges:Edge[]=[]
  for(const r of roads)for(let i=1;i<r.nodes.length;i++){
    const prev=edges.at(-1),node=r.nodes[i-1]
    if(prev&&prev.to!==node)return
    const edge=graph.edgesFrom(node,prev).find(e=>e.road===r&&e.to===r.nodes[i])
    if(!edge)return
    edges.push(edge)
  }
  if(roads.at(-1)?.id===208241185&&!excluded.has(exit[0])){
    const next=checkedLeg(d,alt,exit)
    if(next){
      const outgoing=new StreetNetwork({roads:[...roads,next],restrictions:d.restrictions})
      const e=outgoing.edgesFrom(next.nodes[0],edges.at(-1)).find(e=>e.road===next&&e.to===next.nodes[1])
      if(e)edges.push(e)
    }
  }
  return edges
}

type Sample=Position&{s:number;edge:Edge}
type Size={side:number;half:number}
type Motion=Position&{yaw:number;speed:number;y:number}
export type CidadeLimits={before:number;after:number}
const depth=(p:Position)=>(p.z-cz)*ux-(p.x-cx)*uz
const along=(p:Position)=>(p.x-cx)*ux+(p.z-cz)*uz
const edge=walkLine.edge+.70
/** Intersect the smoothed tyre path with both sides of the opening. The
 * nearest stored sample can be 22 cm downstream of the actual paint. */
export function cidadeLimits(samples:readonly Sample[]):CidadeLimits|undefined{
  function station(t:number){
    for(let i=1;i<samples.length;i++){
      const a=samples[i-1],b=samples[i]
      if(a.edge.road.id!==cidadeApproach||b.edge.road.id!==cidadeApproach)continue
      const lo=depth(a),hi=depth(b)
      if(lo<=t&&hi>t)return mix(a.s,b.s,(t-lo)/(hi-lo))
    }
  }
  const before=station(-edge),after=station(edge)
  if(before!==undefined&&after!==undefined&&after>before)return {before,after}
}

// Allow for the body rotating while steering around a parked vehicle.
export function cidadeGap(zone:CidadeLimits,at:number,size:Size){
  const body=Math.hypot(size.half,size.side)
  return at-body>zone.after?Infinity:zone.before-at-body
}
export function cidadePickup(zone:CidadeLimits,at:number,size:Size){
  return cidadeGap(zone,at,size)>=0
}

/** Sweep the actual driver rectangle, including negative speeds, against
 * the entire walking corridor. A car on a different deck cannot reserve it. */
export function cidadeDriver(p:Motion,size:Size,horizon:number){
  if(Math.abs(p.y)>1.67)return false
  const side=along(p),normal=depth(p),s=Math.sin(p.yaw),c=Math.cos(p.yaw)
  const a=s*ux+c*uz,b=c*ux-s*uz
  let start=0,end=horizon
  function overlaps(x:number,v:number,r:number){
    if(Math.abs(v)<1e-7)return Math.abs(x)<=r
    const low=(-r-x)/v,high=(r-x)/v
    start=Math.max(start,Math.min(low,high));end=Math.min(end,Math.max(low,high))
    return start<=end
  }
  const u=Math.abs(a),w=Math.abs(b),span=run+.38
  return overlaps(side,p.speed*a,span+u*size.half+w*size.side)&&
    overlaps(normal,p.speed*b,edge+w*size.half+u*size.side)&&
    overlaps(a*side+b*normal,p.speed,size.half+span*u+edge*w)&&
    Math.abs(b*side-a*normal)<=size.side+span*w+edge*u
}
