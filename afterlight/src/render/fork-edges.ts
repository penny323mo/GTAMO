import type {Point,Road} from '../world/types.ts'

// The two old bridge slip roads are tagged secondary like the deck.
// Treat only the actual surface fork, never a nearby underpass or flyover.
export function carvalhoArm(r:Road){
  return r.kind==='secondary'&&r.oneway&&r.lanes===2&&r.width===6.95&&r.access==='no'&&
    !r.tunnel&&!r.bridge&&!r.layer&&((r.id===173871927&&r.nodes[0]===594810780)||
    (r.id===183958886&&r.nodes.at(-1)===594810780))
}

// Every street that meets this one at the same level opens the kerb,
// yellow line and lane dashes where its asphalt crosses them. At a sharp
// corner that is much further than a fixed distance from the shared point.
export function meetingStreets(ground:Map<Road,Float32Array>){
  const at=new Map<number,Road[]>()
  for(const r of ground.keys())for(const node of new Set(r.nodes)){
    const list=at.get(node)
    if(list)list.push(r)
    else at.set(node,[r])
  }
  const meets=new Map<Road,Set<Float32Array>>()
  for(const list of at.values())if(list.length>1)for(const r of list)for(const o of list)if(o!==r){
    let strips=meets.get(r)
    if(!strips)meets.set(r,strips=new Set())
    strips.add(ground.get(o)!)
  }
  return meets
}

// A short link between two streets ends inside a third that it never names.
// Look one street further, so that no kerb is left standing in a carriageway.
export function streetsAround(ground:Map<Road,Float32Array>){
  const meets=meetingStreets(ground),own=new Map([...ground].map(([r,strip])=>[strip,r])),wide=new Map<Road,Set<Float32Array>>()
  for(const [r,strips] of meets){
    const all=new Set(strips)
    for(const strip of strips)for(const next of meets.get(own.get(strip)!)??[])all.add(next)
    all.delete(ground.get(r)!)
    wide.set(r,all)
  }
  return wide
}

/** before and after: where the next way goes on. shut: the street ends here in a kerb. */
export type Carried={before?:Point;after?:Point;shut?:[boolean,boolean]}
const street=/^(residential|unclassified|living_street|tertiary)$/
/** Two ways that meet end to end, and nothing else there, are one street: its kerb
 * runs on round the bend instead of being cut back by the square end of the other. */
export function carriedOn(flat:ReadonlyMap<Road,Float32Array>,junctions:ReadonlyMap<number,number>,forks:Map<Road,Set<Float32Array>>,covered:(x:number,z:number,except:Road)=>boolean=()=>false){
  const ends=new Map<number,[Road,boolean][]>(),out=new Map<Road,Carried>()
  for(const r of flat.keys())for(const last of [false,true]){
    const id=last?r.nodes.at(-1)!:r.nodes[0]!,list=ends.get(id)
    if(list)list.push([r,last]);else ends.set(id,[[r,last]])
  }
  for(const [id,list] of ends){
    if(list.length===1&&junctions.get(id)===1&&street.test(list[0]![0].kind)){
      const [r,last]=list[0]!,at=last?r.points.at(-1)!:r.points[0]!,a=last?r.points.at(-2)!:r.points[1]!,l=Math.hypot(at[0]-a[0],at[1]-a[1])
      // Not where the map only breaks off a stride before another street.
      if(l<1||[.6,2,3.6].some(d=>covered(at[0]+(at[0]-a[0])/l*d,at[1]+(at[1]-a[1])/l*d,r)))continue
      const c=out.get(r)??{};c.shut??=[false,false];c.shut[last?1:0]=true;out.set(r,c);continue
    }
    if(list.length!==2||junctions.get(id)!==2)continue
    const [[r,last],[q,tail]]=list as [[Road,boolean],[Road,boolean]]
    if(r===q||Math.abs(r.width-q.width)>.05||(r.kind==='service')!==(q.kind==='service'))continue
    const at=last?r.points.at(-1)!:r.points[0]!,a=last?r.points.at(-2)!:r.points[1]!,b=tail?q.points.at(-2)!:q.points[1]!
    const x=at[0]-a[0],z=at[1]-a[1],X=b[0]-at[0],Z=b[1]-at[1]
    if(Math.abs(Math.atan2(x*Z-z*X,x*X+z*Z))>1.2)continue
    for(const [road,end,far,other] of [[r,last,b,q],[q,tail,a,r]] as const){
      const c=out.get(road)??{};if(end)c.after=far;else c.before=far;out.set(road,c)
      const near=forks.get(road);if(near){const less=new Set(near);less.delete(flat.get(other)!);forks.set(road,less)}
    }
  }
  return out
}

/** Where ways meet end to end at an angle, their square ends leave a wedge of
 * bare ground on the outside of the bend. A round joint, no wider than the second
 * widest arm, fills it without bulging past either street. */
export function streetJoints(roads:Iterable<Road>){
  const arms=new Map<number,{at:Point;half:number[];ends:number}>()
  for(const r of roads)r.nodes.forEach((node,i)=>{
    const end=i===0||i===r.nodes.length-1
    let j=arms.get(node)
    if(!j)arms.set(node,j={at:r.points[i],half:[],ends:0})
    j.half.push(r.width/2)
    if(end)j.ends++
    else j.half.push(r.width/2)
  })
  const joints:{at:Point;radius:number}[]=[]
  for(const j of arms.values())if(j.ends&&j.half.length>1)joints.push({at:j.at,radius:j.half.sort((a,b)=>b-a)[1]})
  return joints
}
export const roundJoint=([x,z]:Point,radius:number):Point[]=>Array.from({length:20},(_,i)=>
  [x+radius*Math.cos(i*Math.PI/10),z+radius*Math.sin(i*Math.PI/10)])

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
