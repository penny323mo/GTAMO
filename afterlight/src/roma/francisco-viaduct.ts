// © OpenStreetMap contributors, ODbL 1.0. Geometry and photo review in
// design/francisco-viaduct.md. No source photos are loaded or distributed.
import {trackDeck} from '../render/camera-deck.ts'
import {DoubleSide,Mesh,MeshStandardMaterial} from 'three'
import {distance,mix,projectToSegment,type Road} from '../world/types.ts'
import {ribbonData,type Elevations,type RoadKernel} from '../world/street.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'

const west=183827690,returning=183827699,praia=206853635,lisboa=714482012,walk=192182411
const flyover=[west,returning,praia,lisboa]
// Node, x, z, game grade in mm. A different extract must be reviewed before
// reusing the asymmetric branch openings, staggered piers or shared edges.
const pins:Record<number,number[]>={
 183827690:[5219295333,-583.83,-470,0, 7038644798,-683.42,-449.03,5200, 9534939289,-701.34,-447.61,5200, 247812502,-708.38,-448.24,4889],
 183827699:[6716153009,-736.04,-498.27,0, 6604270601,-737.45,-492.76,597, 6604270609,-737.91,-487.09,1194,
  1516025668,-737.43,-481.44,1790, 6604270610,-736.02,-475.92,2388, 518452557,-733.72,-470.71,2986,
  4864174420,-730.6,-465.94,3585, 6604270612,-726.73,-461.74,4184, 6604270611,-722.22,-458.24,4784,
  4864175221,-717.2,-455.52,5200, 5108450196,-711.81,-453.66,5200, 2027471614,-706.17,-452.7,5200,
  6604270613,-697.78,-451.94,5200, 2027471619,-684.37,-452.96,5200, 5219295332,-584.61,-474.03,0],
 206853635:[247812502,-708.38,-448.24,4889, 4864174419,-715.23,-450.03,5200, 4864175225,-721.67,-452.94,5200,
  6604270608,-727.55,-456.86,5182, 4864175224,-732.7,-461.72,4438, 4864175223,-736.94,-467.35,3698,
  247812503,-740.2,-473.61,2957, 6604270600,-742.36,-480.33,2216, 247812504,-743.38,-487.3,1476,
  6604270599,-743.21,-494.33,738, 6604270596,-742.3,-501.3,0],
 714482012:[247812502,-708.38,-448.24,4889, 7038644796,-718.4,-446.81,3826, 2027471585,-754.02,-439.12,0],
 192182411:[2027471581,-739.12,-423.26,0, 3100110247,-741.57,-428.47,0, 7684336894,-757.76,-462.92,0, 518456521,-765.21,-479.69,0],
}
function match(rows:readonly Road[],id:number,alt?:Elevations){
 const found=rows.filter(r=>r.id===id)
 if(found.length!==1)return
 const [r]=found,p=pins[id]
 if(!r.bridge||r.tunnel||r.nodes.length*4!==p.length||r.points.length!==r.nodes.length)return
 for(let i=0;i<r.nodes.length;i++){
   const n=r.nodes[i],j=i*4
   if(n!==p[j]||r.points[i][0]!==p[j+1]||r.points[i][1]!==p[j+2]||
     (alt&&Math.round((alt.get(n)??NaN)*1000)!==p[j+3]))return
 }
 if(id===walk)return r.layer===2&&r.kind==='footway'&&r.width===2.4&&r.widthSource==='estimated'?r:undefined
 const two=id===west||id===lisboa
 if(r.kind==='primary'&&r.layer===1&&r.oneway&&r.lanes===(two?2:1)&&r.width===(two?6.95:3.8)&&
   r.widthSource==='lanes'&&r.surface==='asphalt'&&r.foot==='no')return r
}

// Move along the same mitered transverse sections as the asphalt. Distances
// below are metres on the centreline, with signed transverse offsets.
type At=(s:number,offset:number,dy:number)=>V
type Span={lo:number;hi:number;at:At}
function spans(kernel:RoadKernel,r:Road,h:Elevations){
 const strip=ribbonData(kernel,r,h,-r.width/2,r.width/2)
 const rows:Span[]=[]
 let lo=0
 for(let i=1;i<r.points.length;i++){
   const start=lo,len=distance(r.points[i-1],r.points[i]),j=(i-1)*7
   const at:At=(s,offset,dy)=>{
     const t=(s-start)/len,u=.5+offset/r.width
     const value=(k:number)=>mix(mix(strip[j+k],strip[j+k+7],t),mix(strip[j+k+3],strip[j+k+10],t),u)
     return [value(0),value(1)+dy,value(2)]
   }
   rows.push({lo,hi:lo+len,at})
   lo+=len
 }
 return rows
}
const concrete=0xb9b4a8,lip=0xd5cfc0,shadow=0x686967,steel=0xb1b9bd,iron=0x495254
function band(f:Form,at:At,a:number,b:number,u:number,y:number,v:number,h:number,color:number,gain=1){
 f.quad(at(a,u,y),at(b,u,y),at(b,v,h),at(a,v,h),color,gain)
}

