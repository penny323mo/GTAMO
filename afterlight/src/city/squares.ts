import {projectToSegment,type Feature,type Point,type Road} from '../world/types.ts'
import {drain} from '../world/steps.ts'
import {landTest} from './street-placement.ts'
import type {Thing,ThingKind} from './street-things.ts'

type Ground={roads:readonly Road[];paths:readonly {points:Point[]}[];buildings:readonly (Feature&{base?:number})[];land:readonly Feature[];water:readonly Feature[];parks:readonly Feature[]}
/** Between one island and the next, in metres. */
export const pitch=11
const mix=(a:number,b:number)=>(Math.imul(Math.imul(a,73856093)^Math.imul(b,19349663),0x2c1b3c6d)>>>9)

/** Seats, planters and stalls for wide paved places that the map leaves blank.
 * Walking lines and the pavement along each road stay open. */
export const squares=(...a:Parameters<typeof squareSteps>)=>drain(squareSteps(...a))
export function* squareSteps(d:Ground,near:(x:number,z:number)=>boolean,free:(x:number,z:number)=>boolean,yaw:number,box:{x0:number;x1:number;z0:number;z1:number}):Generator<void,Thing[]>{
  const out:Thing[]=[],c=Math.cos(yaw),s=Math.sin(yaw)
  const cut=(points:readonly Point[],reach:number)=>{const list:[Point,Point][]=[];for(let i=1;i<points.length;i++){
    const a=points[i-1]!,b=points[i]!
    if(Math.max(a[0],b[0])>box.x0-reach&&Math.min(a[0],b[0])<box.x1+reach&&Math.max(a[1],b[1])>box.z0-reach&&Math.min(a[1],b[1])<box.z1+reach)list.push([a,b])}
    return list}
  const roads=d.roads.filter(r=>!r.tunnel).flatMap(r=>cut(r.points,30).map(e=>({e,room:r.width/2+5.6})))
  const ways=d.paths.flatMap(p=>cut(p.points,8)).map(e=>({e,room:3.4}))
  const walls=d.buildings.flatMap(b=>cut([...b.points,b.points[0]!],10)).map(e=>({e,room:5}))
  const lines=[...roads,...ways,...walls]
  const inside=(l:readonly Feature[])=>{const t=l.map(landTest);return (x:number,z:number)=>t.some(f=>f(x,z))}
  const land=inside(d.land),wet=inside(d.water),green=inside(d.parks),built=inside(d.buildings)
  const open=(x:number,z:number)=>near(x,z)&&free(x,z)&&(!d.land.length||land(x,z))&&!wet(x,z)&&!green(x,z)&&!built(x,z)&&
    !lines.some(({e:[a,b],room})=>x>Math.min(a[0],b[0])-room&&x<Math.max(a[0],b[0])+room&&z>Math.min(a[1],b[1])-room&&z<Math.max(a[1],b[1])+room&&projectToSegment(x,z,a,b).distance<room)
  // One lattice for the whole town, so that a tile border does not show.
  const span=[[box.x0,box.z0],[box.x1,box.z0],[box.x0,box.z1],[box.x1,box.z1]].map(([x,z])=>[x!*c-z!*s,x!*s+z!*c])
  const lo=(k:number)=>Math.floor(Math.min(...span.map(p=>p[k]!))/pitch),hi=(k:number)=>Math.ceil(Math.max(...span.map(p=>p[k]!))/pitch)
  for(let i=lo(0);i<=hi(0);i++)for(let j=lo(1);j<=hi(1);j++){
    if(!(j&3))yield
    const u=i*pitch,v=j*pitch,x=u*c+v*s,z=v*c-u*s
    if(!open(x,z))continue
    const n=mix(i,j),put=(du:number,dv:number,kind:ThingKind,turn=0)=>out.push({kind,x:x+du*c+dv*s,z:z+dv*c-du*s,yaw:yaw+turn,seed:n+Math.round(du*10)})
    // A square is laid out in rows: planters with seats, now and then a stall.
    if((i+j)%2){
      if(n%5===0){put(0,0,'stall');put(2.6,.2,'bin')}
      else if(n%5<3){put(0,0,'bench');put(0,1.3,'hedge',Math.PI)}
    }else{put(0,0,'planter');if(n%3)put(0,-2.5,'bench',Math.PI)}
  }
  return out
}
