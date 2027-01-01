import {distance,mix,type Point,type Road} from './types.ts'
type Elevations=Map<number,number>

/** Road level at which a tunnel has room for a roof under the ground above it. */
export const roofed=-4.2
/** How far down a mouth lies where its approach is long enough to reach it. */
export const mouth=5.4
const slope=.085
/** The streets round Rua de Roma were surveyed one by one and keep their levels. */
const surveyed=([x,z]:Point)=>x>-1000&&x<500&&z>-560&&z<420

/** Basement ramps nobody can follow: the map gives them no name and no end.
 * They lie under buildings, so they neither open the ground nor carry anybody. */
export function basement(r:Road){return r.tunnel&&!r.bridge&&r.kind==='service'&&!r.zh&&!r.points.some(surveyed)}
/** A short way under one building or one street stays at street level. */
function passage(r:Road){
  if(!r.tunnel||r.points.some(surveyed))return false
  let l=0;for(let i=1;i<r.points.length;i++)l+=distance(r.points[i-1]!,r.points[i]!)
  return l<60
}
/** A tunnel drawn as one long line has nowhere to hold its depth. Give it
 * places to bend without moving the line. */
export function jointed(roads:readonly Road[]):Road[]{
  return roads.map(r=>{
    if(!r.tunnel||r.bridge||basement(r)||r.points.some(surveyed)||passage(r))return r
    const points:Point[]=[r.points[0]!],nodes=[r.nodes[0]!]
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,n=Math.ceil(distance(a,b)/24)
      for(let k=1;k<n;k++){points.push([mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)]);nodes.push(-(r.id*512+points.length))}
      points.push(b);nodes.push(r.nodes[i]!)
    }
    return points.length===r.points.length?r:{...r,points,nodes}
  })
}
/** Tunnels too short to get under anything, which then stay at street level. */
export function shallow(roads:readonly Road[],alt:Elevations){
  return roads.filter(r=>r.tunnel&&!r.bridge&&!basement(r)&&!r.points.some(surveyed)&&r.nodes.every(n=>(alt.get(n)??0)>-3.6)&&r.nodes.some(n=>(alt.get(n)??0)<-.02))
}
/** Tunnels that meet a fork right before their mouth and pass under a street
 * right behind it: every way into the fork has to start down before it. */
const forked:ReadonlyMap<number,number>=new Map([[139012871/* 松山隧道, under 海邊馬路 */,2.1]])
/** Levels wanted by tunnels and by the ramps that lead down to them, before
 * grades are eased. A ramp takes up plain road as far as the first junction. */
export function rampLevels(roads:readonly Road[],level:ReadonlySet<number>=new Set()){
  const at=new Map<number,{r:Road;i:number}[]>(),want=new Map<number,number>(),flat=new Set<Road>()
  for(const r of roads)r.nodes.forEach((n,i)=>{const l=at.get(n);if(l)l.push({r,i});else at.set(n,[{r,i}])})
  const ends=(n:number)=>at.get(n)!.reduce((s,{r,i})=>s+(i&&i<r.nodes.length-1?2:1),0)
  const deep=(r:Road)=>r.tunnel&&!basement(r)&&!r.bridge&&!level.has(r.id)
  for(const r of roads){
    if(level.has(r.id)){flat.add(r);continue}
    if(!deep(r))continue
    // A short piece of a longer tunnel goes down with the rest of it.
    if(passage(r)&&![r.nodes[0]!,r.nodes.at(-1)!].some(n=>at.get(n)!.some(o=>o.r!==r&&deep(o.r)&&!passage(o.r)))){flat.add(r);continue}
    for(const [n,p] of [[r.nodes[0]!,r.points[0]!],[r.nodes.at(-1)!,r.points.at(-1)!]] as const){
      if(surveyed(p))continue
      const plain=at.get(n)!.filter(o=>!o.r.tunnel)
      if(plain.length!==1||plain[0]!.r.bridge||ends(n)!==2)continue
      let {r:way,i}=plain[0]!,run=0
      const path:[number,number][]=[[n,0]]
      for(let hops=0;hops<8&&run<mouth/slope;hops++){
        const step=i===0?1:-1;let open=true
        while(i+step>=0&&i+step<way.nodes.length&&run<mouth/slope){
          run+=distance(way.points[i]!,way.points[i+step]!);i+=step
          const k=way.nodes[i]!
          if(ends(k)!==2||surveyed(way.points[i]!)){
            const deep=forked.get(r.id)
            if(deep&&hops===0)for(const o of at.get(k)!)if(o.r!==way&&!o.r.bridge)for(const step of [-1,1]){
              let d=0;for(let j=o.i;j>=0&&j<o.r.nodes.length&&d<deep/.1;j+=step){
                if(j!==o.i)d+=distance(o.r.points[j-step]!,o.r.points[j]!)
                const y=Math.min(0,d*.1-deep),q=o.r.nodes[j]!;if(y<(want.get(q)??0))want.set(q,y)
              }
            }
            open=false;break
          }
          path.push([k,run])
        }
        if(!open||run>=mouth/slope)break
        const next=at.get(way.nodes[i]!)!.filter(o=>o.r!==way)
        if(next.length!==1||next[0]!.r.bridge||next[0]!.r.tunnel)break
        way=next[0]!.r;i=next[0]!.i
      }
      for(const [k,d] of path){const y=Math.min(0,slope*d-mouth);if(y<(want.get(k)??0))want.set(k,y)}
    }
  }
  return {want,flat}
}

