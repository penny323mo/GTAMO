/** M172. Metric outlines and junction nodes © OpenStreetMap contributors
 * (ODbL). Fitted markings and scope in design/roma/ferreira-crossings.md. */
import type {Faces,Props} from '../render/geometry.ts'
import {distance,type District,type Point,type Road} from '../world/types.ts'
import {frontage,islands} from './ferreira-stops.ts'

type Station=Pick<District,'paths'|'roads'|'crossings'>
type Line={id:number;ends:[number,number];via:[number,number][];mid:number;count:number}
// Shared node, platform footway and point. The west tip of F was trimmed
// clear of its service lane. Retain the path's original joint on the apron.
const joints:Record<number,[number,number,number]>={
 9740932281:[1060223401,-898.70,-333.32],9740932285:[1060223401,-907.91,-364.05],
 9740932286:[1060223402,-888.78,-332.49],9740932288:[1060223402,-898.78,-364.57],
 9740932289:[1060223402,-898.21,-369.23],9740932290:[1060223403,-880.68,-338.71],
 9740932294:[1060223403,-874.06,-379.87],9740932296:[1060223404,-886.31,-368.60],
 9740932297:[1060223405,-864.35,-330.66],9740932302:[1060223405,-856.83,-373.92]
}
// Midpoint from the first joint along the transfer axis. Fitted between
// kerbs using the corners of the complete 4 x 0.50 m bars, not their centres.
const lines:Line[]=[
 {id:1060223408,ends:[9740932281,9740932286],via:[[9740932306,820959421]],mid:4.95,count:6},
 {id:1060223409,ends:[9740932286,9740932290],via:[[9740932307,819904532]],mid:5.28,count:6},
 {id:1060223411,ends:[9740932290,9740932297],via:[[1942360497,751603543],[9740932308,183815523]],mid:6.96,count:10},
 {id:1060223412,ends:[9740932288,9740932285],via:[[1942360510,820959421]],mid:4.55,count:7},
 {id:1060223413,ends:[9740932296,9740932289],via:[[9733896120,819904532]],mid:6.42,count:7},
 {id:1060223414,ends:[9740932302,9740932294],via:[[9733896119,183815523],[9740932309,751603543]],mid:9.46,count:10},
]
const lanes:Record<number,Point[]>={...frontage,751603552:[[-882,-329.17],[-877.52,-337.14]]}
const same=(a:Point|undefined,b:Point)=>a?.[0]===b[0]&&a[1]===b[1]
const foot=(r:Road)=>r.kind==='footway'&&r.width===2.4&&!r.tunnel&&!r.bridge&&r.layer===0&&r.nodes.length===r.points.length
function match(d:Station,alt:ReadonlyMap<number,number>,replaced?:number){
 if(!d.paths.some(r=>r.id===1060223408))return
 const roads=new Map<number,Road>()
 for(const [key,points] of Object.entries(lanes)){
   const id=Number(key),rows=d.roads.filter(q=>q.id===id),r=rows[0]
   if(id===replaced||rows.length!==1||r.kind!=='service'||r.access!=='no'||r.bridge||r.tunnel||r.layer!==0||
     !r.oneway||r.lanes!==1||r.width!==3.8||r.nodes.length!==points.length||r.points.length!==points.length||
     !points.every((p,i)=>same(r.points[i],p)&&alt.get(r.nodes[i])===0))return
   roads.set(id,r)
 }
 for(const {id,ends,via} of lines){
   const paths=d.paths.filter(p=>p.id===id),p=paths[0]
   if(paths.length!==1||!foot(p)||p.nodes.length!==via.length+2)return
   for(const [j,n] of ends.entries()){
     const [way,x,z]=joints[n],i=j?p.nodes.length-1:0
     const join=d.paths.filter(r=>r.id===way),q=join[0]
     if(p.nodes[i]!==n||!same(p.points[i],[x,z])||join.length!==1||!foot(q)||!same(q.points[q.nodes.indexOf(n)],[x,z]))return
   }
   for(const [j,[n,way]] of via.entries()){
     const road=roads.get(way)!,a=p.points[j+1],m=d.crossings.filter(q=>q.id===n)
     if(!a||p.nodes[j+1]!==n||!same(road.points[road.nodes.indexOf(n)],a)||m.length!==1||
       m[0].crossing==='traffic_signals'||!same(m[0].p,a))return
   }
 }
 return roads
}
const white=0xeeede5
/** Append once to Avenue's existing asphalt and instanced paint. Generic
 * Avenue furniture skips service bays. Leave the public road zebra alone. */
export function paintFerreiraCrossings(streets:Faces,paint:Pick<Props,'stripe'>,d:Station,alt:ReadonlyMap<number,number>,replaced?:number){
 const roads=match(d,alt,replaced)
 if(!roads)return
 const f=islands[792954602],e=islands[792954599],cd=islands[792954600],ab=islands[792954601]
 // Use the facing edges of adjacent islands, 4 mm below the bus ribbons.
 // A small return meets the existing F footway on its clipped west side.
 const turn=lanes[792954597]
 const lip:Point=[(f[16][0]+turn[9][0])/2,(f[16][1]+turn[9][1])/2]
 streets.polygon([f[15],f[16],turn[8]],-.012,2.05)
 streets.polygon([...f.slice(0,9),...e.slice(15,23),lip,f[16]],-.012,2.05)
 streets.polygon([...e.slice(27),...e.slice(0,7),...cd.slice(16,30)],-.012,2.05)
 streets.polygon([...cd.slice(29),...cd.slice(0,16),...ab.slice(11),...ab.slice(0,3)],-.012,2.05)
 for(const {ends:[from,to],via,mid,count} of lines){
   const [,x,z]=joints[from],[,bx,bz]=joints[to]
   const len=Math.hypot(bx-x,bz-z),u=(bx-x)/len,v=(bz-z)/len
   // Average undirected carriageway tangents at a paired crossing. Project
   // the 1 m pitch onto the path so the gaps do not shrink at oblique bays.
   let dx=0,dz=0
   for(const [n,id] of via){
     const road=roads.get(id)!,i=road.nodes.indexOf(n)
     const a=road.points[Math.max(0,i-1)],b=road.points[i+1]
     const l=b[0]-a[0],r=b[1]-a[1],sign=Math.sign(u*r-v*l)/distance(a,b)
     dx+=l*sign;dz+=r*sign
   }
   const pitch=Math.hypot(dx,dz)/(u*dz-v*dx)
   for(let i=0;i<count;i++){
     const t=mid+(i-(count-1)/2)*pitch
     paint.stripe(x+u*t,.003,z+v*t,4,.50,white,Math.atan2(-dz,dx))
   }
 }
 // The two straight south-facing approaches have visible transverse bars.
 // Leave clearance at the closest skewed zebra corner as well as the centre.
 for(const [id,n] of [[819904532,9740932307],[183815523,9740932308]]){
   const road=roads.get(id)!,i=road.nodes.indexOf(n)
   const a=road.points[i-1],b=road.points[i],length=distance(a,b)
   const u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
   paint.stripe(b[0]-5.35*u,.003,b[1]-5.35*v,road.width-.70,.50,white,Math.atan2(u,v))
 }
}
