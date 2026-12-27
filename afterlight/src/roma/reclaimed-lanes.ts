import {Group,Mesh} from 'three'
import {pavementMaterial,type Surfaces} from '../render/materials.ts'
import {contains} from '../world/index.ts'
import type {View} from '../world/stream.ts'
import {distance,projectToSegment,type Point,type Position,type Road} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {groundUV} from './plaza-stone.ts'
import {zoneB} from './zone-b-data.ts'

type Section=(t:number,offset:number,height:number)=>V
type Divider={a:Point;b:Point;radius:number;road:number}
// Fast rejection of distant parking rows, walls and the watercourse.
function outline({points}:typeof zoneB.grass){
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
  return ([x,,z]:V)=>x>=x0&&x<=x1&&z>=z0&&z<=z1&&contains(x,z,points)
}

// Keep the shoulders on the same mitres as native/ribbon.cpp, including at a bend.
function joint(r:Road,i:number):Point{
  const direction=(a:Point,b:Point):Point=>{
    const length=distance(a,b)||1
    return [(a[1]-b[1])/length,(b[0]-a[0])/length]
  }
  const p=r.points,j=Math.max(1,i),k=Math.min(i+1,p.length-1)
  const a=direction(p[j-1],p[j]),b=direction(p[k-1],p[k])
  const dot=a[0]*b[0]+a[1]*b[1]
  if(dot<=-.8)return b
  const scale=1/Math.max(1+dot,.4)
  return [(a[0]+b[0])*scale,(a[1]+b[1])*scale]
}

function face(f:Form,at:Section,s:number,t:number,side:number,a:number,ya:number,b:number,yb:number,color:number){
  if(side<0)[s,t]=[t,s]
  f.quad(at(s,a,ya),at(s,b,yb),at(t,b,yb),at(t,a,ya),color)
}

// Flexible, unlit, cosmetic verge markers. No new road closures or static barriers.
function delineator(f:Form,[x,,z]:V){
  const band=(lo:number,hi:number,a:number,b:number,c:number)=>f.pipe([x,lo,z],[x,hi,z],a,b,c,6,false)
  band(-.016,.061,.112,.094,0x343737)
  band(.061,.096,.094,.057,0x4c4e4a)
  band(.096,.412,.055,.044,0xff793e)
  band(.412,.498,.044,.041,0xfffbd9)
  band(.498,.557,.041,.04,0xf7723d)
  band(.557,.61,.04,.038,0xfffbd9)
  band(.61,.65,.038,.004,0xe66531)
}

function shoulder(f:Form,at:Section,side:number,length:number,apron:boolean,seed:number){
  const band=(lo:number,y:number,hi:number,h:number,c:number)=>face(f,at,0,1,side,lo,y,hi,h,c)
  if(apron){
    band(-.12,-.006,.017,-.004,0x888784)
    band(.017,-.004,.19,-.011,seed%3?0xbdbbb0:0xadaeaa)
    return
  }
  // 24 cm drainage channel, bevelled upstand and a compacted, sloping verge.
  band(-.28,-.004,-.046,-.002,0xaaa69f)
  band(-.046,-.002,.002,.051,0x8e8c87)
  band(.002,.051,.026,.072,0xd8d4cc)
  band(.026,.072,.153,.072,seed%4?0xe5e1d7:0xd7d9d2)
  band(.153,.072,.186,.048,0xbab7ad)
  band(.186,.048,.66,-.014,seed%3?0x95876f:0x998c74)
  if(length>3.8&&seed%4===0){
    const tray=(lo:number,hi:number,a:number,b:number,y:number,c:number)=>
      face(f,at,.5+lo/length,.5+hi/length,side,a,y,b,y,c)
    tray(-.34,.34,-.271,-.055,.003,0x363c3e)
    for(let i=0;i<8;i++)tray(-.298+i*.079,-.264+i*.079,-.25,-.071,.009,0x8f9189)
  }
  if(length>4.3&&seed%7===3)delineator(f,at(.29,.434,0))
}

/** Only mapped, at-grade Zone B service ways. The edges, drain spacing and soft
 * markers are a procedural surface treatment, not surveyed municipal fixtures. */
