// © OpenStreetMap contributors, ODbL 1.0. Way 1072953222 v2 in the
// 2026-12-25 Macau extract. See design/roma/zone-b/nam-van-crossing.md.
import {Mesh,MeshStandardMaterial} from 'three'
import {ribbonData,type Elevations,type RoadKernel} from '../world/street.ts'
import {mix,type Point,type Road} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'

// All longitudinal lines run east to west. A section runs from lake to sea.
type Line=[Point,Point]
const lake:Line=[[-905.66,350.85],[-1102.78,314.64]]
const sea:Line=[[-909.25,370.64],[-1106.37,334.43]]
const ways:[number,number,number,Line][]=[
 [138279930,518464514,518464520,[[-907.99,363.69],[-1105.11,327.48]]],
 [138279927,518463823,518463851,[[-1103.48,318.47],[-906.36,354.69]]],
]

function original(roads:readonly Road[],alt:Elevations,replaced?:number){
 const pair:Road[]=[]
 for(const [id,start,end,points] of ways){
   const rows=roads.filter(r=>r.id===id)
   if(rows.length!==1||replaced===id)return
   const [r]=rows
   if(!r.bridge||r.tunnel||r.layer!==1||!r.oneway||r.lanes!==2||r.kind!=='primary'||
      r.width!==6.95||r.widthSource!=='lanes'||r.surface!=='asphalt'||
      r.nodes.length!==2||r.nodes[0]!==start||r.nodes[1]!==end||alt.get(start)!==0||alt.get(end)!==0||
      r.points.length!==2||points.some(([x,z],i)=>r.points[i]?.[0]!==x||r.points[i]?.[1]!==z))return
   pair.push(r)
 }
 return pair
}

type Section=(t:number,u:number,y:number)=>V
type Profile=[fraction:number,height:number,tint:number][]
const concrete=0xacaaa2,edge=0xc8c6bc,gutter=0x4b5457,basalt=0x747e7d,steel=0xa5b0b2

// A solid section. Panel joints replace part of the top surface, so there
// are no co-planar decals. The same two end profiles also close both cheeks.
function margin(f:Form,a:Line,b:Line,profile:Profile):Section{
 const at:Section=(t,u,y)=>{
   const pos=(i:number)=>mix(mix(a[0][i],a[1][i],t),mix(b[0][i],b[1][i],t),u)
   return [pos(0),y,pos(1)]
 }
 const low=-.57,lo=profile[0][1],hi=profile[profile.length-1][1]
 // Use the same stations on both sides of every edge, including the
 // soffit and gutters. A long diagonal meeting shorter faces can crack
 // after the GPU rounds the coordinates to the viewport.
 for(let j=0;j<16;j++){
   const l=j/16,r=(j+1)/16,seam=r-.00016
   for(const [start,end,shade] of [[l,seam,.96+.024*(j*7%5)],[seam,r,.45]]){
     for(let i=1;i<profile.length;i++){
       const [u,y,tint]=profile[i-1],[v,h]=profile[i]
       f.quad(at(start,u,y),at(end,u,y),at(end,v,h),at(start,v,h),tint,tint===concrete?shade:1)
       f.quad(at(start,v,low),at(end,v,low),at(end,u,low),at(start,u,low),gutter)
       if(start===0)f.quad(at(0,u,y),at(0,v,h),at(0,v,low),at(0,u,low),basalt)
       if(end===1)f.quad(at(1,v,h),at(1,u,y),at(1,u,low),at(1,v,low),basalt)
     }
     f.quad(at(start,0,low),at(end,0,low),at(end,0,lo),at(start,0,lo),basalt)
     f.quad(at(start,1,hi),at(end,1,hi),at(end,1,low),at(start,1,low),basalt)
   }
 }
 return at
}

// Narrow seaward coping with a round top rail and a recessed middle rail.
// The centres stand inside the mapped outline even at the end returns.
function rail(f:Form,at:Section){
 const p=(t:number,y:number)=>at(t,.958,y)
 for(let j=0;j<=72;j++){
   const t=.001+.998*j/72
   f.pipe(p(t,.245),p(t,1.185),.052,.041,0x69787f,6,false)
   f.pipe(p(t,.238),p(t,.322),.084,.047,basalt,6,false)
 }
 for(const [y,r] of [[.713,.031],[1.185,.055]]){
   f.pipe(p(.001,y),p(.999,y),r,r,steel,8)
 }
}

// Keep the stock parapets, kerbs and paint. Reflectors stand behind the
// parapet, never on top of its road-facing plane or inside a driving lane.
function reflectors(f:Form,at:Section){
 for(const u of [.12,.88])for(let i=1;i<=16;i++){
   const t=i/17
   f.pipe(at(t,u,.11),at(t,u,.992),.047,.041,basalt,5,false)
   f.pipe(at(t,u,.945),at(t,u,1.039),.063,.059,0xe7a252,6)
 }
}

export function createNamVanCrossing(roads:readonly Road[],alt:Elevations,kernel:RoadKernel,replaced?:number){
 const pair=original(roads,alt,replaced)
 if(!pair)return
 // Read the very same float32 corners as Avenue, including the slight skew
 // at each abutment. The eastbound road's points are in reverse order.
 const [w,e]=pair.map(r=>ribbonData(kernel,r,alt,-r.width/2,r.width/2))
 if([w,e].some(s=>s.length!==14||!s.every(Number.isFinite)))return
 const line=(s:Float32Array,i:number,j:number):Line=>[[s[i],s[i+2]],[s[j],s[j+2]]]
 const f=new Form()
 margin(f,lake,line(e,7,0),[[0,.119,edge],[.24,.139,concrete],[.55,.139,basalt],[.67,.055,gutter],[1,.055,0]])
 const centre=margin(f,line(e,10,3),line(w,3,10),[
   [0,.047,gutter],[.08,.047,basalt],[.101,.163,edge],[.138,.185,concrete],
   [.862,.185,edge],[.899,.163,basalt],[.92,.047,gutter],[1,.047,0],
 ])
 const apron=margin(f,line(w,0,7),sea,[
   [0,.052,gutter],[.06,.052,basalt],[.075,.126,edge],[.123,.128,concrete],
   [.87,.128,gutter],[.895,.113,basalt],[.914,.238,edge],[.935,.258,concrete],[1,.258,0],
 ])
 rail(f,apron)
 reflectors(f,centre)
 const mesh=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.09}))
 mesh.name='Nam Van · bridge margins'
 mesh.receiveShadow=true
 return mesh
}
