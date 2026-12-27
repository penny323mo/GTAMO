/** Four parking-grade openings at Alameda Dr. Carlos d’Assumpção.
 * © OpenStreetMap contributors, ODbL 1.0. Game elevations, references
 * and limits in design/roma/plaza-drives.md. */
import type {Faces} from '../render/geometry.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Elevations} from '../world/street.ts'
import {distance,projectToSegment,type Point,type Road} from '../world/types.ts'
import type {Form,V} from './furnish-form.ts'

type Ramp={link:number;id:number;high:Point;low:Point;top:number;bottom:number;inbound:boolean}
const ramps:Ramp[]=[
 {link:347053167,id:347053164,high:[-216.59,88.64],low:[-216.7,62.57],top:3534818055,bottom:3534818069,inbound:true},
 {link:347053168,id:347053157,high:[-157.73,-89.26],low:[-157.61,-63.18],top:3534892109,bottom:3534892105,inbound:true},
 {link:347053169,id:347053152,high:[-217.39,-89.21],low:[-217.27,-63.13],top:3534892106,bottom:3534892103,inbound:false},
 {link:347053170,id:347053161,high:[-156.93,88.63],low:[-157.05,62.56],top:3534818067,bottom:3534818077,inbound:false},
]
const half=1.9,grade=.105
function frame({high,low}:Ramp){
 const len=distance(high,low),dx=(low[0]-high[0])/len,dz=(low[1]-high[1])/len
 const at=(d:number,r:number,h:number):V=>[high[0]+dx*d-dz*r,h,high[1]+dz*d+dx*r]
 return {len,dx,dz,at}
}

// Split only the triangles that run through each opening. This preserves
// the shoreline tessellation, all islands and UVs outside those triangles.
function trim(f:Faces,y:number,r:Ramp){
 const {len,dx,dz}=frame(r)
 const [[x,z],[xx,zz]]=[r.high,r.low]
 const xmin=Math.min(x,xx)-half,xmax=Math.max(x,xx)+half,zmin=Math.min(z,zz)-half,zmax=Math.max(z,zz)+half
 const clip=[
   ([u,v]:Point)=>half+(u-x)*dz-(v-z)*dx,
   ([u,v]:Point)=>half-(u-x)*dz+(v-z)*dx,
   ([u,v]:Point)=>(u-x)*dx+(v-z)*dz,
   ([u,v]:Point)=>len-(u-x)*dx-(v-z)*dz,
 ]
 const indices:number[]=[]
 for(let i=0;i<f.indices.length;i+=3){
   const a=f.indices[i],b=f.indices[i+1],c=f.indices[i+2]
   const p=a*3,q=b*3,s=c*3,v=f.xyz
   if(v[p+1]!==y||v[q+1]!==y||v[s+1]!==y||
      Math.max(v[p],v[q],v[s])<=xmin||Math.min(v[p],v[q],v[s])>=xmax||
      Math.max(v[p+2],v[q+2],v[s+2])<=zmin||Math.min(v[p+2],v[q+2],v[s+2])>=zmax){
     indices.push(a,b,c);continue
   }
   let poly:Point[]=[[v[p],v[p+2]],[v[q],v[q+2]],[v[s],v[s+2]]]
   const outside:Point[][]=[]
   for(const side of clip){
     const next:Point[]=[],rest:Point[]=[]
     let prev=poly[poly.length-1],d=side(prev)
     for(const curr of poly){
       const e=side(curr)
       if((d<0)!==(e<0)){
         const t=d/(d-e),corner:Point=[prev[0]+(curr[0]-prev[0])*t,prev[1]+(curr[1]-prev[1])*t]
         next.push(corner);rest.push(corner)
       }
       ;(e<0?rest:next).push(curr)
       prev=curr;d=e
     }
     poly=next
     if(poly.length<3)break
     if(rest.length>=3)outside.push(rest)
   }
   if(poly.length<3){indices.push(a,b,c);continue}
   const ux=v[q]-v[p],uz=v[q+2]-v[p+2],vx=v[s]-v[p],vz=v[s+2]-v[p+2]
   const det=ux*vz-vx*uz
   if(Math.abs(det)<1e-10)continue
   for(const ring of outside){
     const start=f.xyz.length/3
     for(const [x,z] of ring){
       const dx=x-v[p],dz=z-v[p+2],u=(dx*vz-dz*vx)/det,w=(ux*dz-uz*dx)/det
       // Preserve longitudinal asphalt grain as well as planar ground UVs.
       const uv=(i:number)=>f.uv[2*a+i]*(1-u-w)+f.uv[2*b+i]*u+f.uv[2*c+i]*w
       f.vertex(x,y,z,uv(0),uv(1))
     }
     const [ax,az]=ring[0]
     for(let j=1;j<ring.length-1;j++){
       const [bx,bz]=ring[j],[cx,cz]=ring[j+1]
       if(Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax))>1e-8)indices.push(start,start+j,start+j+1)
     }
   }
 }
 f.indices=indices
}

