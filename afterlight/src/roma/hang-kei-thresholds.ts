/** Modelled entrance dimensions, in metres. The four projected podium corners are from
 * OSM building 328757037 © OpenStreetMap contributors, ODbL 1.0, not a doorstep survey. */
import type {Use} from './hang-kei-furnish.ts'

export const footLevel=.105
export const podiumFront=[[7.69,-12.94],[58.11,-12.26],[82.38,-11.94],[131.91,-11.27]] as const
type Entrance=Use|'lobby2'|'lobby3'
type Box={y:number;d:number;width:number;height:number;depth:number}
export type Landing={
  x:number;door:number;block:{d:number;depth:number};stone:Box;strips:Box[]
}
const recess:Record<Use,number>={
  west:.37,arc:.26,counter:.61,flowers:.49,blue:.28,shutter:.21,linen:.28,broker:.46,
  white:.29,cream:.55,lime:.41,studio:.84,charcoal:.48,tea:.49,east:.35,
}
const west:[number,Entrance][]=[
  [14.05,'west'],[17.64,'arc'],[21.86,'counter'],[26.54,'flowers'],[30.96,'blue'],
  [36.79,'lobby3'],[40.66,'shutter'],[44.83,'linen'],[49.94,'broker'],[55.07,'white'],[58.11,'cream'],
]
const east:[number,Entrance][]=[
  [88.51,'lime'],[91.55,'studio'],[99.40,'charcoal'],[105.95,'lobby2'],[110.27,'shutter'],
  [114.17,'linen'],[118.46,'shutter'],[124.25,'tea'],[131.91,'east'],
]
function box(y:number,d:number,width:number,height:number,depth:number):Box{
  return {y:footLevel+y,d,width,height,depth}
}
export const lobbyPier=.784,lobbyFinish=footLevel+.112
function shop(x:number,w:number,kind:Entrance):Landing{
  if(kind==='lobby2'||kind==='lobby3'){
    const inside=w-2*lobbyPier,door=-1.93
    return {x,door,block:{d:door-1.631,depth:3.30},stone:box(.057,-1.117,inside,.114,2.482),
      strips:[0,1,2].map(i=>box(lobbyFinish-footLevel+.006,.066-i*.044,inside-.12,.012,.022))}
  }
  const door=-recess[kind]
  return {x,door,block:{d:door-2.464,depth:4.953},stone:box(.031,door*.47,w-.036,.056,-door+.284),
    strips:[box(.062,.109,w-.074,.027,.048)]}
}
export function shops(length:number,westSide:boolean){
  const pattern=westSide?west:east
  const origin=podiumFront[westSide?0:2][0]
  const scale=length/(pattern[pattern.length-1][0]-origin)
  let end=0
  return pattern.map(([last,kind])=>{
    const start=end
    end=(last-origin)*scale
    return {start,end,kind,landing:shop((start+end)*.5,end-start,kind)}
  })
}
export function garages(length:number){
  const side=length*.277
  const entries:Landing[]=[side*.5,length-side*.5].map(x=>({
    x,door:-2.549,block:{d:-5.184,depth:5.431},stone:box(.011,-3.931,side-.704,.022,8.252),strips:[],
  }))
  return {side,entries}
}

// Use the inverse of Face.point for each of the three differently rotated podium edges.
// Resolve once, independent of when a render zone enters or leaves memory.
const faces=[0,1,2].map(i=>{
  const [x,z]=podiumFront[i],[endX,endZ]=podiumFront[i+1]
  const length=Math.hypot(endX-x,endZ-z)
  const entries=i===1?garages(length).entries:shops(length,i===0).map(row=>row.landing)
  return {x,z,c:(endX-x)/length,s:(endZ-z)/length,length,entries}
})
/** Return only the exposed area in front of the glass, shutter or parking barrier. */
export function thresholdHeight(x:number,z:number):number|undefined{
  if(z> -11||z< -15||x<7.65||x>132)return
  for(const f of faces){
    const dx=x-f.x,dz=z-f.z,u=dx*f.c+dz*f.s
    if(u<0||u>f.length)continue
    const d=dz*f.c-dx*f.s
    if(d>.2)continue
    for(const e of f.entries){
      const distance=Math.abs(u-e.x),p=e.stone
      if(distance>p.width*.5||Math.abs(d-p.d)>p.depth*.5||d<e.block.d+e.block.depth*.5)continue
      for(const b of e.strips)if(distance<=b.width*.5&&Math.abs(d-b.d)<=b.depth*.5)return b.y+b.height*.5
      return p.y+p.height*.5
    }
  }
}
