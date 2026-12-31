import {leftLane,type StreetNetwork} from './network.ts'
import {distance,mix,projectToSegment,type District,type Edge,type Point,type Road} from './types.ts'

/** Ways across town for a hero who goes somewhere on their own: on foot along
 * the pavements, or in a car in its proper lane. */
type Leg={a:Point;b:Point;from:number;to:number;road:Road;cost:number;length:number;side:number}

const onGround=(r:Road)=>!r.tunnel&&!r.bridge&&!r.layer
const closed=(r:Road)=>['no','private','permit'].includes(r.access)
/** How little a walker likes a way, as a multiple of its length. */
export function footCost(r:Road,path:boolean){
  if(r.tunnel||r.kind==='construction'||r.kind==='proposed')return 0
  // Footbridges and subways are not built in the game's streets.
  if(path)return onGround(r)&&!(closed(r)&&r.foot!=='yes')?r.kind==='cycleway'?1.4:1:0
  // No walking is allowed there, but it may be the only way across the water.
  if(r.foot==='no'||r.kind==='trunk'||r.kind==='motorway')return 5
  return r.bridge?2:closed(r)?3:1.15
}
/** Metres from the middle of a street to where one walks along it. */
export const footSide=(r:Road,path:boolean)=>path?0:r.width<5?Math.max(0,r.width/2-.7):r.width/2+1.15

const shifted=(l:Leg,p:Point):Point=>[p[0]+(l.b[1]-l.a[1])/l.length*l.side,p[1]-(l.b[0]-l.a[0])/l.length*l.side]

export class FootNetwork{
  private readonly legs=new Map<number,Leg[]>()
  private readonly points=new Map<number,Point>()
  constructor(city:Pick<District,'roads'|'paths'>){
    for(const [list,path] of [[city.roads,false],[city.paths,true]] as const)for(const r of list){
      const weight=footCost(r,path)
      if(!weight||r.nodes.length!==r.points.length)continue
      for(let i=1;i<r.nodes.length;i++){
        const a=r.points[i-1]!,b=r.points[i]!,from=r.nodes[i-1]!,to=r.nodes[i]!,length=distance(a,b)
        if(length<.01)continue
        const side=footSide(r,path),leg={road:r,cost:length*weight,length,side}
        this.add({...leg,a,b,from,to});this.add({...leg,a:b,b:a,from:to,to:from})
      }
    }
  }
  private add(l:Leg){
    this.points.set(l.from,l.a);this.points.set(l.to,l.b)
    const list=this.legs.get(l.from)
    if(list)list.push(l);else this.legs.set(l.from,[l])
  }
  /** Shortest liked way. Starts and ends beside the two places themselves. */
  route(from:Point,to:Point,reachable=true):Point[]|null{
    const nearest=(p:Point)=>{
      let best:Leg|undefined,d=Infinity
      for(const list of this.legs.values())for(const l of list){
        const n=projectToSegment(p[0],p[1],l.a,l.b).distance+(l.cost/l.length-1)*4
        if(n<d){d=n;best=l}
      }
      return best
    }
    const first=nearest(from),last=nearest(to)
    if(!first||!last)return null
    if(!reachable){
      const p=projectToSegment(to[0],to[1],last.a,last.b),q=shifted(last,[p.x,p.z]),other=2*p.x-q[0],over=2*p.z-q[1]
      // Whichever pavement is on the side of the place asked for.
      to=Math.hypot(q[0]-to[0],q[1]-to[1])<Math.hypot(other-to[0],over-to[1])?q:[other,over]
    }
    // Close by on one street, or over open ground: straight there.
    if(distance(from,to)<9||first.road===last.road&&(first.from===last.from&&first.to===last.to||first.from===last.to&&first.to===last.from))return [from,to]
    const goal=new Set([last.from,last.to]),cost=new Map<number,number>(),back=new Map<number,Leg>(),done=new Set<number>()
    const heap:[number,number][]=[],push=(score:number,node:number)=>{
      let i=heap.length
      while(i>0){const p=(i-1)>>1;if(heap[p]![0]<=score)break;heap[i]=heap[p]!;i=p}
      heap[i]=[score,node]
    }
    const pop=()=>{
      const top=heap[0]!,tail=heap.pop()!
      if(heap.length){
        let i=0
        while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1]![0]<heap[j]![0])j++;if(heap[j]![0]>=tail[0])break;heap[i]=heap[j]!;i=j}
        heap[i]=tail
      }
      return top[1]
    }
    for(const node of [first.from,first.to]){
      const c=distance(from,this.points.get(node)!)
      cost.set(node,c);push(c+distance(this.points.get(node)!,to),node)
    }
    let end:number|undefined
    while(heap.length){
      const node=pop()
      if(done.has(node))continue
      done.add(node)
      if(goal.has(node)){end=node;break}
      for(const l of this.legs.get(node)??[]){
        const c=cost.get(node)!+l.cost
        if(c>=(cost.get(l.to)??Infinity))continue
        cost.set(l.to,c);back.set(l.to,l);push(c+distance(l.b,to),l.to)
      }
    }
    if(end===undefined)return null
    const chain:Leg[]=[]
    for(let l=back.get(end);l;l=back.get(l.from))chain.push(l)
    chain.reverse()
    const line:Point[]=[from]
    for(const l of chain){
      // Cut the ends short: a corner is rounded over the pavement, not walked
      // out to the middle of the crossing.
      const trim=Math.min(l.side,l.length*.35)/l.length
      line.push(shifted(l,[mix(l.a[0],l.b[0],trim),mix(l.a[1],l.b[1],trim)]),shifted(l,[mix(l.a[0],l.b[0],1-trim),mix(l.a[1],l.b[1],1-trim)]))
    }
    // Do not walk back to the start of the first street or past the end of the last.
    const joined=(list:Point[],p:Point)=>{
      let at=1,d=Infinity,foot=list[0]!
      for(let i=1;i<list.length;i++){const n=projectToSegment(p[0],p[1],list[i-1]!,list[i]!);if(n.distance<d){d=n.distance;at=i;foot=[n.x,n.z]}}
      return [foot,...list.slice(at)]
    }
    let middle=line.slice(1)
    if(middle.length>1)middle=joined(middle,from)
    if(middle.length>1)middle=joined([...middle].reverse(),to).reverse()
    return [from,...middle,to]
  }
}

