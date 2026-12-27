import {zoneB} from './zone-b-data.ts'
import {contains} from '../world/index.ts'
import {distance,projectToSegment,type Point} from '../world/types.ts'
import type {Scenery} from '../world/district.ts'
import {walks} from '../world/walks.ts'
import {random,tau} from './furnish-form.ts'
import type {Tree} from './plaza-green.ts'
import {plantApproach} from './amaral-approach.ts'
import {artLink} from './arts-link.ts'

type Fence={a:Point;b:Point;edge:number}
type Area={ring:Point[];x0:number;x1:number;z0:number;z1:number}
const region=(ring:Point[]):Area=>{
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
 return {ring,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)}
}
const inside=(x:number,z:number,r:Area)=>x>=r.x0&&x<=r.x1&&z>=r.z0&&z<=r.z1&&contains(x,z,r.ring)

/** Tree positions are landscaping estimates. Never infer tree locations from street images.
 * Use the actual ground polygons. Reserve footways, crossings and playable sight lines. */
export function streetPlanting(data:Scenery){
 const d=data.ground!
 const solids=new Map<number,Area[]>()
 const shoreline=new Map<number,Fence[]>()
 // Only edges crossing the current 16 m row can change a point's winding.
 for(const {points} of d.land)for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length]
   if(a[1]===b[1])continue
   for(let row=Math.floor(Math.min(a[1],b[1])/16);row<=Math.floor(Math.max(a[1],b[1])/16);row++){
     let list=shoreline.get(row)
     if(!list){list=[];shoreline.set(row,list)}
     list.push({a,b,edge:0})
   }
 }
 const grid=new Map<number,Fence[]>()
 const key=(x:number,z:number)=>x*2048+z
 for(const {points} of [...data.buildings.filter(b=>b.base<2),...d.water,...zoneB.parking]){
   const box=region(points)
   for(let i=Math.floor(box.x0/16);i<=Math.floor(box.x1/16);i++)for(let j=Math.floor(box.z0/16);j<=Math.floor(box.z1/16);j++){
     const k=key(i,j)
     let list=solids.get(k)
     if(!list){list=[];solids.set(k,list)}
     list.push(box)
   }
 }
 function reserve(p:Point[],edge:number){
   for(let j=1;j<p.length;j++){
     const a=p[j-1],b=p[j]
     const seg={a,b,edge}
     const x0=Math.floor((Math.min(a[0],b[0])-edge)/16),x1=Math.floor((Math.max(a[0],b[0])+edge)/16)
     const z0=Math.floor((Math.min(a[1],b[1])-edge)/16),z1=Math.floor((Math.max(a[1],b[1])+edge)/16)
     for(let i=x0;i<=x1;i++)for(let v=z0;v<=z1;v++){
       const k=key(i,v)
       let list=grid.get(k)
       if(!list){list=[];grid.set(k,list)}
       list.push(seg)
     }
   }
 }
 for(const r of data.roads)if(!r.tunnel&&!r.bridge&&!r.layer)reserve(r.points,.5*r.width+1.98)
 for(const p of d.paths)if(!p.tunnel&&!p.bridge&&!p.layer)reserve(p.points,.5*p.width+1.02)
 reserve(artLink,7.1)
 for(const {point:[x,z],yaw} of walks){
   const u=Math.sin(yaw),v=Math.cos(yaw)
   reserve([[x-6*u,z-6*v],[x+33*u,z+33*v]],3.5)
 }
 const randomAt=random(421505302)
 const trees:Tree[]=[],leafy:Point[]=[],palms:Point[]=[]
 const clear=(x:number,z:number)=>{
   const row=Math.floor(z/16),cell=key(Math.floor(x/16),row)
   const edges=shoreline.get(row)
   if(!edges||solids.get(cell)?.some(b=>inside(x,z,b)))return false
   let onLand=false
   for(const {a,b} of edges)if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])onLand=!onLand
   if(!onLand)return false
   const list=grid.get(cell)
   return !list?.some(({a,b,edge})=>projectToSegment(x,z,a,b).distance<edge)
 }
 const crown=(x:number,z:number,r:number,palm=false)=>{
   if(!clear(x,z)||trees.some(t=>(x-t.x)**2+(z-t.z)**2<28)||palms.some(p=>distance([x,z],p)<5.35))return
   if(palm)palms.push([x,z])
   else trees.push({x,z,size:r,phase:randomAt()*tau,tint:randomAt()})
 }
 for(const [id,step,r] of [
   [542097105,6.4,1.33],[192182416,7.7,1.29],[1350302370,8.3,1.04],
   [1350302367,7.7,.96],[1350302368,7.7,.96],[1350302369,7.7,.96],
   [1300058009,6.5,.93],[1300555545,9.74,1.05],[192180024,14.8,1.17],
   [805212877,5.33,.84],[805212878,5.33,.88],[960068373,14,1.03],
 ]){
   const feature=d.parks.find(p=>p.id===id)
   if(!feature)continue
   const a=region(feature.points)
   for(let i=Math.max(a.x0+1.75,-846);i<a.x1;i+=step)for(let j=a.z0+1.79;j<Math.min(a.z1,415);j+=step){
     const x=i+step*(randomAt()-.5)*.68,z=j+step*(randomAt()-.5)*.62
     if(!inside(x,z,a)||x> -326&&x<120||x> -790&&z> -208&&z<30)continue
     if(z>140&&x< -420&&z<237&&x< -450)continue
     crown(x,z,r*(.92+.38*randomAt()),z>247&&x< -300&&randomAt()<.095)
   }
 }
 // MAM forecourt. Keep the footbridge, ramps and sight corridor through the museum clear.
 for(let i=0;i<=11;i++){
   const z=3+i*6.48
   crown(160.7,z,.72+randomAt()*.19)
   if(i%2===0)crown(193.55,z,.739+randomAt()*.11)
 }
 for(let i=0;i<11;i++)crown(204.7+i*7.37,68.66+i*.18,.866)
 for(const t of trees)for(let i=0;i<4;i++){
   const a=i*tau/4+.6*randomAt(),r=.68+randomAt()*.62
   const x=t.x+r*Math.sin(a),z=t.z+r*Math.cos(a)
   if(clear(x,z))leafy.push([x,z])
 }
 for(const sign of [-1,1])for(let j=0;j<23;j++){
   const x=-479.14+sign*(7.66+.84*randomAt()),z=-287.3+j*1.01
   if(clear(x,z))leafy.push([x,z])
 }
 const approach=plantApproach(data,trees,clear)
 return {trees,leafy,palms,clear,approach}
}
