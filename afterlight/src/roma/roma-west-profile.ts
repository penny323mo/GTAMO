/** Rua de Roma west, metres along the existing one-way street. Estimated
 * kerbs, see design/roma-west-street.md. © OpenStreetMap contributors, ODbL. */
import {alamedaGround} from './alameda-profile.ts'
import type {Side} from './furnish-layout.ts'
import type {Road} from '../world/types.ts'

export const westRoad=1030068512,westMouth=1030068515
export const westEnd=-144.74,eastEnd=-13.73,westLevel=.105
export const westCrossings=[-136.2,-23.32]
export const gates:Record<Side,number[]>={north:[-84.4,-69.9],south:[-89.6,-69.6]}
export const westSides:Side[]=['north','south']
type Profile=[number,number][]
// Magnitudes on either side of the OSM axis. Parking runs terminate in
// rounded noses at the garage courts and ahead of the crossing ramps.
const edges:Record<Side,Profile>={
 north:[[-144.74,8.6],[-144.5,7.46],[-144,6.88],[-143.2,6.54],[-142.5,6.44],[-133.82,6.44],
   [-133.35,6.53],[-132.97,6.86],[-132.8,7.37],[-132.16,10.94],[-131.8,11.5],[-131.29,11.88],
   [-130.84,12],[-89.92,12],[-89.36,11.78],[-88.99,11.37],[-88.48,7.55],[-88.15,6.92],[-87.64,6.53],
   [-87.16,6.42],[-66.68,6.42],[-66.04,6.64],[-65.65,7.04],[-65.46,7.62],[-64.81,11.32],
   [-64.49,11.83],[-64.04,12.04],[-30.1,12.04],[-29.44,11.89],[-28.94,11.37],
   [-28.22,7.3],[-28.05,6.95],[-27.63,6.54],[-27.29,6.38],[-19.45,5.06],
   [-16.3,4.28],[-15.41,4.47],[-14.53,5.03],[-13.96,5.79],[-13.73,6.94]],
 south:[[-144.74,4.62],[-144.4,3.79],[-143.75,3.1],[-143.01,2.77],[-142.18,2.66],
   [-133.78,1.48],[-133.15,1.55],[-132.62,2.01],[-131.72,5.08],[-131.38,5.56],[-130.75,5.91],
   [-94.65,5.81],[-94.03,5.61],[-93.66,5.26],[-93.1,1.9],[-92.89,1.41],[-92.43,1.15],
   [-66.48,1.15],[-65.89,1.33],[-65.56,1.86],[-65.03,5],[-64.77,5.41],[-64.19,5.63],
   [-46.07,5.54],[-45.4,5.34],[-44.94,4.94],[-44.45,4.31],[-43.77,4.11],
   [-29.12,4.11],[-28.6,3.91],[-27.85,2.3],[-27.25,1.97],[-26.66,1.96],
   [-17.42,3.27],[-16.53,3.39],[-15.24,3.81],[-14.45,4.35],[-13.96,5.25],[-13.73,6.42]]
}
const walls:Record<Side,Profile>={
 north:[[-144.74,16.56],[-135.69,16.56],[-131.42,16.32],[-101.05,16.46],[-67.1,16.63],[-13.73,16.52]],
 south:[[-144.74,9.92],[-134.95,9.92],[-95.87,9.5],[-66.68,9.19],[-15.25,8.46],[-13.73,13.8]]
}
function linear(p:Profile,x:number){
 for(let i=1;i<p.length;i++)if(x<=p[i][0]){
   const [a,u]=p[i-1],[b,v]=p[i]
   return u+(v-u)*Math.max(0,(x-a)/(b-a))
 }
 return p[p.length-1][1]
}
export const westEdge=(x:number,s:Side)=>linear(edges[s],x)
export const westBack=(x:number,s:Side)=>linear(walls[s],x)
export const westSign=(s:Side)=>s==='north'?-1:1
export const court=(x:number,s:Side)=>Math.min(Math.abs(x-gates[s][0]),Math.abs(x-gates[s][1]))
const limit=(v:number)=>Math.min(1,Math.max(0,v))
export function westRise(x:number,s:Side,d:number){
 const door=limit((court(x,s)-2.86)/.52)
 const cross=limit((Math.min(Math.abs(x-westCrossings[0]),Math.abs(x-westCrossings[1]))-1.26)/.56)
 return westLevel*door*Math.max(cross,limit((d-.19)/1.21))
}
export function westGround(x:number,z:number){
 if(x<westEnd||x>eastEnd||z< -17.34||z>13.81||!Number.isFinite(x+z))return alamedaGround(x,z)
 const s=z<0?'north':'south',v=Math.abs(z)
 if(v>westBack(x,s))return alamedaGround(x,z)
 const d=v-westEdge(x,s)
 return d<0?0:westRise(x,s,d)
}
export function stationsWest(s:Side){
 const steps=new Set([...edges[s],...walls[s]].map(p=>p[0]))
 for(const mid of gates[s])for(const v of [-3.38,-2.86,-1.46,-.062,.062,1.46,2.86,3.38])steps.add(mid+v)
 for(const mid of westCrossings)for(const v of [-1.82,-1.26,0,1.26,1.82])steps.add(mid+v)
 for(let i=-144;i< -14;i++)steps.add(i)
 return [...steps].sort((a,b)=>a-b)
}
export function mappedWest(r:Road){
 return r.id===westRoad&&r.oneway&&!r.tunnel&&!r.bridge&&!r.layer&&r.nodes.length===5&&
    r.nodes[1]===4212647113&&r.nodes[2]===14055962199&&r.points[4][0]===-10.03
}
