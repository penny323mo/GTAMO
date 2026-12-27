/** Trim the two Arts Garden paving courses against newly surveyed roads.
 * The released map takes the original pre-cut route without rebuilding it.
 * Only changed road strips reach this code, once at scene creation. */
import {ShapeUtils,Vector2} from 'three'
import {ribbonData,type RoadKernel,type Elevations} from '../world/street.ts'
import type {Point,Road} from '../world/types.ts'
import type {Form} from './furnish-form.ts'
import {artsCrossing,gardenArm} from './arts-crossings.ts'
import {area} from './plaza-walk.ts'

type Cell=Point[]
// Split a convex piece at each side of a swept road triangle. Keep the
// OUTSIDE pieces and carry only the inside remainder to the next plane.
function outside(piece:Point[],cell:Cell){
 const fragments:Point[][]=[]
 let rest=piece
 for(let j=0;j<3&&rest.length>=3;j++){
  const [x,z]=cell[j],[u,v]=cell[(j+1)%3],[ax,az]=cell[(j+2)%3]
  const sign=Math.sign((u-x)*(az-z)-(v-z)*(ax-x))
  const side=([a,b]:Point)=>sign*((u-x)*(b-z)-(v-z)*(a-x))
  const inner:Point[]=[],outer:Point[]=[]
  let a=rest[rest.length-1],da=side(a)
  for(const b of rest){
   const db=side(b)
   if(da*db<0){
    const t=da/(da-db),p:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    inner.push(p);outer.push(p)
   }
   if(db>=0)inner.push(b)
   if(db<=0)outer.push(b)
   a=b;da=db
  }
  if(outer.length>=3)fragments.push(outer)
  rest=inner
 }
 return fragments
}

export function gardenFit(roads:Road[],alt:Elevations,kernel?:RoadKernel){
 const cells:Cell[]=[]
 let northInset=0
 function arm(id:number){
  const copies=roads.filter(w=>w.id===id)
  if(copies.length!==1)return false
  const r=copies[0]
  if(artsCrossing(r,alt))return true
  if(!kernel||!gardenArm(r,alt)||!(r.width>0&&r.width<22))return false
  // Move the vertical edging together with the widened north kerb.
  // All original stations must match before adapting the width.
  if(id===819061603)northInset=Math.max(0,(r.width-13.25)/2)
  // Keep 2 mm outside the visible edge to survive Float32 projection.
  const offset=r.width/2+.002
  const strip=ribbonData(kernel,r,alt,-offset,offset)
  const at=(j:number):Point=>[strip[j],strip[j+2]]
  for(let i=7;i<strip.length;i+=7){
    cells.push([at(i-7),at(i-4),at(i)],[at(i-4),at(i+3),at(i)])
  }
  return strip.length>=14
 }
 const north=arm(819061603),south=arm(206824223)
 function pave(f:Form,points:Point[],height:number,colour:number){
  if(!cells.length)return area(f,points,height,colour)
  let parts=ShapeUtils.triangulateShape(points.map(p=>new Vector2(...p)),[])
    .map(face=>face.map(i=>points[i]))
  for(const cell of cells){
   const xs=cell.map(p=>p[0]),zs=cell.map(p=>p[1])
   const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...zs),t=Math.max(...zs)
   parts=parts.flatMap(p=>p.every(([x])=>x<l)||p.every(([x])=>x>r)||
     p.every(([,z])=>z<b)||p.every(([,z])=>z>t)?[p]:outside(p,cell))
  }
  for(const p of parts)area(f,p,height,colour)
 }
 return {north,south,pave,northInset}
}
