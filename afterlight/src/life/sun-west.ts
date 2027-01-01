import {StreetNetwork} from '../world/network.ts'
import {distance,type District,type Edge,type Road} from '../world/types.ts'

// Sun Yat-Sen through the westbound underpass. These are directed OSM
// links, including the distinct decks flanking the two flat approaches.
const sections=[
  [488299629,0,4806173112,1846260870],
  [488299630,0,1846260870,518464514],
  [138279930,1,518464514,518464520],
  [138279932,0,518464520,518464523],
  [377881820,0,518464523,3283791836],
  [321628336,-1,3283791836,1516025619],
  [138279928,-2,1516025619,518264997],
  [321628431,0,518264997,4806185179]
]
export const westWays:ReadonlySet<number>=new Set(sections.map(([id])=>id))

/** Join only contiguous, validated sections in the current live district.
 * A missing link or changed turn splits the run even on a previously used path. */
export function westRuns(d:District,alt:ReadonlyMap<number,number>,excluded:Set<number>){
  const runs:Edge[][]=[]
  if(!d.restrictions||!d.roads.some(r=>westWays.has(r.id)))return runs
  const roads=sections.map(([id,layer,start,end])=>{
    const r=d.roads.find(w=>w.id===id)
    if(!r||excluded.has(id)||!r.oneway||r.kind!=='primary'||r.layer!==layer||
       r.bridge!==(layer===1)||r.tunnel!==(layer===-2)||r.width!==(id===488299629?10.1:6.95)||
       r.nodes[0]!==start||r.nodes.at(-1)!==end||r.nodes.length!==r.points.length||
       // Only the underpass and the ramps at its ends lie below the street.
       r.nodes.some(n=>{const y=alt.get(n);return y===undefined||y>0||y<0&&layer>=0&&id!==321628431&&id!==377881820})||r.points.some(([x,z],i)=>!Number.isFinite(x+z)||i>0&&x>=r.points[i-1][0]))return
    return r
  })
  const network=new StreetNetwork({roads:roads.filter((r):r is Road=>!!r),restrictions:d.restrictions})
  let run:Edge[]=[]
  for(const r of roads){
    if(!r){run=[];continue}
    const edges:Edge[]=[]
    for(let i=1;i<r.nodes.length;i++){
      const e=network.edgesFrom(r.nodes[i-1],edges.at(-1)).find(e=>e.road===r&&e.to===r.nodes[i])
      if(!e)break
      edges.push(e)
    }
    if(edges.length!==r.nodes.length-1){run=[];continue}
    const prev=run.at(-1),next=edges[0]
    // StreetNetwork checks via-node restrictions. Never enter a restricted
    // via-way or ignore a compulsory turn through a different via-way.
    if(prev&&(prev.to!==next.from||distance(prev.b,next.a)!==0||
      !network.edgesFrom(prev.to,prev).includes(next)||
      d.restrictions.some(rule=>!rule.except?.split(';').includes('motorcar')&&
        rule.members.some(([role,type,id])=>role==='from'&&type==='w'&&id===prev.road.id)&&
        rule.members.some(([role,type,id])=>role==='via'&&type==='w'&&(rule.rule.startsWith('only_')||id===r.id)))))run=[]
    if(!run.length)runs.push(run)
    run.push(...edges)
  }
  return runs.filter(run=>run[0].road!==run.at(-1)!.road)
}