/** The lane a car keeps to over a chain of streets, with its corners rounded. */
export function laneLine(edges:readonly Edge[],start=0,end=1):Point[]{
  const spans=edges.map((e,i)=>{
    const lo=i?0:start,hi=i===edges.length-1?end:1
    return {e,a:leftLane(e,lo),b:leftLane(e,hi),l:e.length*(hi-lo),yaw:Math.atan2(e.b[0]-e.a[0],e.b[1]-e.a[1])}
  }).filter(s=>s.l>.05)
  const out:Point[]=[]
  let head=0
  spans.forEach((s,i)=>{
    const next=spans[i+1],ux=(s.b[0]-s.a[0])/s.l,uz=(s.b[1]-s.a[1])/s.l
    out.push([s.a[0]+ux*head,s.a[1]+uz*head])
    if(!next){out.push(s.b);return}
    const turn=Math.abs(Math.atan2(Math.sin(next.yaw-s.yaw),Math.cos(next.yaw-s.yaw)))
    const cut=turn<.12?0:Math.min(turn>.6?8:4,s.l*.45),lead=turn<.12?0:Math.min(turn>.6?8:4,next.l*.45)
    const p:Point=[s.b[0]-ux*cut,s.b[1]-uz*cut],vx=(next.b[0]-next.a[0])/next.l,vz=(next.b[1]-next.a[1])/next.l
    const q:Point=[next.a[0]+vx*lead,next.a[1]+vz*lead],cross=ux*vz-uz*vx
    out.push(p)
    if(cut){
      // Both lanes carried on until they meet; near a U-turn simply between them.
      let c:Point=[(s.b[0]+next.a[0])/2,(s.b[1]+next.a[1])/2]
      if(Math.abs(cross)>.2){const t=((q[0]-p[0])*vz-(q[1]-p[1])*vx)/cross;if(t>0&&t<30)c=[p[0]+ux*t,p[1]+uz*t]}
      for(let k=1;k<6;k++){const t=k/6,w=1-t;out.push([w*w*p[0]+2*w*t*c[0]+t*t*q[0],w*w*p[1]+2*w*t*c[1]+t*t*q[1]])}
    }
    head=lead
  })
  return out
}

/** Legal way for a car from where it stands to the kerb nearest a place. */
export function driveRoute(graph:StreetNetwork,from:Point,yaw:number,to:Point):Point[]|null{
  const near=(p:Point,heading?:number)=>{
    const list:{e:Edge;t:number;d:number}[]=[]
    for(const e of graph.motorEdges()){
      const hit=projectToSegment(p[0],p[1],e.a,e.b)
      if(hit.distance>400)continue
      const turn=heading===undefined?0:1-Math.cos(Math.atan2(e.b[0]-e.a[0],e.b[1]-e.a[1])-heading)
      // A deck overhead or a tunnel is not where the car is standing.
      list.push({e,t:hit.t,d:hit.distance+turn*9+(e.road.bridge||e.road.tunnel||e.road.layer?12:0)})
    }
    list.sort((a,b)=>a.d-b.d)
    return list.filter(q=>q.d<list[0]!.d+(heading===undefined?9:14)).slice(0,6)
  }
  const starts=near(from,yaw),ends=near(to)
  let best:Point[]|null=null,least=Infinity
  for(const s of starts)for(const g of ends){
    let edges:Edge[]|null
    if(s.e===g.e&&g.t>=s.t)edges=[s.e]
    else{
      const middle=s.e.to===g.e.from?[]:graph.route(s.e.to,g.e.from,s.e)
      edges=middle&&[s.e,...middle,g.e]
    }
    if(!edges)continue
    const length=edges.reduce((n,e)=>n+e.length,0)-s.t*s.e.length-(1-g.t)*g.e.length+s.d*4+g.d*4
    if(length<least){least=length;best=laneLine(edges,s.t,g.t)}
  }
  return best
}
