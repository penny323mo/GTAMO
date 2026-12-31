import {distance, mix, type Edge, type Point, type Road} from './types.ts'

import {carvalhoServiceRoads,carvalhoWay,type RouteGraph,type RouteVehicle} from './carvalho-access.ts'
import {laneOffset} from './lane-position.ts'

export const testCircuit=[1816987771,518488395,518485384,1816987763,1816987771]
/** Praceta 24 de Junho's lay-by, where terminating buses stand. OSM has no bus tag on it. */
export const busStands:ReadonlySet<number>=new Set([409750483])
export function drivable(r:Road){
  return !busStands.has(r.id) && !['private','no','agricultural','forestry','permit','delivery','emergency'].includes(r.access)
    && r.kind!=='busway' && r.kind!=='construction' && r.kind!=='proposed'
}

export function leftLane(e:Edge,t:number):Point {
  const {a,b,length,road}=e
  const shift=laneOffset(road)
  return [mix(a[0],b[0],t)+(b[1]-a[1])/length*shift,
          mix(a[1],b[1],t)-(b[0]-a[0])/length*shift]
}

interface Visit { node:number; via?:Edge; prev?:Visit; cost:number; score:number }
class Heap {
  items:Visit[]=[]
  push(v:Visit){
    const a=this.items
    let i=a.length
    while(i>0){
      const p=(i-1)>>1
      if(a[p].score<=v.score)break
      a[i]=a[p]
      i=p
    }
    a[i]=v
  }
  pop(){
    const a=this.items, head=a[0], tail=a.pop()!
    if(a.length){
      let i=0
      while(i*2+1<a.length){
        let j=i*2+1
        if(j+1<a.length && a[j+1].score<a[j].score)j++
        if(a[j].score>=tail.score)break
        a[i]=a[j]
        i=j
      }
      a[i]=tail
    }
    return head
  }
}

type Rule={allow:Set<number>;deny:Set<number>;noUTurn:boolean}
export class StreetNetwork {
  private adjacency=new Map<number,Edge[]>()
  private coordinates=new Map<number,Point>()
  private restrictions=new Map<string,Rule>()
  private access=new Map<number,{original:Edge[];motorcar:Edge[];publicService:Edge[]}>()
  constructor(data:RouteGraph){
    const service=carvalhoServiceRoads(data)
    const add=(from:number,to:number,a:Point,b:Point,road:Road)=>{
      const length=distance(a,b)
      if(length<0.001)return
      let list=this.adjacency.get(from)
      if(!list)this.adjacency.set(from,list=[])
      this.coordinates.set(from,a); this.coordinates.set(to,b)
      list.push({from,to,a,b,road,length})
    }
    for(const r of data.roads){
      if(!drivable(r)&&!service.has(r))continue
      for(let i=1;i<r.nodes.length;i++){
        add(r.nodes[i-1],r.nodes[i],r.points[i-1],r.points[i],r)
        if(!r.oneway)add(r.nodes[i],r.nodes[i-1],r.points[i],r.points[i-1],r)
      }
    }
    // Share one adjacency graph. Only nodes touching a restricted way differ.
    for(const r of data.roads)if(carvalhoWay(r.id))for(const n of r.nodes){
      const list=this.adjacency.get(n)
      if(!list||this.access.has(n))continue
      // The packed motor_vehicle field alone opens the neck and deck.
      // Even a route beginning on the bridge must satisfy the full grant.
      const motorcar=list.filter(e=>!carvalhoWay(e.road.id))
      this.access.set(n,{
        original:list.filter(e=>drivable(e.road)),motorcar,
        publicService:service.size?list:motorcar
      })
    }
    for(const r of data.restrictions){
      if(r.except?.split(';').includes('motorcar'))continue
      const way=(role:string)=>r.members.filter(([name,kind])=>name===role && kind==='w').map(m=>m[2])
      const via=r.members.find(([name,kind])=>name==='via' && kind==='n')?.[2]
      if(!via)continue
      for(const from of way('from')){
        const key=via+'/'+from
        const rule:Rule=this.restrictions.get(key)??{allow:new Set(),deny:new Set(),noUTurn:false}
        for(const to of way('to')){
          if(r.rule==='no_u_turn' && from===to)rule.noUTurn=true
          else if(r.rule.startsWith('only_'))rule.allow.add(to)
          else if(r.rule.startsWith('no_'))rule.deny.add(to)
        }
        this.restrictions.set(key,rule)
      }
    }
  }
  // Unprofiled callers inspect the original topology for physical simulation.
  // Navigation always passes an explicit profile, defaulting to a private car.
  edgesFrom(node:number,prev?:Edge,vehicle?:RouteVehicle):readonly Edge[]{
    const access=this.access.get(node)
    const list=!access?this.adjacency.get(node)??[]:vehicle===undefined?access.original:
      vehicle==='bus'||vehicle==='taxi'?access.publicService:access.motorcar
    if(!prev)return list
    const rule=this.restrictions.get(node+'/'+prev.road.id)
    if(!rule)return list
    return list.filter(e=>(!rule.allow.size || rule.allow.has(e.road.id)) &&
      !rule.deny.has(e.road.id) && !(rule.noUTurn && prev.from===e.to))
  }
  /** Every stretch a private car may use, in its legal directions. */
  *motorEdges():Generator<Edge>{
    for(const node of this.adjacency.keys())yield* this.edgesFrom(node,undefined,'motorcar')
  }
  nearestNode(p:Point,vehicle:RouteVehicle='motorcar'){
    let best=Infinity, id:number|undefined
    for(const [k,xy] of this.coordinates){
      const d=(xy[0]-p[0])**2+(xy[1]-p[1])**2
      if(d<best && this.edgesFrom(k,undefined,vehicle).length){best=d;id=k}
    }
    return id
  }
  route(start:number,goal:number,incoming?:Edge,vehicle:RouteVehicle='motorcar'):Edge[]|null {
    const dest=this.coordinates.get(goal)
    if(!dest || !this.coordinates.has(start))return null
    const heap=new Heap(),seen=new Set<string>()
    heap.push({node:start,cost:0,score:0,via:incoming})
    while(heap.items.length){
      const cur=heap.pop()
      if(cur.node===goal){
        const path:Edge[]=[]
        for(let k=cur;k.prev;k=k.prev)path.push(k.via!)
        return path.reverse()
      }
      const key=cur.node+'/'+cur.via?.from+'/'+cur.via?.road.id
      if(seen.has(key))continue
      seen.add(key)
      for(const e of this.edgesFrom(cur.node,cur.via,vehicle)){
        const cost=cur.cost+e.length
        heap.push({node:e.to,cost,score:cost+distance(e.b,dest),prev:cur,via:e})
      }
    }
    return null
  }
  routeThrough(stops:number[],vehicle:RouteVehicle='motorcar'):Edge[]{
    const path:Edge[]=[]
    for(let i=1;i<stops.length;i++){
      const leg=this.route(stops[i-1],stops[i],path.at(-1),vehicle)
      if(!leg)throw new Error('No permitted road between '+stops[i-1]+' and '+stops[i])
      path.push(...leg)
    }
    return path
  }
}
