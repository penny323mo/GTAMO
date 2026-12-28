/** Independent profiles for the shared Lake View plinth and the two tower
 * wings. XZ metres, clockwise. Coordinates derived from OSM way 346900296,
 * © OpenStreetMap contributors, ODbL 1.0. See design/roma/lakeview.md. */
import {ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'

export const plan:Point[]=[
  [-949.91,-353.91],[-962.11,-376.39],[-969.6,-370.15],[-973.41,-366.98],
  [-980.49,-356.09],[-994.27,-334.31],[-998.78,-329.46],[-1005.38,-327.59],
  [-1012.7,-329.55],[-1036.94,-359],[-1055.63,-352.93],[-1058.55,-353.49],
  [-1019.79,-303.53],[-1008.85,-293.02],[-998.95,-290.06],[-990.95,-289.96],
  [-982.37,-293.16],[-977.61,-300.33],[-975.81,-304.15],[-974.28,-309.74],
  [-972.89,-314.27],[-968.49,-328.86],[-962.19,-340.64],[-953.67,-349.94],
]
// The glazed face swings away from the angular slab at both ends. The
// concave service court stays open, including at roof height.
const bow:Point[]=[[-1053.7,-351.55]]
function curve(n:number,x1:number,z1:number,x2:number,z2:number,x3:number,z3:number){
  const [x0,z0]=bow[bow.length-1]
  for(let i=1;i<=n;i++){
    const t=i/n,u=1-t
    const at=(a:number,b:number,c:number,d:number)=>u**3*a+3*t*u*u*b+3*t*t*u*c+t**3*d
    bow.push([at(x0,x1,x2,x3),at(z0,z1,z2,z3)])
  }
}
curve(4,-1041.7,-336.46,-1030.32,-320.85,-1018.79,-307.05)
curve(7,-1009.25,-295.84,-1003.56,-291.32,-995.12,-291.26)
curve(8,-983.05,-291.17,-979.51,-300.62,-975.93,-312.96)
curve(6,-968.48,-338.63,-966.69,-337.22,-951.75,-354.04)
curve(2,-955.45,-360.64,-958.05,-365.75,-962.64,-374.41)
curve(2,-966.9,-370.75,-970.5,-368.3,-972.4,-365.28)
curve(3,-979.6,-354.33,-987.45,-340.75,-993.29,-333.13)
curve(4,-996.56,-328.86,-1000.85,-326.05,-1005.36,-326.07)
curve(3,-1009.1,-326.1,-1012.4,-327.68,-1014.56,-330.4)
curve(3,-1021.27,-338.77,-1028.71,-347.39,-1037.39,-357.55)
curve(2,-1042.2,-356.1,-1046.3,-354.66,-1053.7,-351.55)
bow.pop()
// A rounded return faces the bus stands. The 2024 oblique view shows the
// glass continuing around the corner where the mapped footprint bends.
const [before,corner,after]=bow.slice(24,27)
const bend=Array.from({length:4},(_,i):Point=>{
  const t=(i+1)/5,s=1-t
  const arc=(axis:number)=>before[axis]*s*s+2*s*t*corner[axis]+t*t*after[axis]
  return [arc(0),arc(1)]
})
bow.splice(25,1,...bend)

export function outline(points:Point[]){
  let distance=0
  const edges=points.map(([x,z],i)=>{
    const [a,b]=points[(i+1)%points.length],dx=a-x,dz=b-z,n=Math.hypot(dx,dz)
    const start=distance
    distance+=n
    return {x,z,u:dx/n,v:dz/n,n,start}
  })
  const normals=edges.map(({u,v},i)=>{
    const p=edges[(i+edges.length-1)%edges.length],den=1+p.u*u+p.v*v
    return [(p.v+v)/den,-(p.u+u)/den]
  })
  // Offsets meet on the corner bisector. Adjacent ribbons share an
  // identical corner even where the depth changes between two courses.
  function at(i:number,y:number,d:number):V{
    const j=i%edges.length,{x,z}=edges[j],a=normals[j]
    return [x+a[0]*d,y,z+a[1]*d]
  }
  function cap(f:Form,y:number,depth:(i:number)=>number,color:number,up:boolean){
    const ring=edges.map((_,i)=>at(i,y,depth(i)))
    const ids=ring.map(v=>f.vertex(v,color,up?1:.75))
    for(const [a,b,c] of ShapeUtils.triangulateShape(ring.map(([x,,z])=>new Vector2(x,z)),[])){
      if(up)f.tri(ids[c],ids[b],ids[a])
      else f.tri(ids[a],ids[b],ids[c])
    }
  }
  return {at,edges,cap}
}
export const tower=outline(bow)
export const plinth=outline(plan)
