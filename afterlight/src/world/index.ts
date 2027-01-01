import {isCanopy} from './open-roofs.ts'
import type {City,District,Feature,Marker,Point} from './types.ts'

// A shoreline has thousands of corners, and a point only ever asks about the
// few edges that cross its own latitude. Sort them into bands once.
type Bands={n:number;low:number;high:number;size:number;rows:Int32Array[]}
const banded=new WeakMap<Point[],Bands>(),large=48
function bandsOf(p:Point[]){
  const known=banded.get(p)
  if(known?.n===p.length)return known
  let low=Infinity,high=-Infinity
  for(const [,z] of p){if(z<low)low=z;if(z>high)high=z}
  const count=Math.min(512,Math.ceil(p.length/4)),size=(high-low)/count||1,lists:number[][]=Array.from({length:count},()=>[])
  const row=(z:number)=>Math.min(count-1,Math.max(0,Math.floor((z-low)/size)))
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[i][1],b=p[j][1]
    if(a===b)continue
    for(let k=row(Math.min(a,b)),end=row(Math.max(a,b));k<=end;k++)lists[k].push(i)
  }
  const bands={n:p.length,low,high,size,rows:lists.map(l=>Int32Array.from(l))}
  banded.set(p,bands)
  return bands
}
export function contains(x:number,z:number,p:Point[]){
  let inside=false
  if(p.length>large){
    const b=bandsOf(p)
    if(!(z>=b.low&&z<=b.high))return false
    for(const i of b.rows[Math.min(b.rows.length-1,Math.floor((z-b.low)/b.size))]){
      const [ax,az]=p[i],[bx,bz]=p[i?i-1:p.length-1]
      if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
    }
    return inside
  }
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [ax,az]=p[i], [bx,bz]=p[j]
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
  }
  return inside
}
const keys=['roads','paths','buildings','water','parks','coast','land','stops','lights','crossings'] as const
type Kind=typeof keys[number]
type Extent={kind:Kind; item:Feature|Marker; x0:number;z0:number;x1:number;z1:number}
const side=128
const slot=(x:number,z:number)=>x*10000+z
const cell=(n:number)=>Math.floor(n/side)
export class CityIndex{
  private grid=new Map<number,Extent[]>()
  private large:Extent[]=[]
  private turns=new Map<number,City['restrictions']>()
  constructor(city:City){
    // Index by incoming way. A compulsory turn can prohibit a move even
    // when its target lies beyond the current streaming window.
    for(const rule of city.restrictions??[])for(const [role,kind,way] of rule.members){
      if(role!=='from'||kind!=='w')continue
      const list=this.turns.get(way)??[]
      list.push(rule)
      this.turns.set(way,list)
    }
    for(const kind of keys){
      for(const item of city[kind]){
        const points='p' in item?[item.p]:item.points
        let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
        for(const [x,z] of points){
          x0=Math.min(x,x0);x1=Math.max(x,x1)
          z0=Math.min(z,z0);z1=Math.max(z,z1)
        }
        const extent={item,kind,x0,x1,z0,z1}
        if((cell(x1)-cell(x0)+1)*(cell(z1)-cell(z0)+1)>72){
          this.large.push(extent)
          continue
        }
        for(let x=cell(x0);x<=cell(x1);x++)for(let z=cell(z0);z<=cell(z1);z++){
          const key=slot(x,z)
          let list=this.grid.get(key)
          if(!list)this.grid.set(key,list=[])
          list.push(extent)
        }
      }
    }
  }
  /** Nowhere to stand: in a building, in the water or off the land. */
  solid(x:number,z:number){
    const d=this.select(x,z,3),inside=(list:readonly Feature[])=>list.some(f=>contains(x,z,f.points))
    return d.buildings.some(b=>b.base<2.1&&!isCanopy(b)&&contains(x,z,b.points))||inside(d.water)||!inside(d.land)
  }
  select(x:number,z:number,r:number,rz=r):District{
    if(!Number.isFinite(x+z+r+rz) || r<0 || rz<0 || r>1500 || rz>1500)throw Error('Invalid view')
    const result:District={roads:[],paths:[],buildings:[],land:[],parks:[],water:[],coast:[],stops:[],lights:[],crossings:[]}
    const seen=new Set<Extent>()
    function visit(e:Extent){
      if(seen.has(e) || e.x1<x-r || e.x0>x+r || e.z1<z-rz || e.z0>z+rz)return
      seen.add(e)
      const list:(Feature|Marker)[]=result[e.kind]
      list.push(e.item)
    }
    this.large.forEach(visit)
    for(let ix=cell(x-r);ix<=cell(x+r);ix++)
      for(let iz=cell(z-rz);iz<=cell(z+rz);iz++)this.grid.get(slot(ix,iz))?.forEach(visit)
    const rules=new Set<City['restrictions'][number]>()
    for(const road of result.roads)for(const rule of this.turns.get(road.id)??[])rules.add(rule)
    result.restrictions=[...rules]
    return result
  }
}
