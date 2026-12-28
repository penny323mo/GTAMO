// Auxiliary layers for the cached north-up radar. Coordinates are metres in
// the same NAPE frame as the ground mesh (© OpenStreetMap contributors).
import type {AtlasPlane} from '../world/atlas.ts'
import type {District,Point,Road} from '../world/types.ts'
import {romaCurb,type Side} from '../roma/furnish-layout.ts'
import {romaBays,type RomaBay} from '../roma/parked-layout.ts'
import {westBays} from '../roma/roma-west-layout.ts'
import {eastEnd,mappedWest,stationsWest,westBack,westCrossings,westEdge,westEnd,westSign} from '../roma/roma-west-profile.ts'
import {eastReturn,facadeZ,roadEdge,westReturn} from '../roma/road-profile.ts'
import {crossings} from '../roma/plaza-profile.ts'
import {plazaWays} from '../roma/plaza-data.ts'
import {bridgeAxis,eastEnd as farBank,eastRim,firstRow,halfWalk,lastRow,tileEdge,westEnd as nearBank,westRim,xianKerb} from '../roma/xian-waterfront-profile.ts'

const walk='#65828b',path='#84c6ae',deck='#ffe1a1',zebra='#c3ecd7'
const asphalt='#c0ccd1',kerb='#233e50'
// Bounds and path widths mirror roma-west-refuge and plaza-green. The geometry
// test checks each command against those modules without importing their meshes
// or materials into this 2D layer.
const westAxis=(z:number)=>-5.015+z*.00432
const beds=[[-63.34,-15.94],[-11.64,-5.86],[5.03,9.01],[13.35,60.37]]
const parkWidth=(id:number)=>id===405596060||id===1115724761||id===1124600581?6.05:2.34
const same=(a:Point,b:Point)=>a[0]===b[0]&&a[1]===b[1]
const span=(r:Road,p:Point,q:Point)=>r.bridge&&!r.tunnel&&r.layer===1&&r.points.length===2&&same(r.points[0],p)&&same(r.points[1],q)
function trace(g:CanvasPath,p:Point[]){
 g.moveTo(...p[0])
 for(let i=1;i<p.length;i++)g.lineTo(...p[i])
}
// Keep the two fixed blocks in world coordinates. The native path replaces
// the point lists, so the cache retains no extra chart, transform or district.
function geometry(lines:Point[][],closed=true){
 if(typeof Path2D==='undefined')return lines
 const shape=new Path2D()
 for(const p of lines){trace(shape,p);if(closed)shape.closePath()}
 return shape
}
type Edge=(x:number,s:Side)=>number
function outline(stations:(s:Side)=>number[],edge:Edge,wall:Edge,bays:RomaBay[],marks:number[]){
 const side=(s:Side)=>{
  const x=stations(s),rim=x.map((v):Point=>[v,edge(v,s)])
  const foot=rim.concat(x.reverse().map((v):Point=>[v,wall(v,s)]))
  return {foot,rim}
 }
 const n=side('north'),s=side('south')
 const parking=bays.map(({x,z,width,depth,yaw,kind})=>{
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const corner=(i:number,j:number):Point=>[x+(c*i*width+s*j*depth)/2,z+(c*j*depth-s*i*width)/2]
  return {bike:kind==='scooter',corners:[corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)]}
 })
 // The two blocks use slightly different setbacks. Keep the full band
 // inside the tightest point of each bend, as in the street paint.
 const stripes=marks.map(x=>{
  const width=x<0?2.76:2.87,offset=x<0?.28:.27
  const a=x-width/2,b=x+width/2
  const n=Math.max(edge(a,'north'),edge(b,'north'))+offset
  const s=Math.min(edge(a,'south'),edge(b,'south'))-offset
  const points:Point[]=[[x,n],[x,s]]
  return {points,width}
 })
 const baysFor=(bike:boolean)=>geometry(parking.filter(p=>p.bike===bike).map(p=>p.corners))
 return {walks:[geometry([n.foot]),geometry([s.foot])],rims:[geometry([n.rim],false),geometry([s.rim],false)],
  road:geometry([n.rim.concat(s.rim.slice().reverse())]),cars:baysFor(false),bikes:baysFor(true),stripes}
}
// Only the static geometry is shared. No references to a district, canvas
// or moving vehicles survive a change of scene. Occupancy is never inferred.
let west:ReturnType<typeof outline>|undefined,east:typeof west
const westOutline=()=>west??=outline(stationsWest,(x,s)=>westSign(s)*westEdge(x,s),
 (x,s)=>westSign(s)*westBack(x,s),westBays(),westCrossings)
const eastOutline=()=>east??=outline(()=>[westReturn,...Array.from({length:130},(_,i)=>i+4),eastReturn],
 roadEdge,facadeZ,romaBays(romaCurb),[9.17,123.41])

