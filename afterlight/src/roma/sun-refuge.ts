import type {District,Road} from '../world/types.ts'
import {walkLine} from './sun-stop.ts'
import {sunJunction} from './sun-yat-sen.ts'

// © OpenStreetMap contributors, ODbL 1.0. Only the interval between the
// two signal nodes is a refuge. The approaches to 8676744417 stay narrow.
type Station=readonly [node:number,x:number,z:number,carriageway?:number]
const north:Station[]=[
  [1942291743,-468.90,229.01,488336079],[9507691645,-460,228.98],
  [9507691646,-459.97,232.42],[8676728116,-451.65,232.39,819061611],
  [8676744417,-447.34,232.37],
]
const east:Station[]=[
  [8676744417,-447.34,232.37],[8676744420,-446.25,239.24,206824232],
  [8676744419,-444.70,249.07,708078919],
]
type Network=Pick<District,'roads'|'paths'|'crossings'>
const level=(r:Road)=>r.layer===0&&!r.bridge&&!r.tunnel
const opening=2*walkLine.halfSpacing-walkLine.depth

function paired(path:Road,stations:Station[],d:Network,alt:ReadonlyMap<number,number>,replaced?:number){
  if(path.kind!=='footway'||!level(path)||path.widthSource!=='estimated'||path.width!==2.4||
     path.nodes.length!==stations.length||path.points.length!==stations.length)return false
  return stations.every(([id,x,z,way],i)=>{
    if(path.nodes[i]!==id||path.points[i][0]!==x||path.points[i][1]!==z||(alt.get(id)??0)!==0)return false
    if(!way)return true
    const m=d.crossings.find(c=>c.id===id)
    if(m?.crossing!=='traffic_signals'||m.p[0]!==x||m.p[1]!==z||alt.get(id)!==0||way===replaced)return false
    const r=d.roads.find(r=>r.id===way)
    if(!r||!level(r)||!r.oneway)return false
    // Avenue emits a walk line at the beginning of a road segment only.
    const k=r.nodes.indexOf(id)
    return k>=0&&k+1<r.points.length&&r.points[k][0]===x&&r.points[k][1]===z
  })
}

function section(r:Road,start:number,end:number,width:number):Road{
  return {...r,width,points:r.points.slice(start,end+1),nodes:r.nodes.slice(start,end+1)}
}

// Rendering and heel/toe height sampling consume the same strips. Split
// under the asphalt, never at the exposed bends in the northern median.
// Road graph, traffic and the attributed source widths remain untouched.
export function* sunRefugePaths(d:Network,alt:ReadonlyMap<number,number>,replaced?:number):Generator<Road>{
  let intact:boolean|undefined
  for(const r of d.paths){
    const stations=r.id===936392054?north:r.id===936392055?east:undefined
    if(!stations||!paired(r,stations,d,alt,replaced)||!(intact??=sunJunction(d.roads,alt,replaced))){
      yield r
      continue
    }
    if(stations===north){
      yield section(r,0,3,opening)
      yield section(r,3,4,r.width)
    }else{
      yield section(r,0,1,r.width)
      yield section(r,1,2,opening)
    }
  }
}
