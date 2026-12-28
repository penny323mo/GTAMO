import {footwayRoute} from './west-walk-path.mjs'

export const artsRoute=paths=>footwayRoute(paths,[[405596034,7,11],[421505279,0,10]])

export function artsPose({points,length},metres){
 const s=Math.min(length,Math.max(0,metres))
 const i=points.findIndex((v,i)=>i&&v.s>=s),a=points[i-1],b=points[i]
 const t=(s-a.s)/(b.s-a.s)
 const x=a.xz[0]+(b.xz[0]-a.xz[0])*t,z=a.xz[1]+(b.xz[1]-a.xz[1])*t
 // Look to the park side approaching each site and carry the gaze
 // past the entrance. No repositioning, teleport or change of floor.
 const glance=[-740,-691,-637.5,-584.4].reduce((v,c)=>v+Math.exp(-((x-c+2)**2)/165),0)
 return {s,x,y:1.67,z,yaw:1.41-1.42*glance,pitch:.085+.135*glance}
}
