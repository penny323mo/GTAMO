import type {Position} from '../world/types.ts'

/** People who are not going anywhere: friends who have run into each other,
 * somebody on the phone, somebody waiting. Recorded by tools/people/standing.json. */
export type Stance='talk_a'|'talk_b'|'phone_a'|'dial_a'|'hips_a'|'rest'
export type Post={along:number;side:number;yaw:number;stance:Stance}
type Line={x:number;z:number;ux:number;uz:number;length:number;min:number;max:number}

/** How much of a footway runs along the walls of houses, 0 to 1: people go
 * where the shops are, not across the lawn. */
export function frontage(line:Line,walls:readonly {points:readonly (readonly [number,number])[]}[],reach=5.5){
  const mx=line.x+line.ux*line.length/2,mz=line.z+line.uz*line.length/2,far=line.length/2+reach
  const near=walls.filter(({points})=>{
    let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
    for(const [x,z] of points){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)}
    return a<mx+far&&c>mx-far&&b<mz+far&&d>mz-far
  })
  if(!near.length)return 0
  let hit=0,all=0
  for(let s=1.5;s<line.length;s+=4){
    const x=line.x+line.ux*s,z=line.z+line.uz*s;all++
    if(near.some(({points})=>points.some((b,i)=>{
      const a=points[i?i-1:points.length-1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
      return (a[0]+dx*t-x)**2+(a[1]+dz*t-z)**2<reach*reach
    })))hit++
  }
  return all?hit/all:0
}

const turn=(n:number,k:number)=>((Math.imul(n^k*0x9e3779b1,0x85ebca6b)>>>7)%1000)/1000

/** A place off the walking line for one to three people, or nothing where the
 * pavement is too narrow to leave passers-by their way. */
export function posts(line:Line,at:number,seed:number,clear:(x:number,z:number)=>boolean):Post[]{
  const spot=(along:number,side:number):Position=>({x:line.x+line.ux*along+side*line.uz,z:line.z+line.uz*along-side*line.ux})
  const free=(along:number,side:number)=>{
    if(along<.6||along>line.length-.6)return false
    const p=spot(along,side)
    return [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([x,z])=>clear(p.x+x,p.z+z))
  }
  const head=Math.atan2(line.ux,line.uz),first=turn(seed,1)<.5?1:-1
  const kind=turn(seed,2),count=kind<.3?1:kind<.76?2:3
  for(let n=count;n>0;n--)for(const hand of [first,-first]){
    // Beyond the furthest line anybody walks on, plus a shoulder.
    const inner=(hand>0?line.max:-line.min)+.72
    const facing=turn(seed,3)*Math.PI*2
    const radius=n===1?0:n===2?.42:.56,side=hand*(inner+radius)
    const list:Post[]=[]
    for(let i=0;i<n;i++){
      const a=facing+i*Math.PI*2/n,along=at+Math.cos(a)*radius,off=side+Math.sin(a)*radius
      if(!free(along,off))break
      // Friends face the middle of the group. Someone alone looks along or across the street.
      const to=n===1?head+(turn(seed,4)<.5?-hand*Math.PI/2:turn(seed,5)<.5?0:Math.PI):head+Math.atan2(-Math.sin(a),-Math.cos(a))
      const pick=turn(seed,6+i)
      list.push({along,side:off,yaw:Math.atan2(Math.sin(to),Math.cos(to)),
        stance:n===1?pick<.36?'dial_a':pick<.6?'phone_a':pick<.8?'hips_a':'rest':i===0?'talk_b':i===1?'talk_a':pick<.4?'dial_a':pick<.7?'hips_a':'rest'})
    }
    if(list.length===n)return list
  }
  return []
}
