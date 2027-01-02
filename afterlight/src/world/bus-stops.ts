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

/** Lines run by Transmac (新福利); the rest are TCM's (澳巴). OpenStreetMap route relations, January 2027. */
const tcm=new Set('1 10 101 10B 11 12 18 18A 18B 19 2 21A 22 23 27 28A 28B 29 2A 2AS 3 30 30X 35 3A 3AX 3X 50 50B 52 55 56 59 60 6A 6B 7 701X 701XS 71 71S 73 8 8A H1 H2 MT1 MT2 MT3 MT5 N1A N1B N2 N3 N5 N6'.split(' '))
const transmac=new Set('102 103 15 16 16S 17 17S 1A 25 25AX 25B 25BS 26 26A 28C 32 32T 33 34 37 37T 39 4 5 51 51A 51B 5X 61 65 72 9 9A AP1 H3 MT4'.split(' '))
export function operatorOf(line:string):'tcm'|'transmac'{
  if(transmac.has(line))return 'transmac'
  // An express or short working belongs to whoever runs the plain number, unless the map names it.
  const plain=line.replace(/[A-Z]+$/,'');return line!==plain&&!tcm.has(line)&&transmac.has(plain)?'transmac':'tcm'
}