/** Called after the ground polygons, before the two meshes are committed.
 * A neighbouring tile may contain a grade without its above-ground feeder. */
export function openPlazaDrives(ground:Faces,water:Faces,roads:readonly Road[],alt:Elevations,replaced?:number,streets?:Faces){
 for(const r of ramps){
   if(replaced===r.link||replaced===r.id)continue
   const rows=roads.filter(o=>o.id===r.id)
   if(rows.length!==1)continue
   const road=rows[0],start=r.inbound?0:1,end=1-start
   if(!road.tunnel||road.bridge||road.layer!==-1||!road.oneway||road.kind!=='service'||
      road.width!==2*half||road.lanes!==1||road.nodes.length!==2||road.points.length!==2||
      road.nodes[start]!==r.top||road.nodes[end]!==r.bottom||
      distance(road.points[start],r.high)!==0||distance(road.points[end],r.low)!==0||
      alt.get(r.top)!==0||Math.abs((alt.get(r.bottom)??0)+grade*distance(r.high,r.low))>1e-6)continue
   trim(ground,-.024,r)
   trim(water,-1.7,r)
   const approach=roads.find(w=>w.id===r.link)
   if(!streets||!approach||approach.width!==half*2||approach.tunnel||approach.bridge||approach.layer!==0||
      approach.points.length<2||!approach.nodes.includes(r.top)||!approach.nodes.every(n=>alt.get(n)===0))continue
   // Both flat and graded strips have square ends. Remove the overhanging
   // wedge from the first and bridge the opposite corner at the seam.
   trim(streets,-.008,r)
   const {dx,dz}=frame(r),[x,z]=r.high
   const prev=r.inbound?approach.points.at(-2)!:approach.points[1]
   const length=distance(prev,r.high)
   if(length<.02)continue
   const u=(x-prev[0])/length,w=(z-prev[1])/length
   const turn=u*dz-w*dx
   if(Math.abs(turn)<1e-7)continue
   const radius=-half*Math.sign(turn)
   const seam=streets.xyz.length/3
   streets.vertex(x,-.008,z,0,0)
   streets.vertex(x-radius*dz,-.008,z+radius*dx,0,radius/2.05)
   streets.vertex(x-radius*w,-.008,z+radius*u,-Math.abs(turn)*half/2.05,radius/2.05)
   streets.indices.push(seam,seam+(turn>0?1:2),seam+(turn>0?2:1))
 }
}

