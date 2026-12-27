import type {Point,Position,Road,Label} from '../world/types.ts'
import {projectToSegment} from '../world/types.ts'
import type {roadAt} from '../world/street.ts'
import {contains} from '../world/index.ts'
import {zoneB} from './zone-b-data.ts'
import {hash} from './parked-geometry.ts'

type Nearby=ReturnType<typeof roadAt>
export function placeAt(x:number,z:number,nearest:Nearby,stop?:Label){
 if(stop)return stop
 const road=nearest?.road
 if(x< -242&&x> -980&&z>270&&z<651&&contains(x,z,zoneB.grass.points)){
   if(!nearest||!road?.zh||nearest.distance>road.width*.5+3)return zoneB.place
 }
 return road
}

export type Bay=Position&{lot:number;seed:number;kind:'bus'|'scooter'|'car';yaw:number;width:number;depth:number;occupied:boolean}
type Segment={a:Point;b:Point;edge:number}
type Bounds=Position&{yaw:number;width:number;depth:number}
const nodes=[...zoneB.gates,...zoneB.entrances]
export const publicLot=1265047722
const yards=[548115256,1265047726]
const byRoad=new Set(zoneB.roads)
// Keep a continuous walking aisle between the eastern approach, public lot
// and western premises. These are design clearances, not surveyed road lines.
const walk:Point[]=[[-460,381],[-460,401],[-465,414],[-480,423],[-516,432],[-590,470],[-636,480],[-795,514],[-900,528]]
const pathDistance=(x:number,z:number)=>{
 let d=Infinity
 for(let i=1;i<walk.length;i++)d=Math.min(d,projectToSegment(x,z,walk[i-1],walk[i]).distance)
 return d
}
const pad=(b:Bounds,a:Point,extra=0)=>{
 const x=a[0]-b.x,z=a[1]-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
 return Math.abs(x*c-z*s)<=b.width*.5+extra&&Math.abs(x*s+z*c)<=b.depth*.5+extra
}
// Clip the entire segment against the expanded oriented bay, including
// crossings whose two ends are both outside the footprint.
function cut(p:Bounds,line:Segment){
 const {a,b,edge}=line,x=a[0]-p.x,z=a[1]-p.z,dx=b[0]-a[0],dz=b[1]-a[1]
 const r=Math.max(p.width,p.depth)+edge
 if(x>r&&x+dx>r||x< -r&&x+dx< -r||z>r&&z+dz>r||z< -r&&z+dz< -r)return false
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
 let lo=0,hi=1
 function axis(start:number,delta:number,half:number){
   if(Math.abs(delta)<1e-8)return Math.abs(start)<=half
   const a=(-half-start)/delta,b=(half-start)/delta
   lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
   return lo<=hi
 }
 return axis(x*c-z*s,dx*c-dz*s,p.width*.5+edge)&&axis(x*s+z*c,dx*s+dz*c,p.depth*.5+edge)
}
const ring=(points:Point[])=>points.map((a,i)=>({a,b:points[(i+1)%points.length],edge:.46}))
const stops=zoneB.parking.map(l=>({...l,edges:ring(l.points)}))
export function southLayout(roads:readonly Road[]){
 const lanes:Segment[]=[],bays:Bay[]=[],lamps:Position[]=[]
 for(const r of roads){
   if(!byRoad.has(r.id)||r.tunnel||r.bridge)continue
   for(let i=1;i<r.points.length;i++)lanes.push({a:r.points[i-1],b:r.points[i],edge:r.width*.5+1.02})
 }
 // A small design vocabulary follows the long sides of each parcel. All
 // rows are intersected with the measured boundaries and gaps in the network.
 for(const lot of stops){
   const {id}=lot,coach=yards.includes(id)||id===publicLot
   const busPaint=id===publicLot?41:55
   function row(originX:number,originZ:number,tilt:number,span:number,kind:Bay['kind'],seed:number,reverse=false){
     const bus=kind==='bus',bike=kind==='scooter'
     const width=bus?3.86:bike?1.24:2.78,depth=bus?11.6:bike?2.45:5.28
     const c=Math.cos(tilt),s=Math.sin(tilt)
     for(let i=0;i<span;i++){
       const x=originX+c*width*i,z=originZ-s*width*i,n=seed+i
       if(!contains(x,z,lot.points))continue
       const b:Bay={x,z,lot:id,kind,seed:n,yaw:tilt+(reverse?Math.PI:0),width,depth,occupied:false}
       if(nodes.some(a=>pad(b,[a.x,a.z],10.1))||lot.edges.some(l=>cut(b,l))||lanes.some(l=>cut(b,l)))continue
       const near=pathDistance(x,z)<Math.hypot(width,depth)*.5+1.1
       const chance=bus?busPaint:bike?19:20
       b.occupied=!near&&hash(n+793)%100<chance
       bays.push(b)
     }
   }
   if(id===publicLot){
     // The public lot accepts heavy passenger vehicles and motorcycles only.
     for(const [i,z] of [396,414,427,445,458,477,490].entries())
       row(-671,z,0,54,'bus',220000+i*100,i%2===1)
     for(const [i,z] of [376,378.8,385.2,388].entries())
       row(-563,z,0,80,'scooter',221000+i*100,i%2===0)
   }else if(id===548115256){
     for(const [i,z] of [535,549,567,581,596,610].entries())
       row(-956,z,-.14,63,'bus',222000+i*100,i%2===1)
     row(-941,424,1.395,31,'bus',222700)
   }else if(id===1265047726){
     for(const [i,x] of [-710,-691,-674,-653,-636,-615,-598,-580,-563,-542,-524].entries())
       row(x,620,Math.PI/2,29,'bus',223000+i*100,i%2===1)
   }else{
     const west=id===738913775
     for(let i=0;i<(west?13:11);i++){
       row(west?-893:-414,(west?419:296)+i*9.2,west?.145:0,west?71:55,'car',(west?230000:240000)+i*100,west?i%2===0:i===9||i>0&&i%2===0)
     }
   }
   // Keep lamp foundations outside the swept road shoulders and bay markings.
   // Paired warm-white luminaires follow the eligible outer edges.
   for(const {a,b} of lot.edges){
     const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
     for(let i=11;i<length-4;i+=coach?32:38){
       for(const sign of [-1,1]){
         const x=a[0]+(dx*i-sign*dz*1.1)/length,z=a[1]+(dz*i+sign*dx*1.1)/length
         if(!contains(x,z,lot.points)||pathDistance(x,z)<2.4||nodes.some(n=>Math.hypot(x-n.x,z-n.z)<11)||
           lamps.some(q=>Math.hypot(x-q.x,z-q.z)<19)||bays.some(q=>pad(q,[x,z],.45))||
           lanes.some(l=>projectToSegment(x,z,l.a,l.b).distance<l.edge+.48))continue
         lamps.push({x,z});break
       }
     }
   }
 }
 return {bays,lamps}
}
