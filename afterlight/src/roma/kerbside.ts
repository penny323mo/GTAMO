import {kerbRows} from './kerbside-data.ts'
import type {ParkedPlacement} from './parked.ts'

const kinds={c:'car',v:'van',s:'scooter'} as const
/** Vehicles at the right kerb of the one-way side streets. */
export const kerbParking=():ParkedPlacement[]=>kerbRows.filter(r=>!r[7]).map(([,seed,k,x,z,yaw])=>
  // Drivers never stop quite square in the bay.
  ({kind:kinds[k],seed,x,z,yaw:yaw+((seed*37%11)-5)*(k==='s'?.014:.004),reversed:k==='s'&&seed%5===0}))
/** Streets whose right-hand edge is marked for parking, not kept clear. */
export const kerbWays:ReadonlySet<number>=new Set(kerbRows.map(r=>r[0]))
/** White lines: one across each end of a bay and one along its open side. */
export function paintKerbBays(stripe:(x:number,z:number,w:number,d:number,yaw:number)=>void){
  for(const [,,k,x,z,yaw,bay] of kerbRows){
    const small=k==='s',along=small?yaw-Math.PI/2:yaw,u=Math.sin(along),v=Math.cos(along),half=small?1.03:1.02
    const angle=Math.atan2(-v,u)
    for(const e of [-1,1])stripe(x+u*e*bay/2,z+v*e*bay/2,small?.05:.09,2*half,angle)
    // Left of the way traffic runs is the open side.
    stripe(x+v*half,z-u*half,bay,small?.06:.09,angle)
  }
}
