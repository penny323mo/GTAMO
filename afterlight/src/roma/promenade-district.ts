import {Group,type Vector3} from 'three'
import type {Building} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {freeGroup} from '../render/geometry.ts'
import {Cluster,Plot,finishSample,type Region} from './promenade-kit.ts'
import {surrounds} from './promenade-ground.ts'
import {civic} from './promenade-civic.ts'
import {yard,shed} from './promenade-yards.ts'

/** © OpenStreetMap contributors, ODbL 1.0. The centres reject displaced same-ID inputs.
 * Only M44 has a tagged use. The remaining seven are provisional low facilities. */
const sites:[number,Region,number,number][]=[
 [404194489,'m44',377.51,354.49],
 [1026990111,'site',395.12,245.96],[1026990112,'site',382.08,267.615],
 [1026990113,'foreshore',-435.55,496.97],[1026990114,'foreshore',-420.07,477.47],
 [1026990115,'foreshore',-402.715,455.27],[1026990116,'foreshore',-385.47,433.365],
 [1026990117,'foreshore',-370.135,412.935],
]
export const promenadeIds:number[]=sites.map(([id])=>id)

export function createPromenadeDistrict(buildings:Building[]){
 const root=new Group(),colliders:Obstacle[]=[],valid=new Map<number,Building>()
 root.name='promenade'
 for(const b of buildings){
  const i=promenadeIds.indexOf(b.id)
  if(i<0||valid.has(b.id)||b.points.length!==4)continue
  const [,area,x,z]=sites[i]
  const max=area==='m44'?7:area==='site'?17.5:15.5
  const expected=area==='m44'?5:area==='site'?7:9
  const ok=b.points.every(([a,c],j)=>{
   const [u,v]=b.points[(j+1)%4],[r,s]=b.points[(j+2)%4]
   const cross=(u-a)*(s-v)-(v-c)*(r-u)
   return Math.hypot(x-a,z-c)<max&&Math.hypot(a-u,c-v)>expected&&Math.abs(cross)>32&&Math.hypot((r+a)/2-x,(s+c)/2-z)<.13
  })
  if(ok)valid.set(b.id,b)
 }
 const groups=new Map<Region,Cluster>()
 for(const [id,name] of sites){
  const b=valid.get(id)
  if(!b)continue
  let group=groups.get(name)
  if(!group){
   const [x,z,reach]=name==='m44'?[377.5,354.5,6]:name==='site'?[392,257,22]:[-403,455,66]
   group=new Cluster(root,{name,x,z,reach});groups.set(name,group)
  }
  const plot=new Plot(b,colliders)
  if(name==='m44')civic(plot)
  else if(name==='site')yard(plot)
  else shed(plot)
  plot.bake(group)
 }
 const clusters:Cluster[]=[]
 if(groups.size){
  surrounds(groups,colliders,new Set(valid.keys()))
  const sample=finishSample()
  for(const group of groups.values()){group.bake(sample);clusters.push(group)}
  groups.clear()
 }
 let released=false
 return Object.assign(root,{
  colliders,
  update(camera:Vector3,night:number,wet:number){
   if(released)return
   const n=Math.min(1,Math.max(0,night)),w=Math.min(1,Math.max(0,wet))
   for(const g of clusters)g.update(camera,n,w)
  },
  dispose(){
   if(released)return
   released=true
   freeGroup(root);colliders.length=0;clusters.length=0
  },
 })
}
