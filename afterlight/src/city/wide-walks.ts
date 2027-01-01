import {projectToSegment,type Feature,type Point,type Road} from '../world/types.ts'
import {drain} from '../world/steps.ts'
import type {Mark} from '../render/road-wear.ts'
import {things,type Thing,type ThingKind} from './street-things.ts'

type Ground={roads:readonly Road[];paths:readonly {points:Point[]}[];buildings:readonly (Feature&{base?:number})[]}
type Edge=[Point,Point,number]
const cell=(v:number)=>Math.floor(v/16)
class Grid{
  private readonly cells=new Map<string,Edge[]>()
  constructor(lines:Iterable<Edge>){
    for(const e of lines){const [a,b,w]=e
      for(let i=cell(Math.min(a[0],b[0])-w);i<=cell(Math.max(a[0],b[0])+w);i++)for(let j=cell(Math.min(a[1],b[1])-w);j<=cell(Math.max(a[1],b[1])+w);j++){
        const k=i+','+j,l=this.cells.get(k);if(l)l.push(e);else this.cells.set(k,[e])}}
  }
  hit(x:number,z:number,room:number,except?:number){return (this.cells.get(cell(x)+','+cell(z))??[]).some(([a,b,w])=>w!==except&&projectToSegment(x,z,a,b).distance<w+room)}
}
/** The least depth of pavement, from kerb to wall, that gets a row of its own. */
export const deep=7.4
/** Seats and planters down the middle of pavements too deep to leave bare, and
 * the covers, stains and trodden gum that lie on any of them. The way along the
 * shop fronts and along the kerb both stay open. */
export const wideWalks=(...a:Parameters<typeof wideWalkSteps>)=>drain(wideWalkSteps(...a))
export function* wideWalkSteps(d:Ground,near:(x:number,z:number)=>boolean,free:(x:number,z:number)=>boolean,taken:readonly {x:number;z:number}[]):Generator<void,{things:Thing[];marks:Mark[]}>{
  const out:Thing[]=[],marks:Mark[]=[],plain=(r:Road)=>!r.tunnel&&!r.bridge
  const roads=new Grid(function*(){for(const r of d.roads)if(plain(r))for(let i=1;i<r.points.length;i++)yield [r.points[i-1]!,r.points[i]!,r.width/2] as Edge}())
  const walls=new Grid(function*(){for(const b of d.buildings)for(let i=0;i<b.points.length;i++)yield [b.points[i]!,b.points[(i+1)%b.points.length]!,.3] as Edge}())
  const ways=new Grid(function*(){for(const p of d.paths)for(let i=1;i<p.points.length;i++)yield [p.points[i-1]!,p.points[i]!,.4] as Edge}())
  yield
  for(const r of d.roads){
    yield
    if(!plain(r)||['service','footway','motorway','motorway_link','trunk_link'].includes(r.kind))continue
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1]!,b=r.points[i]!,len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<16)continue
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,yaw=Math.atan2(-v,u)
      for(const side of [-1,1]){
        const at=(l:number,o:number):Point=>[a[0]+l*u-side*(r.width/2+o)*v,a[1]+l*v+side*(r.width/2+o)*u]
        // How far back the paving runs here. Nothing to lean against means open ground, left to squares().
        const depth=(l:number)=>{for(let o=1.4;o<17;o+=.4){const [x,z]=at(l,o);if(roads.hit(x,z,.2))return 0;if(walls.hit(x,z,0))return o}return 0}
        for(let l=9,k=0;l<len-8;l+=4.8,k++){
          const [x0,z0]=at(l,3);if(!near(x0,z0))continue
          const n=(Math.imul(r.id+i*131+k*977+side*53,0x2c1b3c6d)>>>9),room=Math.min(depth(l-1.4),depth(l),depth(l+1.4))
          if(room<3)continue
          const facing=side>0?yaw:yaw+Math.PI
          const lay=(cell:Mark['cell'],o:number,shift:number,across:number,along:number)=>{const [x,z]=at(l+shift,o);if(o<room-.6&&free(x,z))marks.push({cell,x,z,yaw:facing,across,along,flip:n%2>0})}
          if(n%2===0)lay('tray',2.5+(n>>>5)%3*.6,1.2,.8,.8)
          if(n%4<3)lay('gum',Math.max(1.5,room-1.6),-.8,2.1,2.6)
          if(n%5<3)lay('stain',2.5+(n>>>7)%9*.3,.6,1.5,1.9)
          if(room<deep||k%2)continue
          const row=Math.min(room/2,3.6)
          const put=(shift:number,o:number,kind:ThingKind,turn=0)=>{
            const [x,z]=at(l+shift,o),s=things[kind],half=Math.max(s.u,s.v)/2
            if(!free(x,z)||roads.hit(x,z,1.6+s.v/2)||walls.hit(x,z,2.6+s.v/2)||ways.hit(x,z,.9+s.v/2)||taken.some(t=>Math.hypot(t.x-x,t.z-z)<half+2))return false
            out.push({kind,x,z,yaw:facing+turn,seed:n+Math.round(shift*10)});return true
          }
          const which=(n>>>11)%4
          if(which<2){if(put(0,row,'planter'))put(2.7,row,'bench',which?0:Math.PI)}
          else if(which===2){if(put(-.9,row,'bench',Math.PI))put(.75,row,'bin')}
          else put(0,row,'hedge')
        }
      }
    }
  }
  return {things:out,marks}
}