export function createReclaimedLanes(view:View,materials:Surfaces,area=zoneB){
  const {district:d}=view
  if(!d.parks.some(p=>p.id===area.grass.id))return
  const ids=new Set(area.roads)
  const active=d.roads.filter(r=>r.kind==='service'&&ids.has(r.id)&&!r.tunnel&&!r.bridge&&r.layer===0)
  if(!active.length)return
  const occupied=[...area.water,...area.buildings].map(outline),lots=area.parking.map(outline)
  const openings=[...area.gates,...area.entrances]
  const counts=new Map<number,number>()
  const dividers:Divider[]=[]
  for(const r of d.roads){
    if(r.tunnel)continue
    for(const n of r.nodes)counts.set(n,(counts.get(n)??0)+1)
    if(r.bridge||r.layer)continue
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i]
      dividers.push({road:r.id,a,b,radius:r.width/2+.19})
    }
  }
  const tiles=new Map<number,Form>()
  const bounds=view.coverage??{west:view.x,east:view.x,north:view.z,south:view.z}
  for(const r of active){
    const half=r.width/2
    const normals=r.points.map((_,i)=>joint(r,i))
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],length=distance(a,b)
      const start=counts.get(r.nodes[i-1])!>1?4.3:0,end=length-(counts.get(r.nodes[i])!>1?4.3:0)
      if(end-start<.45)continue
      const n=Math.ceil((end-start)/6.4),step=(end-start)/n
      const [u,v]=normals[i-1],[du,dv]=normals[i]
      const x0=Math.min(a[0],b[0])-4,x1=Math.max(a[0],b[0])+4
      const z0=Math.min(a[1],b[1])-4,z1=Math.max(a[1],b[1])+4
      if(x1<bounds.west-220||x0>bounds.east+220||z1<bounds.north-220||z0>bounds.south+220)continue
      const nearby=dividers.filter(e=>e.road!==r.id&&Math.max(e.a[0],e.b[0])+e.radius>x0&&
        Math.min(e.a[0],e.b[0])-e.radius<x1&&Math.max(e.a[1],e.b[1])+e.radius>z0&&Math.min(e.a[1],e.b[1])-e.radius<z1)
      for(let j=0;j<n;j++)for(const side of [-1,1]){
        const at:Section=(t,offset,y)=>{
          const h=(start+(j+t)*step)/length,s=(half+offset)*side
          return [a[0]+h*(b[0]-a[0])+s*(u+h*(du-u)),y,a[1]+h*(b[1]-a[1])+s*(v+h*(dv-v))]
        }
        const [x,,z]=at(.5,0,0)
        if(x<bounds.west-220||x>bounds.east+220||z<bounds.north-220||z>bounds.south+220)continue
        if(openings.some(p=>Math.hypot(x-p.x,z-p.z)<4+step/2))continue
        const check=[at(0,-.28,0),at(0,.66,0),at(.5,0,0),at(1,-.28,0),at(1,.66,0)]
        if(check.some(p=>!contains(p[0],p[2],area.grass.points)||occupied.some(inside=>inside(p))||
          nearby.some(e=>projectToSegment(p[0],p[2],e.a,e.b).distance<e.radius)))continue
        const apron=r.access==='private'||check.some(p=>lots.some(inside=>inside(p)))
        const key=Math.floor(x/168)*16+Math.floor(z/168)
        let f=tiles.get(key)
        if(!f){f=new Form();tiles.set(key,f)}
        shoulder(f,at,side,step,apron,r.id+31*i+j+side)
      }
    }
  }
  if(!tiles.size)return
  const group=new Group()
  group.name='Zone B · service verges'
  const surface=pavementMaterial(materials.slab)
  surface.vertexColors=true
  const parts=Array.from(tiles.values(),f=>{
    const m=new Mesh(groundUV(f.geometry()),surface)
    m.name='Zone B · drainage and soft delineators'
    m.receiveShadow=true
    group.add(m)
    return m
  })
  const update=({x,z}:Position,wet:number)=>{
    surface.roughness=.96-.54*wet
    surface.color.setRGB(1.19,1.17,1.13).multiplyScalar(1-.315*wet)
    for(const m of parts){
      const {min,max}=m.geometry.boundingBox!
      m.castShadow=max.y>.5&&x>=min.x-52&&x<=max.x+52&&z>=min.z-52&&z<=max.z+52
      m.visible=x>=min.x-147&&x<=max.x+147&&z>=min.z-147&&z<=max.z+147
    }
  }
  update(view,0)
  return Object.assign(group,{update})
}
