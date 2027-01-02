import {projectToSegment,type Marker,type Point,type Road} from './types.ts'
import {arcaded} from './arcades.ts'
import {stopRoutes} from './stop-routes.ts'

/** The kerb beside a bus stop. u is the way the bus goes, n leads from the kerb
 * onto the pavement. Traffic keeps left, so the stop is on the left of it. */
export type StopKerb={id:number;marker:Marker;routes:readonly string[];x:number;z:number;ux:number;uz:number;nx:number;nz:number;
  /** The houses stand on pillars over the pavement. */
  covered:boolean}
const closed=new Set(['motorway','motorway_link','service','construction','proposed','steps','footway','pedestrian','path'])
/** Streets whose stops have a crowd at any time of the day: the four along San Ma Lo. */
const crowded=new Set([2165427716,2165427720,2165428560,3018060287])
/** The quarter between the casinos has stops modelled by hand. */
const handMade=([x,z]:Point)=>x>-570&&x<190&&z>-330&&z<330

export const routesOf=(id:number)=>stopRoutes[id]?.split(' ')??[]
/** How many people stand waiting: more where more lines call. */
export function waiting(id:number){
  const lines=routesOf(id).length
  return crowded.has(id)?Math.min(22,14+Math.round(lines*.7)):Math.min(11,2+Math.round(lines*.6))
}
type Street=Pick<Road,'points'|'width'|'kind'|'layer'|'bridge'|'tunnel'|'oneway'>&{zh?:string}
export function stopKerb(marker:Marker,roads:Iterable<Street>):StopKerb|undefined{
  const [x,z]=marker.p
  if(handMade(marker.p))return
  let best=14,out:StopKerb|undefined
  for(const r of roads){
    if(closed.has(r.kind)||r.layer||r.bridge||r.tunnel)continue
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,l=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(l<4)continue
      const p=projectToSegment(x,z,a,b),d=Math.abs(p.distance-r.width/2)
      if(d>=best)continue
      let ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l
      // On which side of the middle it lies; a one-way street may have it on either.
      const left=(x-p.x)*uz-(z-p.z)*ux,hand=left<-.05?-1:1
      const nx=uz*hand,nz=-ux*hand
      if(!r.oneway&&hand<0){ux=-ux;uz=-uz}
      best=d;out={id:marker.id,marker,routes:routesOf(marker.id),x:p.x+nx*r.width/2,z:p.z+nz*r.width/2,ux,uz,nx,nz,covered:arcaded.has(r.zh??'')}
    }
  }
  return out
}