// Pairs of ranges measured from each way's first node. Never put a wall on
// the common centre of the east approach or across the three-way fork.
const margins:Record<number,[number,number,number][]>={
 [west]:[[-1,1,126.4]],
 [returning]:[[-1,1,185.5],[1,1,60.5]],
 [praia]:[[-1,12.45,69.5],[1,5.4,69.5]],
 [lisboa]:[[-1,.34,45.5],[1,12.1,45.5]]
}
// Over the first 12.45 m the Praia Grande arm diverges above a lower
// through lane. Trim its concealed inner web back to the gore. A full-width
// casting here would hang over the Lisboa exit as its grade falls away.
function diverge(r:Road,row:Span):Span[]{
 if(r.id!==praia||row.lo>=12.45)return [row]
 const {lo,hi,at}=row
 const start=Math.max(4.6,lo),end=Math.min(12.45,hi),half=r.width/2+.22
 const inner=lo===0?2.01:1.11,outer=hi<12.45?1.11:-half
 const web:At=(s,u,y)=>at(s,mix(mix(inner,outer,(s-start)/(end-start)),half,.5+u/(2*half)),y)
 const result=[{lo:start,hi:end,at:web}]
 if(end<hi)result.push({lo:end,hi,at})
 return result
}

// Local soffit haunches above the Rodrigo Rodrigues U-turn (1125564093).
// Stations and depths are game estimates in metres. The normal casting
// depth is restored over the bearing tables. Only the underside is split.
const haunches:Record<number,[number,number][]>={
 [west]:[[64,.73],[68.5,.36],[72,.43],[79,.73]],
 [returning]:[[108,.61],[113.75,.47],[115.75,.445],[120,.61]]
}
function slab(f:Form,edge:number,{lo,hi,at}:Span,d:number,far:boolean){
 const shoulder=edge-.63
 // A shallow pier table, sloping cheeks, drip edge and narrow casting lines.
 band(f,at,lo,hi,-shoulder,-d,shoulder,-d,0x99958d)
 for(const side of [-1,1]){
   const e=side*edge,a=side*shoulder,b=side*(edge+.22)
   band(f,at,lo,hi,a,-d,b,-.34,0xa69f94)
   band(f,at,lo,hi,b,-.34,b,-.036,concrete)
   band(f,at,lo,hi,b,-.036,e,-.036,lip)
   band(f,at,lo,hi,e,-.036,e,-.008,shadow)
   if(!far){
     const seam=side*(shoulder-.23)
     band(f,at,lo,hi,seam,-d-.008,seam+side*.048,-d-.008,shadow)
     band(f,at,lo,hi,b+side*.006,-.265,b+side*.006,-.23,shadow)
     // Fine board joints and rain marks are geometry on the haunch. Keep
     // them below the weathering lip and out of the asphalt depth range.
     const n=Math.ceil((hi-lo)/2.6)
     for(let i=0;i<n;i++){
       const p=mix(lo,hi,i/n),q=mix(lo,hi,(i+1)/n)
       const l=side*(edge+.227)
       band(f,at,p,q,l,-.214,l,-.047,0xb4ad9f,.89+.12*Math.sin(.72*p))
       band(f,at,p,p+.038,l,-.33,l,-.046,0x88837b)
       const u=side*(shoulder+.11)
       band(f,at,p,p+.036,u,-d+.039,b,-.347,0x817c74)
     }
   }
 }
}

