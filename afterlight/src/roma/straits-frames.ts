/** Local orthogonal sections along the real road strings. Coordinates are
 * metres in the same projection as the ribbons. Z increases towards Taipa. */
import {clamp,mix,type Road} from '../world/types.ts'
import type {Elevations} from '../world/street.ts'
import {carvalhoAxis,marinePart,type Crossing} from '../world/marine-roads.ts'
import {Form,type V} from './furnish-form.ts'

export const sides=[-1,1] as const
export const extent:Record<Crossing,[number,number]>={
  carvalho:[carvalhoAxis.north,carvalhoAxis.south],amizade:[-110,2629.28],saiVan:[-32.63,1941.19],macau:[-80.83,2695.16],
}
function radius(id:Crossing,z:number){
  if(id==='carvalho')return 4.6
  if(id==='amizade')return 9
  if(id==='saiVan')return 14
  const broad=clamp(Math.min((z-700)/385,(2695-z)/235),0,1)
  return 17.1+5.475*broad
}
// Junction loops are excluded. Each side of the main corridor is monotone
// and continuous in Z, even where OSM starts a new way after a merge.
function lane(r:Road,alt:Elevations){
  const samples=r.points.map(([x,z],i)=>{
    const y=alt.get(r.nodes[i])
    if(y===undefined||!Number.isFinite(y))throw new Error('Missing marine level '+r.id+'/'+r.nodes[i])
    return {x,y,z}
  })
  if(samples[0].z>samples.at(-1)!.z)samples.reverse()
  return (z:number)=>{
    let lo=0,hi=samples.length-1
    if(z<samples[lo].z||z>samples[hi].z)return
    while(hi-lo>1){const m=(hi+lo)>>1;if(samples[m].z>z)hi=m;else lo=m}
    const a=samples[lo],b=samples[hi],u=(z-a.z)/(b.z-a.z)
    return {x:mix(a.x,b.x,u),y:mix(a.y,b.y,u)}
  }
}
export function frames(id:Crossing,roads:Road[],alt:Elevations){
  const lanes=roads.filter(r=>marinePart(r)?.role==='main').map(r=>lane(r,alt))
  const [start,end]=extent[id]
  function center(z:number){
    let x0=Infinity,x1=-Infinity,y0=0,y1=0
    for(const get of lanes){
      const q=get(z)
      if(!q)continue
      if(q.x<x0){x0=q.x;y0=q.y}
      if(q.x>x1){x1=q.x;y1=q.y}
    }
    if(x0===Infinity)throw new Error('Marine centreline gap '+id+' '+z)
    return {x:(x0+x1)/2,y:(y0+y1)/2}
  }
  function at(z:number){
    const [l,r]=[Math.max(start,z-1),Math.min(end,z+1)]
    const a=center(l),b=center(r),{x,y}=center(z)
    const length=Math.hypot(b.x-a.x,r-l),dx=(b.x-a.x)/length,dz=(r-l)/length
    const grade=(b.y-a.y)/(r-l)
    // Carvalho has a single road ribbon. A sideways offset stays on its
    // own cross section even when it changes the projected Z coordinate.
    const crossfall=id==='carvalho'?0:id==='saiVan'?1-clamp(Math.min((z+32)/29,(224-z)/72),0,1):1
    // q is a horizontal frame for piers and portals. p accounts for the
    // difference in station where a skew cross section meets a sloping lane.
    const q=(offset:number,h:number,t=0):V=>[x+offset*dz+t*dx,h,z-offset*dx+t*dz]
    const p=(offset:number,h:number,t=0)=>q(offset,y+h+grade*(t*dz-offset*dx*crossfall),t)
    return {x,y,z,dx,dz,w:radius(id,z),p,q}
  }
  function along(z:number,metres:number){return at(clamp(z+metres*at(z).dz,start,end))}
  return {at,along,start,end,id}
}
export type Run=ReturnType<typeof frames>
export type Station=ReturnType<Run['at']>

// Extrusion of a cross section expressed in station coordinates, for concrete,
// steel and fairings. The four long faces have deliberately separate normals.
export function cast(b:Form,s:Station,u:number,h0:number,h1:number,w:number,d:number,c:number,top=w,depth=d,t=0){
  const ring=(y:number,a:number,l:number)=>[
    s.q(u-a/2,y,t-l/2),s.q(u-a/2,y,t+l/2),s.q(u+a/2,y,t+l/2),s.q(u+a/2,y,t-l/2)]
  const lower=ring(h0,w,d),upper=ring(h1,top,depth)
  for(let i=0;i<4;i++){const j=(i+1)%4;b.quad(lower[i],lower[j],upper[j],upper[i],c,i%2?.91:1)}
  b.quad(lower[3],lower[2],lower[1],lower[0],c,.58)
  b.quad(upper[0],upper[1],upper[2],upper[3],c,1.04)
}
export function member(b:Form,a:V,c:V,r:number,hex:number,top=r){
  b.pipe(a,c,r,top,hex,4,false)
}
export function band(b:Form,a:Station,c:Station,u:number,v:number,h:number,j:number,hex:number,gain=1){
  b.quad(a.p(u,h),c.p(u,h),c.p(v,j),a.p(v,j),hex,gain)
}
