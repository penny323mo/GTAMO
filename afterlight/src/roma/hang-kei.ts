/** Rua de Roma, north-side ensemble. OSM geometry © OpenStreetMap contributors, ODbL 1.0.
 * The visual construction is an original study. It is not a surveyed street release.
 */
import type {Building,Point} from '../world/types.ts'
import {Assembly,Face} from './hang-kei-kit.ts'
import {tower,edgeSet,plinth,garageHead} from './hang-kei-upper.ts'
import type {Rooms} from '../city/rooms.ts'
import {retail,carpark,returnShops} from './hang-kei-retail.ts'

export const hangKeiIds:number[]=[328757029,328757034,328757031,192179960,328757037]

function near(b:Building,x:number,z:number):Point{
  return b.points.reduce((a,p)=>Math.hypot(x-p[0],z-p[1])<Math.hypot(x-a[0],z-a[1])?p:a)
}
export function createHangKei(buildings:Building[],rooms?:Rooms){
  const items=new Map(buildings.filter(b=>hangKeiIds.includes(b.id)&&b.points.length>=3).map(b=>[b.id,b]))
  const assembly=new Assembly()
  if(rooms)assembly.shopText.rows=14
  const podium=items.get(328757037)
  const deck=podium?.height??13.5
  if(podium){
    const corners=[[7.69,-12.94],[58.11,-12.26],[82.38,-11.94],[131.91,-11.27]]
      .map(([x,z])=>near(podium,x,z))
    const [w,m,e]=[0,1,2].map(i=>new Face(assembly,corners[i],corners[i+1]))
    assembly.sheet('tile').top(podium.points,deck,0xaaa998)
    plinth(w,deck,1,true);plinth(e,deck,2,true);garageHead(m,deck)
    retail(w,true);retail(e,false);carpark(m)
    const spine=new Face(assembly,corners[0],corners[3])
    spine.obstacle(spine.length*.5,-28.27,spine.length-.124,46.84,deck)
    let trade=0
    for(const face of edgeSet(assembly,podium)){
      if(face.c>.9)continue
      const corner=face.point(face.length/2,0,0)[2]>-31
      plinth(face,deck,3,false)
      trade=returnShops(face,corner&&face.s>.8,corner&&face.s<-.8,rooms,trade)
    }
  }
  for(let i=0;i<4;i++){
    const b=items.get(hangKeiIds[i])
    if(b)tower(assembly,b,podium?deck:0,i)
  }
  return assembly.finish()
}