function deck(f:Form,r:Road,{lo,hi,at}:Span,far:boolean){
 const edge=r.width/2,d=r.id===returning?.61:r.id===praia?.65:r.id===lisboa?.69:.73
 let a=lo,depth=d
 for(const [b,next] of haunches[r.id]??[]){
   if(b<=lo||b>=hi)continue
   // Keep the lip continuous as the cheeks and casting lines taper.
   const section:At=(s,u,y)=>at(s,u,y>=-.036?y:
     -.036+(y+.036)*(mix(depth,next,(s-a)/(b-a))-.036)/(d-.036))
   slab(f,edge,{lo:a,hi:b,at:section},d,far)
   a=b;depth=next
 }
 slab(f,edge,{lo:a,hi,at},d,far)
 for(const [side,start,end] of margins[r.id]){
   const a=Math.max(start,lo),b=Math.min(end,hi)
   if(b-a<.01)continue
   const out=(edge+.22)*side,inside=(edge-.07)*side,line=(edge+.073)*side
   band(f,at,a,b,inside,-.028,inside,.235,concrete)
   band(f,at,a,b,inside,.235,out,.235,lip)
   band(f,at,a,b,out,.235,out,-.036,concrete)
   if(far)continue
   const paint=side*(edge-.20)
   band(f,at,a,b,paint,.004,paint-side*.105,.004,0xf1c65d)
   for(const [h,radius] of [[.48,.037],[.746,.038],[1.01,.057]]){
     f.pipe(at(a,line,h),at(b,line,h),radius,radius,steel,6,false)
   }
   const count=Math.ceil((b-a)/2.34)
   for(let i=0;i<=count;i++){
     // The next miter starts with its own post.
     if(i===count&&b<end)continue
     const s=mix(a,b,i/count)
     f.pipe(at(s,line,.223),at(s,line,1.01),.073,.049,0x929ea4,5,false)
     f.pipe(at(s,line,.23),at(s,line,.302),.109,.087,iron,5,false)
   }
 }
 if(far)return
 if(r.lanes===2)for(let j=2;j<hi;j+=5.6){
   const a=Math.max(j,lo),b=Math.min(hi,j+2.25)
   if(b-a>.025)band(f,at,a,b,-.049,.006,.049,.006,0xeeeae1)
 }
 if(hi-lo>26){
   // Paint the whole arrow on the grade instead of intersecting the soffit.
   const s=mix(lo,hi,.44)
   band(f,at,s-1.5,s+1.5,-.11,.014,.11,.014,0xeeeae1)
   for(const sign of [-1,1])f.quad(at(s+.48,.69*sign,.014),at(s+1.62,0,.014),
     at(s+1.24,0,.014),at(s+.35,.48*sign,.014),0xeeeae1)
 }
}