export type Trench={road:Road;a:Point;b:Point;y0:number;y1:number;open:boolean;/** Sideways step at either end, for a half width of one. */sa:Point;sb:Point}
function sideways(p:readonly Point[]):Point[]{
  const n=p.slice(1).map((b,i):Point=>{const a=p[i]!,l=distance(a,b)||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]})
  return p.map((_,i)=>{const a=n[Math.max(0,i-1)]!,b=n[Math.min(n.length-1,i)]!,k=1/Math.max(.35,1+a[0]*b[0]+a[1]*b[1]);return [(a[0]+b[0])*k,(a[1]+b[1])*k]})
}
const known=new WeakMap<object,Trench[]>()
/** Every stretch of road below the ground, split where its roof begins. */
export function trenches(roads:readonly Road[],alt:Elevations):Trench[]{
  const old=known.get(alt);if(old)return old
  const out:Trench[]=[]
  for(const r of roads){
    if(r.bridge||basement(r)||r.points.length<2||r.tunnel&&r.kind==='service'&&!r.zh)continue
    if(!r.nodes.some(n=>(alt.get(n)??0)<-.02))continue
    const side=sideways(r.points)
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,y0=alt.get(r.nodes[i-1]!)??0,y1=alt.get(r.nodes[i]!)??0
      if(Math.min(y0,y1)>=-.02||distance(a,b)<.05)continue
      const t=[0,1]
      for(const h of r.tunnel?[-.02,roofed]:[-.02]){const k=(h-y0)/(y1-y0||1e-9);if(k>.001&&k<.999)t.push(k)}
      t.sort((a,b)=>a-b)
      for(let k=1;k<t.length;k++){
        const p=t[k-1]!,q=t[k]!,mid=mix(y0,y1,(p+q)/2)
        if(mid>=-.02)continue
        const on=(t:number):Point=>[mix(a[0],b[0],t),mix(a[1],b[1],t)],turn=(t:number):Point=>[mix(side[i-1]![0],side[i]![0],t),mix(side[i-1]![1],side[i]![1],t)]
        out.push({road:r,a:on(p),b:on(q),y0:mix(y0,y1,p),y1:mix(y0,y1,q),open:!r.tunnel||mid>roofed,sa:turn(p),sb:turn(q)})
      }
    }
  }
  known.set(alt,out);return out
}
/** Depth of the road at the bottom of an open cutting, or nothing where the ground is whole. */
export function cutting(all:readonly Trench[],x:number,z:number,room=0){
  let best:{y:number;road:Road}|undefined
  for(const t of all){
    if(!t.open)continue
    const half=t.road.width/2+room,dx=t.b[0]-t.a[0],dz=t.b[1]-t.a[1],l2=dx*dx+dz*dz,k=((x-t.a[0])*dx+(z-t.a[1])*dz)/l2
    const past=(.04+room)/Math.sqrt(l2)
    if(k<-past||k>1+past)continue
    const u=Math.min(1,Math.max(0,k)),off=Math.hypot(x-t.a[0]-dx*u,z-t.a[1]-dz*u)
    if(off>half)continue
    const y=mix(t.y0,t.y1,u);if(!best||y>best.y)best={y,road:t.road}
  }
  return best
}
/** Plan outline of a cutting, for taking the ground out above it. */
export function outline(t:Trench,more=0):Point[]{
  const w=t.road.width/2+more
  return [[t.a[0]-t.sa[0]*w,t.a[1]-t.sa[1]*w],[t.b[0]-t.sb[0]*w,t.b[1]-t.sb[1]*w],[t.b[0]+t.sb[0]*w,t.b[1]+t.sb[1]*w],[t.a[0]+t.sa[0]*w,t.a[1]+t.sa[1]*w]]
}
type Sheet={xyz:number[];uv:number[];indices:number[]}
/** Takes convex plan shapes out of a flat sheet of triangles. */
export function excavate(f:Sheet,holes:readonly Point[][]){
  if(!holes.length)return
  const H=holes.map(h=>{
    let s=0;h.forEach((p,i)=>{const q=h[(i+1)%h.length]!;s+=p[0]*q[1]-q[0]*p[1]})
    const p=s>0?h:[...h].reverse(),x=p.map(q=>q[0]),z=p.map(q=>q[1])
    return {p,x0:Math.min(...x),x1:Math.max(...x),z0:Math.min(...z),z1:Math.max(...z)}
  })
  type V=number[]
  const old=f.indices,keep:number[]=[],P=f.xyz,U=f.uv
  const clip=(poly:V[],a:Point,b:Point,inside:boolean)=>{
    const out:V[]=[],d=(v:V)=>((b[0]-a[0])*(v[2]!-a[1])-(b[1]-a[1])*(v[0]!-a[0]))*(inside?1:-1)
    poly.forEach((v,i)=>{
      const w=poly[(i+1)%poly.length]!,p=d(v),q=d(w)
      if(p>=0)out.push(v)
      if(p>0&&q<0||p<0&&q>0){const t=p/(p-q);out.push(v.map((n,k)=>n+(w[k]!-n)*t))}
    })
    return out
  }
  const area=(p:V[])=>{let s=0;for(let i=2;i<p.length;i++)s+=Math.abs((p[i-1]![0]!-p[0]![0]!)*(p[i]![2]!-p[0]![2]!)-(p[i]![0]!-p[0]![0]!)*(p[i-1]![2]!-p[0]![2]!));return s/2}
  for(let i=0;i<old.length;i+=3){
    const ids=[old[i]!,old[i+1]!,old[i+2]!],x=ids.map(n=>P[n*3]!),z=ids.map(n=>P[n*3+2]!)
    const x0=Math.min(...x),x1=Math.max(...x),z0=Math.min(...z),z1=Math.max(...z)
    const hit=H.filter(h=>h.x0<x1&&h.x1>x0&&h.z0<z1&&h.z1>z0)
    if(!hit.length){keep.push(...ids);continue}
    let parts:V[][]=[ids.map(n=>[P[n*3]!,P[n*3+1]!,P[n*3+2]!,U[n*2]!,U[n*2+1]!])],changed=false
    for(const h of hit){
      const next:V[][]=[]
      for(const part of parts){
        let rest=part;const off:V[][]=[]
        for(let e=0;e<h.p.length&&rest.length>2;e++){
          const a=h.p[e]!,b=h.p[(e+1)%h.p.length]!,out=clip(rest,a,b,false)
          if(out.length>2&&area(out)>1e-4)off.push(out)
          rest=clip(rest,a,b,true)
        }
        if(rest.length>2&&area(rest)>1e-4){next.push(...off);changed=true}else next.push(part)
      }
      parts=next
    }
    if(!changed){keep.push(...ids);continue}
    for(const p of parts){
      const n=P.length/3
      for(const v of p){P.push(v[0]!,v[1]!,v[2]!);U.push(v[3]!,v[4]!)}
      for(let k=2;k<p.length;k++)keep.push(n,n+k-1,n+k)
    }
  }
  f.indices=keep
}
