import {arcadeFloor} from '../world/arcade-floor.ts'
import {onSunJunction,sunJunction} from '../roma/sun-yat-sen.ts'
import {sunRefugePaths} from '../roma/sun-refuge.ts'
import {isGardenPath,isLawn} from '../world/ground-cover.ts'
import {contains} from '../world/index.ts'
import {sealedTunnel,type Elevations} from '../world/street.ts'
import type {District,Point,Position,Road} from '../world/types.ts'
import {walkFloor} from '../world/walks.ts'
import {hillHeight} from '../world/hills.ts'
import {pavementLift} from '../render/pavement-edge.ts'

type Patch={points:Point[];height:number}
type Walker=Position&{y:number;plan:{roma?:boolean}}
const cell=(n:number)=>Math.floor(n/12)
const key=(x:number,z:number)=>x*65536+z

// Same joins as native/ribbon.cpp. Rounded segment ends would extend a
// crossing into the pavement and miss the outside corners of a bend.
function edge(r:Road,i:number):[Point,Point]{
  const normal=(j:number):Point=>{
    const [x,z]=r.points[j-1],[a,b]=r.points[j],length=Math.hypot(a-x,b-z)||1
    return [(z-b)/length,(a-x)/length]
  }
  const [u,v]=normal(Math.max(1,i)),[a,b]=normal(Math.min(i+1,r.points.length-1))
  const dot=u*a+v*b,scale=r.width*.5/Math.max(1+dot,.4)
  const dx=dot>-.8?(u+a)*scale:a*r.width*.5,dz=dot>-.8?(v+b)*scale:b*r.width*.5
  const [x,z]=r.points[i]
  return [[x-dx,z-dz],[x+dx,z+dz]]
}

// Traffic already checks land, water and obstacles when admitting routes.
// Only the visual offsets of Avenue's flat pavement batches belong here.
// Keep the index local to the current streamed view, not the whole OSM way.
export function pedestrianFloor({district:d,altitude,x,z}:Position&{district:District;altitude:Elevations}){
  const grid=new Map<number,Patch[]>(),junction=sunJunction(d.roads,altitude)
  const add=(points:Point[],height:number)=>{
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
    for(const [u,v] of points){
      left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v)
    }
    const maxX=cell(Math.min(x+240,right)),maxZ=cell(Math.min(z+240,bottom))
    const patch={points,height}
    for(let i=cell(Math.max(x-240,left));i<=maxX;i++)for(let j=cell(Math.max(z-240,top));j<=maxZ;j++){
      const k=key(i,j),list=grid.get(k)
      if(list)list.push(patch)
      else grid.set(k,[patch])
    }
  }
  const strip=(r:Road,height:number)=>{
    if(r.points.length<2)return
    const preserve=r.kind==='steps'||r.bridge||r.tunnel||r.layer!==0
    let a=edge(r,0)
    for(let i=1;i<r.points.length;i++){
      const b=edge(r,i)
      if(!altitude.get(r.nodes[i-1])&&!altitude.get(r.nodes[i]))add([a[0],a[1],b[1],b[0]],preserve?0:height)
      a=b
    }
  }
  // A footway on another storey has no surface in Avenue's ground batch.
  // In particular a tunnel with missing node elevations is not a step up.
  for(const r of sunRefugePaths(d,altitude))if(r.layer===0)strip(r,-.014)
  for(const r of d.roads)if(!sealedTunnel(r,altitude))strip(r,isGardenPath(r.id)?-.012:-.008)
  for(const park of d.parks)if(isLawn(park.id))add(park.points,-.019)
  const sample=(x:number,z:number)=>{
    const laid=arcadeFloor(x,z)
    if(laid!==undefined)return laid
    const hill=hillHeight(x,z)
    if(hill>0)return hill
    let level=junction&&onSunJunction(x,z)?-.009:-.024
    const list=grid.get(key(cell(x),cell(z)))
    if(list)for(const patch of list)
      if(patch.height>level&&contains(x,z,patch.points))level=patch.height
    return Math.max(level,pavementLift(x,z)||level)
  }
  // The motion solver also samples heel and toe; reuse the same function
  // for all residents without allocating a closure on every pose.
  return (p:Walker)=>p.y===0&&!p.plan.roma&&d.land.length&&(walkFloor(p.x,p.z)===undefined||arcadeFloor(p.x,p.z)!==undefined)?sample:undefined
}
