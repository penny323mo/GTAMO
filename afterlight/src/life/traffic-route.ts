import type {StreetNetwork} from '../world/network.ts'
import {drivable} from '../world/network.ts'
import type {District,Edge,Road} from '../world/types.ts'

/** Continue a driver along the mapped network. A mapped way is only a piece
 * of a street: its last node is almost never a place to park. */
export const routeAhead=190
type Rules=District['restrictions']

const heading=(e:Edge)=>Math.atan2(e.b[0]-e.a[0],e.b[1]-e.a[1])
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const mixed=(a:number,b:number)=>{
  let h=Math.imul(a^(a>>>15)^b,0x2c1b3c6d)>>>0
  h=Math.imul(h^(h>>>12),0x297a2d39)>>>0
  return ((h^(h>>>15))>>>0)/0x100000000
}
export const throughRoad=(r:Road)=>drivable(r)&&r.width>=2.7&&r.nodes.length===r.points.length

/** StreetNetwork applies via-node rules. Prohibitions through a short middle
 * way need the driver's previous street as well. */
function banned(rules:Rules,path:readonly Edge[],next:Edge){
  if(!rules)return false
  const ways:number[]=[]
  for(let i=path.length-1;i>=0&&ways.length<4;i--)if(path[i].road.id!==ways.at(-1))ways.push(path[i].road.id)
  for(const rule of rules){
    if(rule.except?.split(';').includes('motorcar'))continue
    const via=rule.members.filter(([role,kind])=>role==='via'&&kind==='w').map(m=>m[2])
    if(!via.length||via.at(-1)!==ways[0]||next.road.id===ways[0])continue
    const from=rule.members.some(([role,kind,id])=>role==='from'&&kind==='w'&&id===ways[via.length])
    if(!from||via.some((id,i)=>ways[via.length-1-i]!==id))continue
    const to=rule.members.some(([role,kind,id])=>role==='to'&&kind==='w'&&id===next.road.id)
    if(rule.rule.startsWith('only_')?!to:to)return true
  }
  return false
}

function choices(graph:StreetNetwork,path:readonly Edge[],rules:Rules){
  const last=path.at(-1)!
  return graph.edgesFrom(last.to,last,'motorcar').filter(e=>e.to!==last.from&&throughRoad(e.road)&&
    Math.abs(wrap(heading(e)-heading(last)))<2.3&&!banned(rules,path,e))
}

type Outside=(p:readonly [number,number])=>boolean

/** Metres a driver can still legally cover, up to the horizon. */
function room(graph:StreetNetwork,path:Edge[],want:number,rules:Rules,budget:{n:number},outside:Outside):number{
  if(want<=0||budget.n--<=0)return 0
  // Only part of the city is loaded. A street leaving it is not a dead end.
  if(outside(path.at(-1)!.b))return want
  let best=0
  for(const e of choices(graph,path,rules)){
    path.push(e)
    best=Math.max(best,e.length+room(graph,path,want-e.length,rules,budget,outside))
    path.pop()
    if(best>=want)break
  }
  return best
}

/** Extend a directed path. Streets are followed by default, with stable,
 * seeded variety at real junctions. A branch that soon dead-ends is avoided. */
export function continueRoute(graph:StreetNetwork,start:readonly Edge[],seed:number,metres:number,rules?:Rules,outside:Outside=()=>false){
  const path=start.slice()
  let added=0
  for(let hop=0;added<metres&&hop<160;hop++){
    const options=choices(graph,path,rules)
    if(!options.length)break
    const last=path.at(-1)!
    let chosen=options[0],top=-Infinity
    if(options.length>1)for(const e of options){
      path.push(e)
      const reach=e.length+room(graph,path,140-e.length,rules,{n:220},outside)
      path.pop()
      const turn=Math.abs(wrap(heading(e)-heading(last)))
      const score=Math.min(reach,140)/28-(reach<140?6:0)-turn*.9-(e.road.kind==='service'?last.road.kind==='service'?2.4:5.5:0)+
        (e.road.id===last.road.id?.35:0)+mixed(seed,e.to)*2.3
      if(score>top){top=score;chosen=e}
    }
    path.push(chosen);added+=chosen.length
  }
  return {edges:path,added}
}
