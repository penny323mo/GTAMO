import type {Position} from './types.ts'

/** The petrol stations of the city. Places from OpenStreetMap; the first number is
 * the roof over the pumps, 0 for the one on Avenida da Amizade that is built by hand. */
const list:readonly (readonly [number,number,number,number])[]=[
  [0,-406.6,-309.6,11],[183806863,396.4,-759.4,14],[349562787,-766.8,-2096.2,15],[350566597,1238.3,-1735.2,18],[241602398,847.8,3671.6,13],
  [524816935,1466.8,-1444.4,13],[456806925,1394.2,-1867.7,14],[305387856,-2231,2916.7,14],[763418501,-1115.9,2750,18],[240896374,-1538.7,3214.3,13],
  [322228675,-2515.1,6720.2,12],[201228326,-623.5,3536.1,15],[1001613411,-1880.8,4552.4,14],[330769782,811.6,-2022.6,20],[366840971,212.3,-2669.6,13],
  [315139992,-212.7,-2570,12],[240933836,-457.8,4301.2,13]]
export type Station=Position&{id:number;r:number}
export const stations:readonly Station[]=list.map(([id,x,z,r])=>({id,x,z,r}))
export const isStation=(id:number)=>id>0&&list.some(s=>s[0]===id)
export const stationAt=(p:Position)=>stations.find(s=>Math.hypot(s.x-p.x,s.z-p.z)<s.r)
export const nearestStation=(p:Position)=>stations.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b)
