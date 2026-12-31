import type {Point} from '../world/types.ts'

/** One straight length of kerb. ta and tb are set where it carries on round a bend;
 * an end without one stops short, at a crossing or at the edge of another street. */
export type KerbRun={a:Point;u:number;v:number;s:number;edge:number;from:number;to:number;ta?:number;tb?:number}
export type Chord={a:Point;u:number;v:number;s:number;length:number;half:number}
export type Corner={chords:Chord[];patch:Point[];radius:number;runs:[KerbRun,KerbRun]}
export const rounding={most:2.6,least:1,near:1.6,pieces:6}
type End={run:KerbRun;last:boolean;x:number;z:number;ex:number;ez:number;mx:number;mz:number}
const cell=(v:number)=>Math.floor(v/4)

/** Where two streets meet, the kerbs of a block run into each other square. Real
 * ones turn on a radius: cut both back and lay short stones round the bend. */
export function roundCorners(runs:readonly KerbRun[]):Corner[]{
  const grid=new Map<string,End[]>(),ends:End[]=[],out:Corner[]=[]
  for(const run of runs)for(const last of [false,true]){
    if((last?run.tb:run.ta)!==undefined)continue
    const {a,u,v,s,edge}=run,l=last?run.to:run.from,g=last?1:-1
    const e:End={run,last,x:a[0]+l*u-s*edge*v,z:a[1]+l*v+s*edge*u,ex:g*u,ez:g*v,mx:-s*v,mz:s*u}
    ends.push(e)
    const key=cell(e.x)+','+cell(e.z),list=grid.get(key)
    if(list)list.push(e);else grid.set(key,[e])
  }
  const used=new Set<End>()
  for(const e of ends){
    if(used.has(e))continue
    let best:{f:End;px:number;pz:number;off:number;i:number;j:number}|undefined
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const f of grid.get((cell(e.x)+i)+','+(cell(e.z)+j))??[]){
      if(f===e||f.run===e.run||used.has(f))continue
      // The block lies behind both ends: each kerb's pavement is on the side the other one comes from.
      if(-(e.mx*f.ex+e.mz*f.ez)<.45||-(f.mx*e.ex+f.mz*e.ez)<.45)continue
      const cross=e.ex*f.ez-e.ez*f.ex,dx=f.x-e.x,dz=f.z-e.z
      const p=(dx*f.ez-dz*f.ex)/cross,q=(dx*e.ez-dz*e.ex)/cross
      const off=Math.abs(p)+Math.abs(q)
      if(Math.abs(p)>rounding.near||Math.abs(q)>rounding.near||best&&off>=best.off)continue
      best={f,px:e.x+p*e.ex,pz:e.z+p*e.ez,off,i:p,j:q}
    }
    if(!best)continue
    const {f,px,pz}=best,open=Math.acos(Math.max(-1,Math.min(1,e.ex*f.ex+e.ez*f.ez))),tan=Math.tan(open/2)
    const spare=(q:End,to:number)=>(q.run.to-q.run.from+to)*(q.run.ta===undefined&&q.run.tb===undefined?.46:.9)
    const radius=Math.min(rounding.most,spare(e,best.i)*tan,spare(f,best.j)*tan)
    if(radius<rounding.least)continue
    const cut=radius/tan
    used.add(e);used.add(f)
    for(const [q,shift] of [[e,best.i],[f,best.j]] as const){
      if(q.last){q.run.to+=shift-cut;q.run.tb=0}else{q.run.from-=shift-cut;q.run.ta=0}
    }
    const cx=px-e.ex*cut+e.mx*radius,cz=pz-e.ez*cut+e.mz*radius
    const A=Math.atan2(-e.mz,-e.mx);let turn=Math.atan2(-f.mz,-f.mx)-A
    turn=Math.atan2(Math.sin(turn),Math.cos(turn))
    const n=rounding.pieces,arc=Array.from({length:n+1},(_,k):Point=>[cx+radius*Math.cos(A+turn*k/n),cz+radius*Math.sin(A+turn*k/n)])
    const half=Math.tan(Math.abs(turn)/n/2),s=turn>0?1:-1
    out.push({radius,runs:[e.run,f.run],patch:[[px,pz],...arc],chords:arc.slice(1).map((b,k)=>{
      const a=arc[k]!,length=Math.hypot(b[0]-a[0],b[1]-a[1])
      return {a,u:(b[0]-a[0])/length,v:(b[1]-a[1])/length,s,length,half}
    })})
  }
  return out
}
