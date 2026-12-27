/** Roma local ground, in metres. © OpenStreetMap contributors, ODbL 1.0.
 * The kerb, doorway setbacks and gradients are model estimates. See design/roma-road.md.
 */
import {westGround} from './roma-west-profile.ts'
import {romaCurb,type Side} from './furnish-layout.ts'
import {footLevel,podiumFront,thresholdHeight} from './hang-kei-thresholds.ts'
export {footLevel}

export const roadLength=137.68,westReturn=3.94,eastReturn=133.79
export const footEnd={north:-17.2,south:16.72} as const
export const frontage={north:[podiumFront[0][0],podiumFront[3][0]],south:[11.4,127.32]} as const
export const sideSign=(side:Side)=>side==='north'?-1:1

type Cut={
  start:number;low:number;high:number;end:number;depth:number;garage:boolean
}
const west:Cut={start:7.72,low:8.10,high:10.21,end:10.56,depth:1.28,garage:false}
const east:Cut={start:121.98,low:122.34,high:124.47,end:124.87,depth:1.28,garage:false}
export const cuts:Record<Side,readonly Cut[]>={
  north:[west,east,
    {start:57.86,low:58.36,high:64.56,end:65.04,depth:1.52,garage:true},
    {start:75.38,low:75.89,high:81.91,end:82.37,depth:1.52,garage:true},
  ],
  south:[west,east],
}

/** Cross-street corners. The measured-in-game street furnishing offsets continue to use romaCurb. */
export function roadEdge(x:number,side:Side){
  const n=side==='north',a=n?5:6,b=n?133:132
  const edge=romaCurb(x,side)
  if(x>=a&&x<=b)return edge
  const t=Math.min(1,x<a?(a-x)/(a-westReturn):(x-b)/(eastReturn-b))
  const radius=x<a?(n?1.46:1.91):(n?1.19:1.84)
  return edge+sideSign(side)*radius*(1-Math.sqrt(Math.max(0,1-t*t)))
}

/** Continue the bricks a few centimetres underneath the existing plinths. */
export function facadeZ(x:number,side:Side){
  return side==='north'?-13.015+(x-7.69)*1.67/124.22:6.535+(x-11.4)*.29/115.92
}

/** Surface height at a non-negative distance into the footway. The kerb has a small bevel. */
export function footHeight(x:number,distance:number,side:Side){
  let h=footLevel
  for(const c of cuts[side]){
    if(x<c.start||x>c.end||distance>=c.depth)continue
    const lowered=Math.min(1,(x-c.start)/(c.low-c.start),(c.end-x)/(c.end-c.high))
    h*=1-lowered*(1-distance/c.depth)
    break
  }
  return distance<.018?h*(.86+.14*distance/.018):h
}

/** Absolute world Y, or undefined beyond this reconstruction. Does not replace building collisions. */
export function groundHeight(x:number,z:number):number|undefined{
  if(x<0)return westGround(x,z)
  if(!Number.isFinite(x)||!Number.isFinite(z)||x>roadLength)return undefined
  const side=z<0?'north':'south',s=sideSign(side),d=(z-roadEdge(x,side))*s
  if(d<0)return 0
  if(x<westReturn||x>eastReturn)return undefined
  if(side==='north'){
    const landing=thresholdHeight(x,z)
    if(landing!==undefined)return landing
  }
  const [a,b]=frontage[side]
  const back=x<a||x>b?footEnd[side]:facadeZ(x,side)
  if((z-back)*s>0)return undefined
  return footHeight(x,d,side)
}
