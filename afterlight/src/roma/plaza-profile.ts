import {contains} from '../world/index.ts'
import {projectToSegment,type Point} from '../world/types.ts'
import {plazaWays} from './plaza-data.ts'

export const lake=plazaWays[402108664],basin=plazaWays[692801651]
export const crossings=[
 [402108665,5.64,.49],[692801652,2.26,.13],[692801655,2.26,.12],[1124912240,2.36,.09]
].map(([id,width,rise])=>{
 const [p,q]=plazaWays[id]
 const l=Math.hypot(q[0]-p[0],q[1]-p[1])
 const u=(q[0]-p[0])/l,v=(q[1]-p[1])/l
 const y=(t:number)=>.036+rise*Math.sin(t*Math.PI)**2
 const at=(t:number,s=0):Point=>[p[0]+l*u*t-s*v,p[1]+l*v*t+s*u]
 return {id,p,q,width,l,u,v,at,y}
})
export type Crossing=typeof crossings[number]

const axis=crossings[0]
const isFork=(s:Crossing)=>s.id===692801652||s.id===692801655
const side=(x:number,z:number)=>-(x-axis.p[0])*axis.v+(z-axis.p[1])*axis.u-axis.width*.5
export function deckGrade(s:Crossing,t:number,x:number,z:number){
 if(!isFork(s))return s.y(t)
 const offset=Math.min(1,Math.max(0,side(x,z)/2.55))
 const a=((x-axis.p[0])*axis.u+(z-axis.p[1])*axis.v)/axis.l
 const meeting=axis.y(Math.max(0,Math.min(1,a)))
 return meeting+(s.y(t)-meeting)*offset*offset*(3-2*offset)
}
// The fork is skew to the main road. Each longitudinal rail intersects
// the edge at a slightly different fraction of its original span.
export function edgeTime(s:Crossing,t:number,w:number){
 if(!isFork(s))return t
 const a=side(...s.at(0,w)),b=side(...s.at(1,w)),seam=a/(a-b)
 return a<0?seam+(1-seam)*t:t*seam
}

export function plazaDeck(x:number,z:number):number|undefined{
 if(x< -206||x> -167||z<80||z>220)return
 let top:number|undefined
 for(const s of crossings){
   const m=projectToSegment(x,z,s.p,s.q)
   if(m.distance<=s.width/2&&Math.abs((x-m.x)*s.u+(z-m.z)*s.v)<.008)top=Math.max(deckGrade(s,m.t,x,z),top??0)
 }
 return top
}
export function inBasin(x:number,z:number){
 return x> -195&&x< -178&&z>166&&z<216&&contains(x,z,basin)
}
export function awayFromDeck(x:number,z:number,margin:number,except?:number){
 return crossings.every(s=>s.id===except||projectToSegment(x,z,s.p,s.q).distance>s.width/2+margin)
}