export function romaRadar(g:CanvasRenderingContext2D,d:District,plane:AtlasPlane){
 const [x,z]=plane.metric([plane.width/2,plane.height/2])
 const reach=Math.hypot(plane.width,plane.height)*.5/plane.scale
 const near=(a:number,b:number,c:number,e:number)=>x+reach>a&&x-reach<b&&z+reach>c&&z-reach<e
 if(!near(-222,163,-151,228))return
 const w=near(-151,-10,-18,15)?d.roads.find(mappedWest):undefined
 const e=near(0,138,-18,15)?d.roads.find(r=>r.id===170528195&&r.oneway&&!r.tunnel&&!r.bridge&&
    !r.layer&&r.nodes.length===7&&r.nodes[0]===1816987771&&r.nodes[6]===518488395):undefined
 const way=(id:number,node:number)=>d.roads.some(r=>r.id===id&&r.width===6.95&&r.layer===0&&
    !r.tunnel&&!r.bridge&&r.nodes.includes(node))
 const median=near(-14,4,-64,61)&&d.roads.some(mappedWest)&&way(173873588,5171899571)&&way(41896782,5171899570)
 const plaza=near(-222,-145,-151,228)&&d.paths.some(r=>r.id===405596060&&!r.tunnel)
 const pool=near(134,163,firstRow,lastRow)&&way(297728952,4183919159)
 if(!(w||e||median||plaza||pool))return
 const blocks:ReturnType<typeof outline>[]=[]
 if(w)blocks.push(westOutline())
 if(e)blocks.push(eastOutline())

 function draw(shape:ReturnType<typeof geometry>,ink:string,width=0){
  if(width){g.lineWidth=width;g.strokeStyle=ink}
  else g.fillStyle=ink
  if(Array.isArray(shape)){
   g.beginPath()
   for(const p of shape){trace(g,p);if(!width)g.closePath()}
   if(width)g.stroke()
   else g.fill()
  }else if(width)g.stroke(shape)
  else g.fill(shape)
 }
 function fill(p:Point[],ink:string){
  g.beginPath();trace(g,p);g.closePath();g.fillStyle=ink;g.fill()
 }
 function line(p:Point[],ink:string,width:number){
  g.beginPath();trace(g,p);g.lineWidth=width;g.strokeStyle=ink;g.stroke()
 }
 function ground(){
  for(const block of blocks)for(const foot of block.walks)draw(foot,walk)
  if(plaza){
   // Match both lawn meshes in plaza-walk, including the southern basin.
   fill([[-214.8,-143.2],[-161.3,-143.2],[-161.3,140.4],[-214.6,140.5]],'#39735d')
   fill([[-216.9,163.2],[-155.5,163.2],[-155.5,224.8],[-217.2,224.8]],'#39735d')
  }
  if(pool){
   fill([[xianKerb(firstRow),firstRow],[westRim(firstRow),firstRow],[westRim(-3.8),-3.8],
     [westRim(1.88),1.88],[westRim(88.18),88.18],[tileEdge(88.18),88.18],
     [tileEdge(lastRow),lastRow],[xianKerb(lastRow),lastRow]],walk)
   fill([[eastRim(8.33),8.33],[161.26,8.33],[161.26,77.15],[eastRim(77.15),77.15]],walk)
  }
 }
 function paths(){
  g.lineCap='butt'
  if(plaza){
   for(const r of d.paths){
    if(plazaWays[r.id]&&!r.tunnel&&!r.bridge&&r.id!==297728776&&!crossings.some(s=>r.id===s.id))
     line(r.points,path,parkWidth(r.id))
   }
   for(const [z,depth] of [[-148.21,5.6],[144.72,1.88],[164.96,5.1],[225.39,2.53]])line([[-218,z],[-155,z]],path,depth)
   for(const [x,z,r] of [[-185.83,36.4,11.7],[-186.23,-78.01,7.22]]){
    g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fillStyle='#99cbb9';g.fill()
   }
   for(const s of crossings)if(d.paths.some(r=>r.id===s.id&&span(r,s.p,s.q)))line([s.p,s.q],deck,s.width)
  }
  if(pool){
   for(const r of d.paths){
    if(r.tunnel)continue
    if(r.id===708184476&&r.points.length===2&&same(r.points[0],[137.67,-1.46])&&same(r.points[1],[161.37,-1.48]))
     fill([[152.22,-3.72],[158.7,-3.72],[158.7,1.8],[152.22,1.8]],deck)
    if(r.id===417921689&&span(r,[152.52,73.61],[159.27,73.56]))
     line([[nearBank,bridgeAxis(nearBank)],[farBank,bridgeAxis(farBank)]],deck,halfWalk*2)
   }
  }
  g.lineCap='round'
 }
 // Only the two short ends retain the OSM lane width. A full-width line
 // along the street would cover the inset kerb at the garage entrances.
 function ends(r:Road,ink:string,width:number){
  if(r!==w&&r!==e)return false
  g.lineCap='butt'
  line([r.points[0],[r===w?westEnd:westReturn,0]],ink,width)
  line([[r===w?eastEnd:eastReturn,0],r.points[r.points.length-1]],ink,width)
  g.lineCap='round'
  return true
 }
 function surface(){
  g.lineCap='butt'
  for(const {road,cars,bikes,rims,stripes} of blocks){
   draw(road,asphalt)
   draw(cars,'#718fa9');draw(bikes,'#508798')
   for(const rim of rims)draw(rim,kerb,.65)
   for(const p of stripes)line(p.points,zebra,p.width)
  }
  if(median){
   for(const [a,b] of beds)line([[westAxis(a),a],[westAxis(b),b]],'#60ae7c',2.66)
   for(const r of d.paths)if((r.id===533034775||r.id===533034774)&&!r.tunnel)line(r.points,zebra,2.15)
  }
  if(pool||plaza)for(const {id,p:[x,z]} of d.crossings){
   if((pool&&id===4183919159)||(plaza&&(id===4212647128||id===9763200073)))line([[x-3.7,z],[x+3.7,z]],zebra,2.45)
  }
  g.lineCap='round'
 }
 return {ground,paths,ends,surface}
}