// Keep the public route on the park side of the retaining wall. The two
// ramps on one side have distinct alignments, so each gets its own return.
const walks:Point[][]=[]
const links:[Point,Point][]=[
 [[-211.02,94.01],[-215.38,94.01]], [[-166.41,93.99],[-158.87,93.99]],
 [[-163.38,-100.87],[-159.14,-100.88]], [[-209.36,-100.89],[-215.2,-100.89]],
]
for(const sign of [1,-1]){
 const x=sign>0?-216.72:-156.97
 const route:Point[]=[[x,-145.74]]
 for(const dir of [-1,1]){
   const {high:[u]}=ramps.find(p=>Math.sign(p.high[1])===dir&&(p.high[0]< -186)===(sign>0))!
   const inner=u+sign*3.84
   const half:Point[]=[[x,131],[x,126],[x*.79+inner*.21,122],[x*.21+inner*.79,115],
     [inner,111],[inner,57],[x*.21+inner*.79,53],[x*.79+inner*.21,46],[x,42]]
   if(dir>0)half.reverse()
   for(const [a,z] of half)route.push([a,dir*z])
 }
 route.push([x,145.3])
 walks.push(route)
}
export function besideDriveWalk(x:number,z:number,r:number){
 if(Math.abs(z)>145.8||Math.min(Math.abs(x+214),Math.abs(x+160))>8+r)return false
 for(const route of walks)for(let j=1;j<route.length;j++){
   if(projectToSegment(x,z,route[j-1],route[j]).distance<1.27+r)return true
 }
 return links.some(([a,b])=>projectToSegment(x,z,a,b).distance<1.05+r)
}
const tile=0xd5cebd,basalt=0x62605d,ochre=0xd89f36,cap=0xb6b4a8,steel=0x697675
function paving(stone:Form){
 for(const line of walks)for(let j=1;j<line.length;j++){
   const a=line[j-1],b=line[j]
   const band=(u:number,v:number,y:number,color:number)=>{
     stone.quad([a[0]+u,y,a[1]],[b[0]+u,y,b[1]],[b[0]+v,y,b[1]],[a[0]+v,y,a[1]],color)
   }
   band(-1.26,1.26,-.002,tile)
   band(-1.25,-1.165,.001,basalt);band(1.165,1.25,.001,basalt)
   band(-.157,.157,.004,ochre)
 }
 for(const [[a,z],[b,v]] of links){
   const strip=(w:number,h:number,c:number)=>{
     stone.quad([a,h,z-w],[b,h,v-w],[b,h,v+w],[a,h,z+w],c)
   }
   strip(1.05,-.0007,tile)
   strip(.148,.003,ochre)
 }
}

