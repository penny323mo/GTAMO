import {kerbWays} from '../roma/kerbside.ts'
import type {District,Road} from './types.ts'

/** A place to park beside the right kerb of a one-way street. */
export type Bay={key:string;kind:'car'|'van'|'scooter';x:number;z:number;yaw:number;along:number;size:number;taken:boolean;road:number}
const hash=(n:number)=>{n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return (n^n>>>16)>>>0}
const kinds=new Set(['residential','tertiary','unclassified','living_street'])
/** One mapped lane on six metres of asphalt: traffic keeps left and the rest is for parking. */
export const parkable=(r:Road)=>!!r.oneway&&r.lanes===1&&r.width>=6&&r.width<7.4&&!r.layer&&!r.bridge&&!r.tunnel&&!r.junction&&kinds.has(r.kind)&&!kerbWays.has(r.id)&&
  // The streets round Rua de Roma have bays of their own, laid by hand.
  !r.points.some(p=>p[0]>-620&&p[0]<300&&p[1]>-480&&p[1]<300)
/** How much of the right side of a street belongs to parked vehicles. */
const kept=new WeakMap<Road,number>()
export const bayRoom=(r:Road)=>{let w=kept.get(r);if(w===undefined)kept.set(r,w=parkable(r)||kerbWays.has(r.id)?2.14:0);return w}
/** The bays of a district. Estimates from the mapped width of each street, not a survey. */
export function streetBays(d:Pick<District,'roads'|'crossings'|'stops'>,altitude:ReadonlyMap<number,number>):Bay[]{
  const uses=new Map<number,number>(),out:Bay[]=[]
  for(const r of d.roads)for(const n of new Set(r.nodes))uses.set(n,(uses.get(n)??0)+1)
  const flat=d.roads.filter(r=>!r.layer&&!r.tunnel)
  for(const r of d.roads){
    if(!parkable(r)||r.nodes.some(n=>Math.abs(altitude.get(n)??0)>.02))continue
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<14)continue
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,yaw=Math.atan2(u,v)
      const from=uses.get(r.nodes[i-1]!)!>1?9:2.5,to=len-(uses.get(r.nodes[i]!)!>1?9:2.5)
      // Seven streets out of ten are for motorcycles, as in the old districts.
      const key=hash(r.id%1e9+i*7919),bikes=key%10<7
      for(let s=from,n=0;;n++){
        const k=hash(key+n*131),small=bikes||k%9===0,size=small?.95:5.5
        if(s+size>to)break
        const half=small?.99:.92,at=s+size/2,side=r.width/2-.2-half,x=a[0]+u*at-v*side,z=a[1]+v*at+u*side
        s+=size
        // A gap now and then, where a gate or a shop door has to stay free.
        if(small&&hash(key+Math.floor(n/13)*17)%5===0){continue}
        if(d.crossings.some(c=>Math.hypot(c.p[0]-x,c.p[1]-z)<7.5)||d.stops.some(c=>Math.hypot(c.p[0]-x,c.p[1]-z)<14))continue
        const S=Math.sin(yaw),C=Math.cos(yaw),w=small?.99:.92,l=small?.4:2.45
        const free=flat.every(o=>o===r||o.points.every((q,j)=>{
          if(!j)return true
          const p=o.points[j-1]!,dx=q[0]-p[0],dz=q[1]-p[1]
          if(Math.min(p[0],q[0])-x>14||x-Math.max(p[0],q[0])>14||Math.min(p[1],q[1])-z>14||z-Math.max(p[1],q[1])>14)return true
          return [-1,0,1].every(e=>[-1,1].every(f=>{
            const X=x+C*f*w+S*e*l,Z=z-S*f*w+C*e*l,t=Math.max(0,Math.min(1,((X-p[0])*dx+(Z-p[1])*dz)/(dx*dx+dz*dz||1)))
            return Math.hypot(X-p[0]-t*dx,Z-p[1]-t*dz)>o.width/2+.25
          }))
        }))
        if(!free)continue
        // Nobody stops quite square in the bay.
        const lean=((k%11)-5)*(small?.014:.004)
        out.push({key:r.id+':'+i+':'+n,kind:small?'scooter':k%7<2?'van':'car',x,z,yaw:(small?yaw+Math.PI/2:yaw)+lean,along:yaw,size,taken:k%100>=(small?14:26),road:r.id})
      }
    }
  }
  return out
}
/** White lines: across the ends of each bay and along its open side. */
export function paintBays(bays:readonly Bay[],stripe:(x:number,z:number,w:number,d:number,yaw:number)=>void){
  for(const b of bays){
    const small=b.kind==='scooter',u=Math.sin(b.along),v=Math.cos(b.along),half=small?1.03:1.02,angle=Math.atan2(-v,u)
    for(const e of small?[1]:[-1,1])stripe(b.x+u*e*b.size/2,b.z+v*e*b.size/2,small?.05:.09,2*half,angle)
    stripe(b.x+v*half,b.z-u*half,b.size,small?.06:.09,angle)
  }
}
