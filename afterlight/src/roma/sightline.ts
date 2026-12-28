import {Group,Vector3} from 'three'
import type {Building} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Library} from './sightline-kit.ts'
import {museum} from './sightline-museum.ts'
import {west} from './sightline-west.ts'
import {encore,sands} from './sightline-skyline.ts'

/** Remove exactly these IDs from the generic building pass, preserving the original district. */
export const sightlineIds:number[]=[
  192179909,328757047,328757044,192179943,328757027,192179954,334133641,
  192179976,192179982,164195448,667429625,1201888817,1418312721,192179934,
]

type Sightline=Group&{
  colliders:Obstacle[]
  update(camera:Vector3,night:number,wet:number):void
  dispose():void
}

export function createSightline(buildings:Building[],independentWest=false):Sightline{
  const root=new Group(),library=new Library(),data=new Map<number,Building>()
  root.name='roma:sightline'
  for(const item of buildings){
    if(!sightlineIds.includes(item.id)||data.has(item.id))continue
    if(item.points.length<3||!item.points.every(([x,z])=>Number.isFinite(x+z)))continue
    data.set(item.id,item)
  }
  const hall=data.get(192179909)
  if(hall&&hall.points.length>=5)museum(root,library,hall)
  west(root,library,data,true)
  west(root,library,data,false)
  const occupied=!!hall||data.has(328757027)||data.has(328757047)
  sands(root,library,data,occupied)
  if(!independentWest)encore(root,library,data,occupied)
  library.finish()
  let released=false
  return Object.assign(root,{
    colliders:library.colliders,
    update(camera:Vector3,night:number,wet:number){if(!released)library.weather(camera,night,wet)},
    dispose(){if(!released){released=true;library.release(root)}},
  })
}