// Candidate centreline stations and lateral offsets. The adjacent one-way
// arms share supports over their overlap. No pier is generated by spacing
// alone. Mapped roads and paved paths below remain open.
const supports:Record<number,[number,number][]>={
 [west]:[[22,1.2],[43,1.2],[63,1.1],[84,.2],[106,.4],[123,.1]],
 [returning]:[[19,.45],[39,.2],[66,.3]],
 [praia]:[[28,.3],[51,.2]],
 [lisboa]:[[17,-.1],[33,0]],
 [walk]:[[6,0],[32,0],[49.5,0],[61.7,0]]
}
function piers(f:Form,r:Road,rows:Span[],obstacles:Obstacle[],far:boolean){
 for(const [s,offset] of supports[r.id]){
   const {at}=rows.find(p=>p.lo<=s&&s<=p.hi)!
   const [x,y,z]=at(s,offset,0),[u,,v]=at(s+1,offset,0)
   const yaw=Math.atan2(z-v,u-x),c=Math.cos(yaw),sn=Math.sin(yaw)
   const height=y-.51,waist=Math.max(.18,height-.71),head=r.width*.69
   const ring=(h:number,w:number,d:number):V[]=>[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
     .map(([a,b])=>[x+c*a*w+sn*b*d,h,z-sn*a*w+c*b*d])
   const lift=(a:V[],b:V[],color:number)=>{
     for(let k=0;k<4;k++){
       const j=(k+1)%4
       f.quad(a[k],b[k],b[j],a[j],color,k%2?.89:1)
     }
   }
   const shaft=ring(waist,1.02,1.09),table=ring(height-.125,1.24,head)
   if(far)lift(ring(-.05,1.08,1.14),shaft,0xb0aa9e)
   else{
     const foot=ring(-.05,1.08,1.14)
     for(let k=0;k<4;k++){
       const j=(k+1)%4
       const a=f.vertex(foot[k],0x817d76),b=f.vertex(shaft[k],0xb2ada0)
       const e=f.vertex(shaft[j],0xb2ada0),g=f.vertex(foot[j],0x817d76)
       f.tri(a,b,e);f.tri(a,e,g)
     }
   }
   lift(shaft,table,0x9f9a91)
   lift(table,ring(height,1.24,head),shadow)
   if(!far){
     lift(ring(-.03,1.23,1.28),ring(.135,1.15,1.2),0x706f6b)
     lift(ring(.135,1.15,1.2),ring(.18,1.08,1.14),0x9e9b92)
     obstacles.push({x,z,width:1.23,depth:1.28,height,yaw})
   }
 }
}

// The covered footbridge is a visual structure only. It has its own OSM
// line and never supplies collision floor, routing or stairs.
function gallery(f:Form,{lo,hi,at}:Span,far:boolean){
 const w=1.42
 band(f,at,lo,hi,-w,-.59,w,-.59,0x686e70)
 band(f,at,lo,hi,-w,2.91,w,2.91,0xa7b4b4)
 for(const sign of [-1,1]){
   const e=sign*w,window=sign*(w-.07)
   band(f,at,lo,hi,e,-.59,e,.18,0xaab4b3)
   band(f,at,lo,hi,e,2.73,e,2.91,0x515d62)
   const n=far?1:Math.ceil((hi-lo)/1.52)
   for(let i=0;i<n;i++){
     const a=mix(lo,hi,i/n),b=mix(lo,hi,(i+1)/n)
     const tint=.88+(i*7%5)*.034
     // A dark sill and a pale sky gradient across each glass bay. The
     // reflected roofline and steel braces continue across adjacent panes.
     const pane=(s:number,y:number,c:number)=>f.vertex(at(s,window,y),c,tint)
     const p=pane(a,.18,0x486467),q=pane(b,.18,0x486467)
     const u=pane(b,2.73,0xacc5c7),v=pane(a,2.73,0xacc5c7)
     f.tri(p,q,u);f.tri(p,u,v)
     if(far)continue
     band(f,at,a,a+.064,e,.16,e,2.75,iron)
     const g=window+.012*sign
     const light=(s:number)=>1.67+.55*Math.cos(s*.43)+.16*Math.sin(.78*s)
     f.quad(at(a,g,light(a)),at(b,g,light(b)),at(b,g,light(b)+.18),at(a,g,light(a)+.18),0x92afb2,tint)
     if(i%3===0)f.pipe(at(a,e,-.05),at(b,e,2.73),.038,.038,0xaeb8b9,5,false)
   }
   if(!far){
     for(const y of [-.48,-.12,.16,2.68])band(f,at,lo,hi,e+sign*.012,y,e+sign*.012,y+.055,iron)
     f.pipe(at(lo,e,-.64),at(hi,e,-.64),.075,.075,0x3a444a,5,false)
   }
 }
}

export function createFrancisco(roads:readonly Road[],paths:readonly Road[],alt:Elevations,kernel:RoadKernel,
    replaced?:number,far=false){
 const active:Road[]=[]
 for(const id of flyover){
   if(id===replaced)return
   const road=match(roads,id,alt)
   if(!road)return
   active.push(road)
 }
 const f=new Form(),obstacles:Obstacle[]=[]
 for(const r of active){
   const rows=spans(kernel,r,alt)
   for(const row of rows)for(const section of diverge(r,row))deck(f,r,section,far)
   piers(f,r,rows,obstacles,far)
 }
 const link=match(paths,walk)
 if(link){
   const rows=spans(kernel,link,new Map(link.nodes.map(id=>[id,7.38])))
   for(const row of rows)gallery(f,row,far)
   for(const {at,lo,hi} of [rows[0],rows[rows.length-1]]){
     const s=lo===0?lo:hi
     f.quad(at(s,-1.42,-.59),at(s,1.42,-.59),at(s,1.42,2.91),at(s,-1.42,2.91),0x55696c)
   }
   piers(f,link,rows,obstacles,far)
 }
 const g=f.geometry()
 g.setDrawRange(0,g.index!.count)
 const mesh=new Mesh(g,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.82,metalness:.07}))
 mesh.castShadow=mesh.receiveShadow=!far
 mesh.name=far?'Francisco · distant structure':'Francisco · structure'
 trackDeck(obstacles[0],active,alt)
 const clearance=link?[...active,link]:active
 return {mesh,obstacles,owns:(road:Road)=>active.includes(road),
   covered:(near:readonly Road[])=>flyover.every(id=>!!match(near,id)),
   under:(x:number,z:number)=>{
     if(x< -769||x> -578||z< -506||z> -417)return false
     for(const r of clearance)for(let i=1;i<r.points.length;i++)
       if(projectToSegment(x,z,r.points[i-1],r.points[i]).distance<r.width/2+1.6)return true
     return false
   }}
}
