/** Local frame along the west entrance eaves, way 823044818 points 11→8.
 * The inner stair lands between OSM plantings 1350302372 and 1350302373.
 * No change to the existing hotel loop or public roadway datum. */
import type {Point} from '../world/types.ts'

const length=Math.hypot(8.21,11.05),u=8.21/length,v=11.05/length
export const stairAngle=-Math.atan2(v,u)
export const stairPoint=(s:number,d:number):Point=>[-815.57+(s+3.33)*u-d*v,-322.5+(s+3.33)*v+d*u]
export const threshold={base:11.10,steps:9,run:.45,rise:.148,landing:5.12,return:.73,half:3.35}
const {base,steps,run,rise,landing,return:tie,half}=threshold
export function landingLevel(d:number){
  return Math.max(0,Math.min(1,(d-tie)/(landing-tie),(base-d)/(steps*run)))*steps*rise
}

export function lisboaApron(x:number,z:number):number|undefined{
  if(!(x>=-829&&x< -808&&z>=-325&&z< -307))return
  const s=(x+815.57)*u+(z+322.5)*v-3.33,d=-(x+815.57)*v+(z+322.5)*u
  if(Math.abs(s)<=half&&d>=tie&&d<=base)return landingLevel(d)
}
