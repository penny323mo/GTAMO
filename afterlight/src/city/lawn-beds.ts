import {projectToSegment,type Point} from '../world/types.ts'
import {things,type Thing} from './street-things.ts'

type Run={a:Point;b:Point;nx:number;nz:number}
/** Low planting a stride inside the edge of a lawn: short hedges in pairs with a
 * clump of strap leaves at their end. Gaps of seven metres and more leave the
 * grass open to whoever cuts across. nx,nz of a run point out of the lawn. */
export function lawnBeds(runs:readonly Run[],grows:(x:number,z:number)=>boolean,paths:readonly {points:readonly Point[]}[],taken:readonly {x:number;z:number}[]){
  const hedges:Thing[]=[],clumps:{x:number;z:number;yaw:number;size:number}[]=[]
  const put=(x:number,z:number,u:number,v:number,half:number)=>{
    for(const s of [-half,-half/2,0,half/2,half])for(const t of [-.55,.55])if(!grows(x+u*s-v*t,z+v*s+u*t))return false
    if(taken.some(o=>Math.hypot(o.x-x,o.z-z)<half+1)||hedges.some(o=>Math.hypot(o.x-x,o.z-z)<half*2-.05)||clumps.some(o=>Math.hypot(o.x-x,o.z-z)<half+.5))return false
    return !paths.some(p=>p.points.some((b,i)=>i>0&&projectToSegment(x,z,p.points[i-1]!,b).distance<half+1.1))
  }
  for(const {a,b,nx,nz} of runs){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<9)continue
    const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,yaw=Math.atan2(-v,u),long=things.hedge.u
    for(let s=3.2,k=0;s<l-3;k++){
      const n=Math.imul(Math.round(a[0]*7+a[1]*13)+k*977,0x2c1b3c6d)>>>9,count=1+n%3,inset=1.05+(n>>>3)%4*.12
      const at=(t:number):[number,number]=>[a[0]+u*t-nx*inset,a[1]+v*t-nz*inset]
      let end=s
      for(let i=0;i<count&&end+long<l-2;i++){
        const [x,z]=at(end+long/2);if(!put(x,z,u,v,long/2))break
        hedges.push({kind:'hedge',x,z,yaw,seed:n+i});end+=long
      }
      for(const t of n%2?[end+.7]:[s-.7,end+.7]){const [x,z]=at(t);if(put(x,z,u,v,.45))clumps.push({x,z,yaw:n%628/100,size:.75+(n>>>6)%5*.1})}
      s=Math.max(end,s+1)+7+(n>>>10)%8
    }
  }
  return {hedges,clumps}
}
