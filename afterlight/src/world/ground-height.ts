import {ridgeHouses} from './ridge-houses.ts'
import type {Building} from './types.ts'
import {groundAreas,groundStep} from './ground-table.ts'

let tables:Uint8Array[]|undefined
/** Metres of hill under a place, smoothed over a few streets. */
export function groundUnder(x:number,z:number){
  tables??=groundAreas.map(a=>Uint8Array.from(atob(a.rows),c=>c.charCodeAt(0)))
  for(const [k,a] of groundAreas.entries()){
    const u=(x-a.x0)/groundStep,v=(z-a.z0)/groundStep,i=Math.floor(u),j=Math.floor(v);if(i<0||j<0||i>=a.nx-1||j>=a.nz-1)continue
    const t=tables[k]!,at=(p:number,q:number)=>t[(j+q)*a.nx+i+p]!,e=u-i,f=v-j
    return ((at(0,0)*(1-e)+at(1,0)*e)*(1-f)+(at(0,1)*(1-e)+at(1,1)*e)*f)/2
  }
  return 0
}
/** What has to come off a surveyed height. Near the shore the surface model mostly
 * sees roofs and the quays are low, so there nothing does. */
export function hillShare(x:number,z:number){
  // The reclaimed outer harbour is level; its towers alone make the model think otherwise.
  if(x>-900&&z>-330&&z<1000)return 0
  const g=groundUnder(x,z),t=Math.max(0,Math.min(1,(g-4)/9));return g*t*t*(3-2*t)}
/** Houses modelled by hand, whose makers already checked the height they stand to. */
export const settled=new Set<number>([192179930,328757037,230576210,230576208,328757029,328757034,328757031,192179960,328757044,192179954,334133641,333975805,192095915,427432605])
/** Surveyed heights are metres above the sea. The streets lie flat, so a house of two
 * storeys on a hill stood as tall as eight and its lane became a gorge. */
export function standOnHills(data:{buildings:Building[]}){
  let n=0
  const ridge=new Map(ridgeHouses.map(([id,base,own])=>[id,{base,own}]))
  for(const b of data.buildings){
    const up=ridge.get(b.id);if(up){b.base=up.base;b.height=up.base+up.own;b.levels=null;n++;continue}
    if(b.height===null||b.heightSource!=='height'||b.base>0||settled.has(b.id)||b.points.length<3)continue
    const x=b.points.reduce((s,p)=>s+p[0],0)/b.points.length,z=b.points.reduce((s,p)=>s+p[1],0)/b.points.length,off=hillShare(x,z);if(off<.5)continue
    // Nothing goes below its own storeys, or below two where nobody counted them.
    b.height=Math.round(Math.max(b.height-off,Math.min(b.height,(b.levels??2)*3.05+.6))*10)/10;n++
  }
  return n
}
