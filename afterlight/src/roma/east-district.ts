import {Group,type Vector3} from 'three'
import type {Building} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {site,stoneSample} from './east-geometry.ts'
import {planting} from './east-planting.ts'
import {artMuseum} from './east-art.ts'
import {theatre,theatreRing} from './east-theatre.ts'
import {piazza,returnPavers} from './east-plaza.ts'

/** The art museum is relation 10677169, absent from the way-only building array.
 * Neither the Handover Gifts Museum nor Hang Kei changes owners here. */
export const eastIds:number[]=[192179917]
export function createEastDistrict(buildings:Building[]){
  const root=new Group(),colliders:Obstacle[]=[],sites:ReturnType<typeof site>[]=[]
  root.name='roma:east'
  let hall=false,hang=false,ccm:Building|undefined
  for(const b of buildings){
    if(b.id!==192179917&&b.id!==192179909&&b.id!==328757037)continue
    if(b.points.length<3||!b.points.every(([x,z])=>Number.isFinite(x+z)))continue
    if(b.id===192179909)hall=true
    if(b.id===328757037)hang=true
    if(b.id===192179917&&!ccm)ccm=b
  }
  const sample=ccm||hall||hang?stoneSample():undefined
  if(sample){
    // Only the exact surveyed ring can drive index-based architectural details.
    // For out-of-cell geometry use the identical ODbL anchor, never invent a new site.
    const ring=ccm&&ccm.points.length===theatreRing.length&&ccm.points.every(
      ([x,z],i)=>Math.hypot(x-theatreRing[i][0],z-theatreRing[i][1])<.03
    )?ccm.points:theatreRing
    sites.push(site(root,'mam',[166,189,92,214],colliders,sample,artMuseum))
    sites.push(site(root,'ccm',[211,309,90,214],colliders,sample,kit=>theatre(kit,ring)))
    sites.push(planting(root,colliders))
    sites.push(site(root,'square',[164,234,91,299],colliders,sample,piazza))
    if(hang)sites.push(site(root,'return',[132.86,133.96,-38,-17.2],colliders,sample,returnPavers))
  }
  let released=false
  return Object.assign(root,{
    colliders,
    update(camera:Vector3,night:number,wet:number){
      if(released)return
      const n=Math.min(1,Math.max(0,night)),w=Math.min(1,Math.max(0,wet))
      for(const s of sites)s.update(camera,n,w)
    },
    dispose(){
      if(released)return
      released=true
      for(const s of sites)s.dispose()
      sample?.dispose();sites.length=colliders.length=0;root.removeFromParent();root.clear()
    },
  })
}
