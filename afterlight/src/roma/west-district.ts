/** Original architecture. OSM © OpenStreetMap contributors, ODbL 1.0.
 * Rendering anchors are independent from the navigation worker's 220 m query. */
import {Group,type Vector3} from 'three'
import type {Building} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {westFootprints} from './west-anchors.ts'
import type {Rooms} from '../city/rooms.ts'
import {arc,mgm,star,wynn,type Source} from './west-towers.ts'
import {westSurfaces,type WestSurfaces} from './west-surfaces.ts'
import type {StarModel} from './star-model.ts'
import type {Site} from './west-kit.ts'

export {westCanopyIds} from './west-canopy.ts'
export const westIds:number[]=Object.keys(westFootprints).map(Number)

type WestDistrict=Group&{
  colliders:Obstacle[]
  adopt(model:StarModel):void
  update(camera:Vector3,night:number,wet:number):void
  dispose():void
}

export function createWestDistrict(buildings:Building[],rooms?:Rooms):WestDistrict{
  const root=new Group(),sites:Site[]=[],data=new Map<number,Building>()
  root.name='west:district'
  let active=false
  for(const b of buildings){
    if(b.points.length<3)continue
    const [x,z]=b.points[0]
    if(!Number.isFinite(x+z)||Math.abs(x+550)>2240||Math.abs(z)>2240)continue
    if(!b.points.every(([x,z])=>Number.isFinite(x+z)))continue
    active=true
    // Gate on the ordered survey ring. A clipped or re-indexed polygon cannot
    // supply the stable bay numbers used for entrances, setbacks and courtyard cuts.
    const plan=westFootprints[b.id]
    if(!plan||data.has(b.id)||b.points.length!==plan.points.length)continue
    if(b.points.every(([x,z],i)=>Math.hypot(x-plan.points[i][0],z-plan.points[i][1])<.01))data.set(b.id,b)
  }
  const get:Source=id=>{
    const b=data.get(id),anchor=westFootprints[id]
    if(!b)return anchor
    return {points:b.points,top:b.height===anchor.top?b.height:anchor.top}
  }
  const colliders:Obstacle[]=[]
  let maps:WestSurfaces|undefined
  function mount(){
    maps=westSurfaces()
    sites.push(arc(get),star(get),wynn(get),mgm(get,rooms))
    root.add(...sites)
    for(const s of sites){s.compile(maps);colliders.push(...s.walls)}
  }
  if(active)mount()
  let disposed=false,model:StarModel|undefined
  return Object.assign(root,{
    colliders,
    adopt(next:StarModel){
      const site=sites.find(s=>s.name==='west:star')
      if(disposed||!site||model===next&&next.parent===root)return
      model=next;site.replaced=true;site.userData.covers=next.covers
      root.add(next)
    },
    update(camera:Vector3,night:number,wet:number){
      if(disposed)return
      // A maritime view can have a completely empty 220 m tile. Use the calibrated
      // western skyline once the camera is in range, including views from the water.
      if(!sites.length&&Math.hypot(camera.x+550,camera.z)<2090)mount()
      for(const s of sites)s.weather(camera,night,wet)
      if(model?.parent===root){
        model.visible=sites.find(s=>s.name==='west:star')!.visible
        if(model.visible)model.weather(night,wet)
      }
    },
    dispose(){
      if(disposed)return
      disposed=true
      if(model?.parent===root)root.remove(model)
      for(const s of sites)s.release()
      maps?.dispose();maps=undefined
      sites.length=0;root.removeFromParent();root.clear()
    },
  })
}
