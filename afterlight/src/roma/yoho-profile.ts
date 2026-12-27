import {ShapeUtils,Vector2} from 'three'
import type {Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {YohoGlass} from './yoho-glass.ts'

/** Metric axes: +u follows the bridge side towards the southern tip.
 * +v crosses the court towards the pool and Nam Van Lake. */
export const ox=-982.65,oz=-162,c=.27,s=Math.sqrt(1-c*c),yaw=-Math.atan2(s,c)
export const ground=(u:number,v:number):Point=>[ox+c*u-s*v,oz+s*u+c*v]
export const local=([x,z]:Point):Point=>[c*(x-ox)+s*(z-oz),c*(z-oz)-s*(x-ox)]
export const rise=([u,v]:Point,h:number):V=>[u,h,v]
export const lerp=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
export const len=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const offset=(a:Point,b:Point,t:number,d:number,h:number):V=>{
  const [u,v]=lerp(a,b,t),k=d/len(a,b)
  return [u+(b[1]-a[1])*k,h,v-(b[0]-a[0])*k]
}
export class Panels{
  glass=new YohoGlass()
  shell=new Form()
  lamps=new Form()
  frames=new Form()
  hardware=new Form()
  terrace=new Form()
}
export const silver=0xe4ded4,bronze=0x835940,iron=0x443a3b,gold=0xe6ba78,warm=0xffe5b6,pearl=0xeef7ff
export function cap(f:Form,ring:Point[],height:number|((p:Point)=>number),color:number){
  // Long glass fronts are subdivided into panes. Keep only the corners for
  // the slab: triangulating hundreds of collinear panes creates slivers.
  ring=ring.filter(([u,v],j)=>{
    const [ax,az]=ring[(j+ring.length-1)%ring.length],[bx,bz]=ring[(j+1)%ring.length]
    return Math.abs((ax-u)*(bz-v)-(az-v)*(bx-u))>1e-6
  })
  const triangles=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[])
  const indices=ring.map(p=>f.vertex(rise(p,typeof height==='number'?height:height(p)),color))
  for(const [a,b,c] of triangles)f.tri(indices[c],indices[b],indices[a])
}
/** Profile vertices lie along each side, with true returns at every corner. */
export function roundPlan(plan:[number,number,number][],step:number){
  const ring:Point[]=[],n=plan.length
  const start=(j:number):Point=>[plan[j][0],plan[j][1]]
  const edge=(j:number,d:number)=>{
    const a=start(j),b=start((j+n+d)%n)
    return lerp(a,b,Math.min(.46,plan[j][2]/len(a,b)))
  }
  for(let j=0;j<n;j++){
    const p=edge(j,-1),q=edge(j,1),a=start(j)
    // Math.hypot rounds exact multiples of a bay differently on WebKit and V8.
    const bends=Math.max(2,Math.ceil((len(p,a)+len(q,a))/step-1e-8))
    for(let k=0;k<bends;k++){
      const t=k/bends
      ring.push(lerp(lerp(p,a,t),lerp(a,q,t),t))
    }
    const b=edge((j+1)%n,-1),m=Math.ceil(len(q,b)/step-1e-8)
    for(let k=0;k<m;k++)ring.push(lerp(q,b,k/m))
  }
  return ring
}
/** Closed wall or beam built along a local edge. */
export function beam(f:Form,a:Point,b:Point,lo:number,hi:number,back:number,front:number,hex:number){
  const pt=(t:number,h:number,d:number)=>offset(a,b,t,d,h)
  const p=pt(0,lo,back),q=pt(1,lo,back),r=pt(1,hi,back),s=pt(0,hi,back)
  const i=pt(0,lo,front),j=pt(1,lo,front),k=pt(1,hi,front),l=pt(0,hi,front)
  f.quad(p,q,r,s,hex,.76);f.quad(i,l,k,j,hex)
  f.quad(p,s,l,i,hex,.8);f.quad(j,k,r,q,hex,.88)
  f.quad(p,i,j,q,hex,.51);f.quad(s,r,k,l,hex,1.16)
}
