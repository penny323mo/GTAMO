import {Group,type Vector3} from 'three'
import type {Building} from '../world/types.ts'
import type {Surfaces} from '../render/materials.ts'
import {createRomaRoad} from './road.ts'
import {createHangKei,hangKeiIds} from './hang-kei.ts'
import {createSchool,schoolIds} from './school.ts'
import {createSightline,sightlineIds} from './sightline.ts'
import {createFurnishings,romaCurb} from './furnish.ts'
import {createMarkings} from './markings.ts'
import {createParked} from './parked.ts'
import {romaParking} from './parked-layout.ts'

export const romaWay=170528195
// One owner per footprint. The worker's district is also used by route finding,
// surface queries and the HUD and must not be changed by scene construction.
const claimed:ReadonlySet<number>=new Set([...hangKeiIds,...schoolIds,...sightlineIds])
export function createRomaSection(buildings:Building[],surfaces:Surfaces,independentWest=false){
  const root=new Group()
  root.name='Rua de Roma · 羅馬街'
  const ordinary=buildings.filter(b=>!claimed.has(b.id))
  const hangKei=createHangKei(buildings),school=createSchool(buildings),sightline=createSightline(buildings,independentWest)
  const furnish=createFurnishings(buildings),parked=createParked(romaParking(romaCurb)),paint=createMarkings()
  const ground=createRomaRoad(surfaces)
  const parts=[hangKei,school,sightline,furnish,parked]
  const colliders=parts.flatMap(p=>p.colliders)
  root.add(ground,...parts,paint)
  let released=false
  return Object.assign(root,{
    ordinary,claimed,ground,paint,hangKei,school,sightline,furnish,parked,colliders,
    update(camera:Vector3,night:number,wet:number){
      ground.update(camera,night,wet)
      for(const part of parts)part.update(camera,night,wet)
    },
    dispose(){
      if(released)return
      released=true
      for(const part of parts)part.dispose()
      paint.dispose();ground.dispose()
      root.removeFromParent();root.clear()
    }
  })
}
