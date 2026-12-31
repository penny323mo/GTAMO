import {Group,type Vector3} from 'three'
import type {Building} from '../world/types.ts'
import type {Surfaces} from '../render/materials.ts'
import {romaOcclusion} from './roma-occlusion.ts'
import {podiumFront} from './hang-kei-thresholds.ts'
import {createRomaRoad} from './road.ts'
import type {Rooms} from '../city/rooms.ts'
import {createHangKei,hangKeiIds} from './hang-kei.ts'
import {createSchool,schoolIds} from './school.ts'
import {createSightline,sightlineIds} from './sightline.ts'
import {createFurnishings,romaCurb} from './furnish.ts'
import {createMarkings} from './markings.ts'
import {createParked,type ParkedPlacement} from './parked.ts'
import {createAlameda} from './roma-west-alameda.ts'
import {alamedaFurniture,alamedaParking} from './alameda-profile.ts'
import {westFurniture,westParking} from './roma-west-layout.ts'
import {romaParking} from './parked-layout.ts'

export const romaWay=170528195
// One owner per footprint. The worker's district is also used by route finding,
// surface queries and the HUD and must not be changed by scene construction.
const claimed:ReadonlySet<number>=new Set([...hangKeiIds,...schoolIds,...sightlineIds])
export function createRomaSection(buildings:Building[],surfaces:Surfaces,independentWest=false,claimedProps?:ReadonlySet<string>,additional:readonly ParkedPlacement[]=[],rooms?:Rooms){
  const root=new Group()
  root.name='Rua de Roma · 羅馬街'
  const ordinary=buildings.filter(b=>!claimed.has(b.id))
  const hangKei=createHangKei(buildings,rooms),school=createSchool(buildings,!!rooms),sightline=createSightline(buildings,independentWest)
  const west=independentWest&&buildings.some(b=>b.id===328757027)&&buildings.some(b=>b.id===328757047)
  const furnish=createFurnishings(buildings,{claimed:claimedProps,extra:west?[...westFurniture(),...alamedaFurniture()]:undefined})
  const parked=createParked([...romaParking(romaCurb),...additional,...(west?[...westParking(),...alamedaParking()]:[])])
  const paint=createMarkings(west)
  const cameraBounds=furnish.canopy.slice()
  // The shopfronts sit behind the fascia. A ray to a door can remain
  // clear while a high camera is already inside the stone or awning.
  if(buildings.some(b=>b.id===328757037))for(let i=1;i<podiumFront.length;i++){
    const [x,z]=podiumFront[i-1],[u,v]=podiumFront[i]
    cameraBounds.push({x:(x+u)/2,z:(z+v)/2,width:Math.hypot(u-x,v-z),depth:2.42,
      yaw:Math.atan2(z-v,u-x),base:2.68,height:10.85})
  }
  const ground=createRomaRoad(surfaces,west)
  const alameda=west?createAlameda():undefined
  if(alameda)cameraBounds.push(...alameda.cameraBounds)
  const parts=[hangKei,school,sightline,furnish,parked,...(alameda?[alameda]:[])]
  const colliders=parts.flatMap(p=>p.colliders)
  root.add(ground,...parts,paint)
  const cover=independentWest?romaOcclusion(root,[hangKei,school,sightline,paint]):undefined
  let released=false
  return Object.assign(root,{
    ordinary,claimed,ground,paint,west,hangKei,school,sightline,furnish,parked,colliders,cameraBounds,
    update(camera:Vector3,night:number,wet:number){
      ground.update(camera,night,wet)
      for(const part of parts)part.update(camera,night,wet)
      cover?.update(camera)
    },
    dispose(){
      if(released)return
      released=true
      cover?.dispose()
      for(const part of parts)part.dispose()
      paint.dispose();ground.dispose()
      root.removeFromParent();root.clear()
    }
  })
}
