/** Shared local frames and clipped solids. Positive outward is left of a
 * directed edge in plan. The same yaw places the narrow physics rectangle. */
import {ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'

export const lime=0xf5f1e6,ochre=0xe2b560,coping=0x9e593d,shadow=0x403b34,iron=0x283036
export type Works={hill:Form;wood:Form;stone:Form;middle:Form;detail:Form;leaves:Form;light:Form;colliders:Obstacle[]}
export function edge([x,z]:Point,[u,v]:Point){
  const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len
  const at=(s:number,h:number,d=0):V=>[x+s*dx-d*dz,h,z+s*dz+d*dx]
  function solid(f:Form,s:number,y:number,d:number,w:number,h:number,b:number,c:number){
    const a=s-w*.5,r=s+w*.5,l=d-b*.5,t=d+b*.5,p=y-h*.5,q=y+h*.5
    f.quad(at(a,p,t),at(r,p,t),at(r,q,t),at(a,q,t),c)
    f.quad(at(r,p,l),at(a,p,l),at(a,q,l),at(r,q,l),c,.93)
    f.quad(at(r,p,t),at(r,p,l),at(r,q,l),at(r,q,t),c)
    f.quad(at(a,p,l),at(a,p,t),at(a,q,t),at(a,q,l),c)
    f.quad(at(a,q,t),at(r,q,t),at(r,q,l),at(a,q,l),c,1.035)
    f.quad(at(a,p,l),at(r,p,l),at(r,p,t),at(a,p,t),c,.72)
  }
  function wall(list:Obstacle[],s:number,d:number,width:number,depth:number,base:number,height:number){
    const [px,,pz]=at(s,base,d)
    list.push({x:px,z:pz,width,depth,base,height,yaw:-Math.atan2(dz,dx)})
  }
  return {len,at,solid,wall}
}

export function face(f:Form,points:V[],color:number,gain=1){
  if(points.length<3)return
  const p=points.map(v=>f.vertex(v,color,gain))
  for(let j=2;j<p.length;j++)f.tri(p[0],p[j-1],p[j])
}
/** Clip convex patches in XZ, interpolating the original slope on cuts. */
export function cut(points:V[],dist:(p:V)=>number){
  const out:V[]=[]
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],s=dist(a),t=dist(b)
    if(s>=0)out.push(a)
    if(s*t<0){
      const k=s/(s-t)
      out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k])
    }
  }
  return out
}
export function triangles(plan:Point[],y:number){
  return ShapeUtils.triangulateShape(plan.map(p=>new Vector2(...p)),[]).map(row=>
    row.reverse().map(i=>[plan[i][0],y,plan[i][1]] as V))
}

export function cornice(f:Form,a:V,b:V,r:number,color:number){
  f.pipe(a,b,r,r,color,5,false)
}