type Position=(along:number,offset:number,height:number)=>V
function retainingWall(f:Form,body:Form,at:Position,len:number,side:number){
 const edge=(t:number,r:number,y:number)=>at(t,r*side,y)
 const start=.41
 for(let i=0;i<12;i++){
   const l=start+(len-start)*i/12,r=start+(len-start)*(i+1)/12
   const plinth=(t:number)=>edge(t,half,-grade*t-.132)
   const wall=(t:number)=>edge(t,half,.398)
   f.quad(plinth(l),wall(l),wall(r),plinth(r),i%3?0x928e84:0x9f9a90)
   f.quad(edge(l,2.17,-.061),edge(r,2.17,-.061),edge(r,2.17,.398),edge(l,2.17,.398),0x79786f)
   f.quad(wall(l),edge(l,2.17,.398),edge(r,2.17,.398),wall(r),cap)
   const c=i%2?0x76746c:0xc4973e
   body.quad(edge(l,1.894,.271),edge(l,1.894,.364),edge(r,1.894,.364),edge(r,1.894,.271),c)
   body.quad(edge(l,1.894,.398),edge(r-.012,1.894,.398),edge(r-.012,1.894,.46),edge(l,1.894,.46),cap)
   body.quad(edge(l,1.894,.46),edge(l,2.181,.46),edge(r-.012,2.181,.46),edge(r-.012,1.894,.46),cap)
   body.quad(edge(l,2.181,.46),edge(l,2.181,.397),edge(r-.012,2.181,.397),edge(r-.012,2.181,.46),0x8a8d85)
   if(i===0)f.quad(plinth(l),edge(l,2.17,-.14),edge(l,2.17,.398),wall(l),basalt)
   if(i%2===0||i===11){
     const d=i===11?r-.13:l+.13
     body.pipe(edge(d,2.039,.413),edge(d,2.039,.982),.046,.035,steel,6,false)
   }
 }
 for(const h of [.697,.976])body.pipe(edge(start+.079,2.039,h),edge(len-.065,2.039,h),.038,.038,steel,6)
}
// The route ends at a mapped parking node. surface() supports vehicles for
// half a road width beyond an end node. Keep the retaining return at the
// outer limit of that cap, so no solid cuts into the surveyed lane.
function throat(stone:Form,body:Form,lit:Form,at:Position,len:number,inbound:boolean){
 const d=len+half-.12,y=-grade*len
 const face=(m:Form,t:number,l:number,r:number,b:number,h:number,c:number)=>
   m.quad(at(t,l,b),at(t,l,h),at(t,r,h),at(t,r,b),c)
 // Enclose the shallow recess beneath the existing pedestrian deck.
 for(const sign of [-1,1]){
   const side=sign*half
   stone.quad(at(len,side,y-.15),at(len,side,.398),at(d,side,.398),at(d,side,y-.15),0x77746b)
   stone.quad(at(len,side,.398),at(len,side+.27*sign,.398),at(d,side+.27*sign,.398),at(d,side,.398),cap)
   stone.quad(at(len,side+.27*sign,.398),at(len,side+.27*sign,-.08),at(d,side+.27*sign,-.08),at(d,side+.27*sign,.398),0x78766f)
   for(const h of [.697,.976])body.pipe(at(len-.065,2.039*sign,h),at(d+.06,2.039*sign,h),.038,.038,steel,6)
   body.pipe(at(d+.06,2.039*sign,.36),at(d+.06,2.039*sign,.977),.046,.035,steel,6)
 }
 stone.quad(at(len,-half,y-.01),at(d,-half,y-.01),at(d,half,y-.01),at(len,half,y-.01),0x37383b)
 face(stone,d,-half,half,y-.08,y+1.9,0x181d22)
 face(stone,d,-half,half,y+1.9,.68,0x858178)
 face(stone,d+.24,-2.17,2.17,-.04,.68,0x827f72)
 stone.quad(at(d,-2.17,.68),at(d+.24,-2.17,.68),at(d+.24,2.17,.68),at(d,2.17,.68),cap)
 for(const side of [-2.17,2.17])stone.quad(at(d,side,-.08),at(d,side,.68),at(d+.24,side,.68),at(d+.24,side,-.08),cap)
 for(let j=0;j<16;j++){
   const l=-1.88+3.76*j/16,r=-1.88+3.76*(j+1)/16
   face(body,d-.012,l,r,y+1.9,y+2.02,j%2?0xe7b341:0x242a2d)
 }
 // Simple enamel direction panels and a paired warm light on the return.
 const mark=0xeee8d5
 face(body,d-.022,-.396,.396,.26,.974,0xdfdad0)
 face(body,d-.032,-.358,.358,.297,.937,inbound?0x1f5582:0xa63227)
 face(body,d+.256,-.396,.396,.26,.974,0x6b7177)
 if(inbound){
   face(body,d-.049,-.155,-.075,.383,.86,mark)
   face(body,d-.049,-.075,.121,.783,.86,mark)
   face(body,d-.049,.121,.196,.591,.822,mark)
   face(body,d-.049,-.075,.121,.555,.63,mark)
 }else face(body,d-.049,-.26,.26,.563,.681,mark)
 for(const side of [-1,1]){
   const u=side*1.193
   face(lit,d-.023,u-.437,u+.437,.517,.582,0xffedd4)
   body.pipe(at(d-.09,u-.437,.61),at(d-.09,u+.437,.61),.046,.046,steel,5)
 }
 body.pipe(at(d+.069,-2.04,.966),at(d+.069,2.04,.966),.045,.045,steel,6)
 body.pipe(at(d+.069,-2.04,.697),at(d+.069,2.04,.697),.031,.031,steel,6)
}

export function driveWalks(stone:Form,body:Form,lit:Form,colliders:Obstacle[]){
 paving(stone)
 for(const r of ramps){
   const {len,at,dx,dz}=frame(r),yaw=-Math.atan2(dz,dx)
   const wall=(d:number,off:number,width:number,depth:number,base:number,high:number)=>{
     const [x,,z]=at(d,off,0)
     colliders.push({x,z,width,depth,yaw,base,height:high-base})
   }
   for(const side of [-1,1]){
     retainingWall(stone,body,at,len,side)
     wall((len+half+.41)/2,2.035*side,len+half-.41,.27,-grade*len-.1,1.015)
   }
   throat(stone,body,lit,at,len,r.inbound)
   wall(len+half,0,.24,4.34,-grade*len-.08,1.015)
 }
}
