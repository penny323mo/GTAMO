import type {Point,Road} from '../world/types.ts'

// The two old bridge slip roads are tagged secondary like the deck.
// Treat only the actual surface fork, never a nearby underpass or flyover.
export function carvalhoArm(r:Road){
  return r.kind==='secondary'&&r.oneway&&r.lanes===2&&r.width===6.95&&r.access==='no'&&
    !r.tunnel&&!r.bridge&&!r.layer&&((r.id===173871927&&r.nodes[0]===594810780)||
    (r.id===183958886&&r.nodes.at(-1)===594810780))
}

// Only a mapped, shared junction with a ground-level connector can cut
// an edge. Parallel lanes, crossing bridges and disconnected ways keep it.
export function forkNeighbours(ground:Map<Road,Float32Array>){
  const links=new Map<number,Road[]>()
  for(const r of ground.keys())if(r.kind.endsWith('_link')||carvalhoArm(r))for(const node of r.nodes){
    let list=links.get(node)
    if(!list)links.set(node,list=[])
    list.push(r)
  }
  const neighbours=new Map<Road,Set<Float32Array>>()
  function connect(r:Road,other:Road){
    let strips=neighbours.get(r)
    if(!strips)neighbours.set(r,strips=new Set())
    strips.add(ground.get(other)!)
  }
  for(const r of ground.keys())for(const node of r.nodes){
    const list=links.get(node)
    if(list)for(const link of list)if(link!==r){
      connect(r,link)
      connect(link,r)
    }
  }
  return neighbours
}

// Express the adjacent asphalt in local metres along and across the edge.
// Clip each of the same two triangles that Faces.strip emits to the band
// occupied by yellow paint and kerb. Leave 14 cm for the opposite kerb
// and 1 cm clearance at either end of the projecting square corners.
export function forkSpans(strips:Set<Float32Array>,a:Point,u:number,v:number,
  side:number,edge:number,lo:number,hi:number){
  const pad=.15,inner=edge-.15-.091/2-pad,outer=edge+.14+pad
  const cuts:Point[]=[]
  for(const strip of strips){
    const local=(i:number):Point=>{
      const x=strip[i]-a[0],z=strip[i+2]-a[1]
      return [x*u+z*v,side*(z*u-x*v)]
    }
    for(let i=7;i<strip.length;i+=7){
      const p=local(i-7),q=local(i-4),r=local(i),s=local(i+3)
      if(Math.max(p[1],q[1],r[1],s[1])<inner||Math.min(p[1],q[1],r[1],s[1])>outer)continue
      for(const tri of [[p,q,r],[r,q,s]]){
        let start=Infinity,end=-Infinity
        for(let k=0;k<3;k++){
          const [x,z]=tri[k],[xx,zz]=tri[(k+1)%3]
          if(z>=inner&&z<=outer){start=Math.min(start,x);end=Math.max(end,x)}
          for(const bound of [inner,outer])if((z<bound)!==(zz<bound)){
            const t=x+(xx-x)*(bound-z)/(zz-z)
            start=Math.min(start,t);end=Math.max(end,t)
          }
        }
        if(start-pad<hi&&end+pad>lo)cuts.push([start-pad,end+pad])
      }
    }
  }
  const clear:Point[]=[]
  for(const [start,end] of cuts.sort(([a],[b])=>a-b)){
    if(start>lo)clear.push([lo,start])
    lo=Math.max(lo,end)
  }
  if(hi>lo)clear.push([lo,hi])
  return clear
}
