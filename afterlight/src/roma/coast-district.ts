import type {Group,Vector3} from 'three'
import type {Building,Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {CoastKit} from './coast-kit.ts'
import {envelopes} from './coast-survey.ts'
import {sanctuary} from './coast-sanctuary.ts'
import {parkland} from './coast-park.ts'
import {playground} from './coast-play.ts'
import {horizon} from './coast-horizon.ts'
import {star} from './coast-star.ts'

/** Keep the OSM data intact. Filter these nine IDs only in the generic facade pass. */
export const coastIds:number[]=Object.keys(envelopes).map(Number)

type CoastDistrict=Group&{
  colliders:Obstacle[]
  update(camera:Vector3,night:number,wet:number):void
  dispose():void
}
export function createCoastDistrict(buildings:Building[]):CoastDistrict{
  const k=new CoastKit(),lots=new Map<number,Point[]>()
  k.root.name='coast:觀音蓮花苑 · 海濱休憩區 · 海角星岸'
  // An empty view still has the complete skyline. Quarantine mismatched snapshots:
  // a relocated footprint needs a corresponding survey update for its entrances.
  for(const id of coastIds){
    const anchor=envelopes[id],b=buildings.find(q=>q.id===id)?.points
    const usable=b&&b.length===anchor.length&&b.every(([x,z],i)=>Math.hypot(x-anchor[i][0],z-anchor[i][1])<.3)
    lots.set(id,usable?b:anchor)
  }
  sanctuary(k,lots.get(231068755)!)
  parkland(k,lots)
  playground(k)
  star(k)
  horizon(k,lots)
  return Object.assign(k.root,{
    colliders:k.solids,
    update:(camera:Vector3,night:number,wet:number)=>k.update(camera,night,wet),
    dispose:()=>k.dispose()
  })
}
