/** Jardim das Artes. © OpenStreetMap contributors, ODbL 1.0.
 * DSAT 2025-10-15. See design/roma/arts-crossings.md for the fit to the bend. */
import type {Point,Road} from '../world/types.ts'
import type {Form} from './furnish-form.ts'

export type CrossingOpening={node:number;centre:Point;axis:Point;width:number}
type Approach=CrossingOpening&{road:number;lanes:number;stations:[number,number,number][]}
const len=Math.hypot(11.76,19.18)
const north:Approach={
 road:819061603,node:2917006405,centre:[-479.09,-296.05],axis:[0,1],width:12,lanes:4,
 stations:[[2027443820,-525.75,-295.99],[2917006405,-479.09,-296.05],[2027443946,-345.41,-296.25]],
}
const south:Approach={
 road:206824223,node:518471408,centre:[-480.36,-245.48],axis:[11.76/len,19.18/len],width:6,lanes:2,
 stations:[
  [5241286718,-448.5,-268.82],[14051519324,-451.65,-267.06],[14051519322,-454.31,-265.14],
  [14051519323,-456.99,-263.04],[1942291782,-471.38,-251.65],[9505158918,-477.91,-246.76],
  [518471408,-480.36,-245.48],[9505158917,-485.16,-242.99],[518469818,-492.91,-240.41],
  [5430606895,-500.99,-239.11],[5430606897,-506.5,-239.17],
 ],
}

export function gardenArm(road:Road,alt:ReadonlyMap<number,number>){
 const c=road.id===north.road?north:road.id===south.road?south:undefined
 if(!c||road.kind!=='primary'||!road.oneway||road.lanes!==c.lanes||road.layer||road.bridge||road.tunnel||
    road.widthSource!=='lanes'||
    road.points.length!==c.stations.length||road.nodes.length!==c.stations.length)return
 if(c.stations.every(([id,x,z],i)=>road.nodes[i]===id&&road.points[i][0]===x&&road.points[i][1]===z&&alt.get(id)===0))return c
}

export function artsCrossing(road:Road,alt:ReadonlyMap<number,number>){
 const c=gardenArm(road,alt)
 if(c&&road.width===(c===north?13.25:6.95))return c
}

export function paintArtsCrossings(paint:Form,roads:Road[],alt:ReadonlyMap<number,number>){
 for(const road of roads){
   const c=artsCrossing(road,alt)
   if(!c)continue
   const {centre:[x,z],axis:[u,v],width}=c
   const point=(t:number,d:number):[number,number,number]=>[x+t*u-d*v,.012,z+t*v+d*u]
   for(const side of [-1,1]){
     // North: stop at the skew edge of covered service road 754941113.
     // South: stagger the line ends to follow both edges of the bend.
     const a=c===north?-5.79+.05*side:-.19*side-road.width/2+.26
     const b=c===north?6.55:-.19*side+road.width/2-.26
     const outer=side*width/2,inner=outer-side*.15
     const l=Math.min(outer,inner),h=Math.max(outer,inner)
     paint.quad(point(a,l),point(a,h),point(b,h),point(b,l),0xf3f2e8)
   }
 }
}

// The crossing centre is a road node. A segment can keep the interval
// on its far side only. Project the whole kerb, including the outside
// corner on the short curve immediately before the southern crossing.
export function crossingClearance(c:CrossingOpening,[x,z]:Point,u:number,v:number,length:number,edge:number):Point|undefined{
 const [a,b]=c.axis,dx=c.centre[0]-x,dz=c.centre[1]-z
 const nearest=Math.max(0,Math.min(length,u*dx+v*dz))
 if(Math.hypot(dx-u*nearest,dz-v*nearest)>edge+c.width/2+1)return
 const normal=u*b-v*a
 if(Math.abs(normal)<.01)return
 const centre=(dx*b-dz*a)/normal
 const half=(c.width/2+.05+(edge+.14)*Math.abs(u*a+v*b))/Math.abs(normal)
 if(centre-half>=length||centre+half<=0)return
 return centre>length/2?[0,Math.max(0,centre-half)]:[Math.min(length,centre+half),length]
}
