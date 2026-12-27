import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {V} from './furnish-form.ts'
import {Panels,beam,cap,ground,len,lerp,offset,rise,yaw,silver,bronze,gold,iron,pearl,warm} from './yoho-profile.ts'

const lobby:Point[]=[
  [-40.4,4.5],[-36,3.2],[-25,3.2],[-22.6,4.33],[-8,4.33],[-5.6,3.2],[29,3.2],
  [36.4,4.7],[41.2,10.1],[50.1,39.9],[49.6,45],[44.6,50.4],[31,56.4],
  [10.5,61.7],[-7,62.7],[-21,61.8],[-34,59.2],[-46,55.4],[-54.1,50.7],
  [-61.7,44.5],[-60.9,41.6],[-54.5,34.7],[-49.5,25.2],[-43.5,12.2],[-42.5,7],
]
const fade=(n:number)=>n<0?0:n>=1?1:n*n*(3-2*n)
const north=(u:number)=>fade((-u-15)/28)
function soffit([u,v]:Point){
  const n=north(u)
  return 5.63+6.5*n+5.04*fade((v-27)/24)*(1-n)
}
function facade(q:Panels,a:Point,b:Point){
  const [u,v]=lerp(a,b,.5),count=Math.ceil(len(a,b)/2.42)
  const door=v<6&&u> -24&&u< -10||u< -41&&v<35&&v>14||v>59&&u> -18&&u<10
  const track=v>14&&v<35&&u< -41?5.2:0
  for(let i=0;i<count;i++){
    const from=i/count,to=(i+1)/count
    const p=(k:number,y:number,d=0)=>offset(a,b,from+k/count,d,y)
    for(const [lo,hi] of [[0,3.8],[3.8,5.2],[5.2,9.14],[9.14,13.9]]){
      const entry=door&&lo===track
      q.glass.pane(p(0,lo),p(1,lo),p(1,hi),p(0,hi),entry?0x927765:lo===3.8?0x55433a:0x354655,
        .77+.1*((i+1)%4),i+Math.round(hi),entry||lo!==3.8&&i%6===3)
      if(entry){
        for(const k of [0,.5,1]){
          q.frames.pipe(p(k,lo,.046),p(k,lo+3.38,.046),.055,.055,gold,5,false)
          if(k<1)q.hardware.pipe(p(k+.424,lo+.92,.087),p(k+.424,lo+1.74,.087),.033,.033,silver,5)
        }
        q.lamps.quad(p(0,lo+3.47,.091),p(1,lo+3.47,.091),p(1,lo+3.56,.091),p(0,lo+3.56,.091),warm)
      }
    }
    const l=lerp(a,b,from),r=lerp(a,b,to)
    beam(q.frames,l,r,.01,.24,0,.16,iron)
    for(const y of [3.7,5.18,9.18])q.frames.quad(p(0,y-.093,.044),p(1,y-.093,.044),p(1,y+.09,.044),p(0,y+.09,.044),bronze)
    q.frames.quad(p(0,0,.04),p(.05,0,.04),p(.05,11.92,.04),p(0,11.92,.04),iron)
  }
}
function solid(colliders:Obstacle[],a:Point,b:Point){
  const p=lerp(a,b,.5),[x,z]=ground(...p)
  colliders.push({x,z,width:len(a,b)+.14,depth:.36,height:14,yaw:yaw-Math.atan2(b[1]-a[1],b[0]-a[0])})
}
function column(q:Panels,colliders:Obstacle[],u:number,v:number,r=.57){
  const [x,z]=ground(u,v),height=soffit([u,v])+.84
  colliders.push({x,z,width:2*r,depth:2*r,height,yaw})
  q.shell.pipe([u,0,v],[u,height,v],r,r*.91,0x966e56,9,false)
  for(const h of [.28,height-.95]){
    q.frames.pipe([u,h-.136,v],[u,h+.13,v],r+.065,r+.065,0x594539,9,false)
    q.lamps.pipe([u,h+.048,v],[u,h+.102,v],r+.082,r+.082,warm,9,false)
  }
}
function strip(q:Panels,a:Point,b:Point,profile:(p:Point)=>number,r:number,lamp:number){
  const p=(k:number,d:number,delta:number)=>offset(a,b,k,d,profile(k===0?a:b)+delta)
  q.shell.quad(p(0,.2,-r),p(1,.2,-r),p(1,.2,r),p(0,.2,r),silver)
  q.lamps.quad(p(0,.219,-r*.65),p(1,.219,-r*.65),p(1,.219,r*.65),p(0,.219,r*.65),lamp)
  q.frames.quad(p(0,.2,-r),p(1,.2,-r),p(1,-.035,-r),p(0,-.035,-r),iron)
}
function sweep(q:Panels,ring:Point[]){
  // A continuous soffit over both branches of the real hotel approach. Its
  // lower edge rises towards the north portal; the silver lines peel apart.
  const split:Point[]=[]
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],n=Math.ceil(len(a,b)/2.24)
    for(let j=0;j<n;j++)split.push(lerp(a,b,j/n))
  }
  const south=split.findIndex(([u,v])=>v>55&&u<33&&u>0)
  const northEnd=split.findIndex(([u,v])=>v>55&&u<=-43)
  const deck=18.54,high=23.38
  for(let j=0;j<split.length;j++){
    const a=split[j],b=split[(j+1)%split.length]
    const m=soffit(a),n=soffit(b),p=(k:number,h:number,d=0)=>offset(a,b,k,d,h)
    const foot=(x:Point)=>rise(lerp(x,[-4,32],.45),12.82)
    q.shell.quad(rise(a,m),rise(b,n),foot(b),foot(a),0x685244)
    q.glass.mirror(rise(a,m),rise(b,n),rise(b,deck),rise(a,deck),j%9===2?0x667377:0x5c727d,1.32+.15*Math.sin(j*.46),j,2)
    strip(q,a,b,soffit,.188,pearl)
    const lake=j>=south&&j<northEnd
    if(lake)strip(q,a,b,()=>deck,.17,pearl)
    else{
      const step=([u,v]:Point)=>Math.min(18.38,10.99+5.2*north(u)+6.78*fade((v-34)/25))
      const second=([u,v]:Point)=>Math.max(17.3+2.48*north(u),step([u,v])+.54)
      q.glass.mirror(p(0,deck),p(1,deck),p(1,high),p(0,high),0x566574,1.17+.19*Math.cos(j*.64),j,3)
      strip(q,a,b,()=>high,.163,pearl)
      strip(q,a,b,step,.13,pearl)
      strip(q,a,b,second,.14,pearl)
    }
    q.frames.quad(p(.015,m,.055),p(.06,m+(n-m)*.06,.055),p(.06,lake?deck:high,.055),p(.015,lake?deck:high,.055),iron)
    if(j%2===0){
      const lamp=(t:number,f:number):V=>{
        const edge=lerp(a,b,t),[u,v]=lerp(edge,[-4,32],f*.45)
        return [u,(1-f)*(m+(n-m)*t)+12.82*f-.062,v]
      }
      q.lamps.quad(lamp(.4,.042),lamp(.6,.042),lamp(.6,.058),lamp(.4,.058),warm)
    }
  }
  // Use the actual clipping edges of the courtyard, with a real back wall
  // and two side returns. The low pool terrace remains open to the sky.
  const returns:Point[]=[split[south],[30.8,51],[27.1,35.15],[21.3,33.1],[-31.5,33.1],[-36.9,37.41],[-36.1,48],[-43.33,54.8],split[northEnd]]
  const upper=[...split.slice(0,south),...returns,...split.slice(northEnd+1)]
  cap(q.shell,upper,high,0xbfb5a6)
  cap(q.shell,split,deck,0xd6c5ab)
  for(let j=1;j<returns.length;j++){
    const a=returns[j-1],b=returns[j],count=Math.ceil(len(a,b)/2.5)
    for(let k=0;k<count;k++){
      const x=lerp(a,b,k/count),z=lerp(a,b,(k+1)/count)
      q.glass.pane(rise(x,deck),rise(z,deck),rise(z,high),rise(x,high),0x374245,.94,k,k%4===1)
      q.frames.pipe(rise(x,deck),rise(x,high),.072,.072,bronze,4,false)
    }
    strip(q,a,b,()=>high,.174,warm)
  }
}
function cafe(q:Panels,colliders:Obstacle[]){
  // Small groups against the restaurant curtain leave the outside promenade
  // and the central double doors open. The chair backs share a single box.
  for(const [side,t] of [[11,.51],[12,.2],[12,.45],[12,.67],[14,.45],[14,.8],[15,.28],[15,.72],[16,.28],[16,.73]]){
    const a=lobby[side],b=lobby[side+1],d=len(a,b)
    const pt=(l:number,r:number,h:number)=>offset(a,b,t+l/d,1.32+r,h)
    const [u,,v]=pt(0,0,0),[x,z]=ground(u,v)
    colliders.push({x,z,width:2.08,depth:.99,height:.96,yaw:yaw-Math.atan2(b[1]-a[1],b[0]-a[0])})
    q.hardware.pipe(pt(0,0,.72),pt(0,0,.81),.47,.47,0xe8d7bb,9)
    q.hardware.pipe(pt(0,0,.03),pt(0,0,.72),.073,.059,iron,5,false)
    q.hardware.pipe(pt(0,0,.01),pt(0,0,.06),.31,.27,iron,7)
    for(const s of [-1,1]){
      const l=.78*s
      beam(q.hardware,lerp(a,b,t+(l-.23)/d),lerp(a,b,t+(l+.23)/d),.42,.49,1.06,1.58,0xd8cebf)
      for(const r of [-.208,.208]){
        q.hardware.pipe(pt(l-.18*s,r,.01),pt(l-.18*s,r,.42),.024,.024,iron,4,false)
        q.hardware.pipe(pt(l+.21*s,r,.01),pt(l+.26*s,r,.93),.026,.026,iron,4,false)
      }
      q.hardware.quad(pt(l+.235*s,-.224,.55),pt(l+.235*s,.224,.55),pt(l+.26*s,.224,.95),pt(l+.26*s,-.224,.95),silver)
    }
  }
}
export function podium(q:Panels,colliders:Obstacle[],ring:Point[]){
  sweep(q,ring);cafe(q,colliders)
  // The doors follow the old hotel approach. A deep coffer and slats
  // articulate the ceiling above it without narrowing the elevated lane.
  const left:Point=[-43.28,9.85],right:Point=[-58.25,39.17]
  for(let j=0;j<8;j++){
    const p=lerp(left,right,j/8),r=lerp(left,right,(j+1)/8)
    beam(q.hardware,p,r,11.74,12.72,-9.8,1.1,0x85634b)
    for(let k=0;k<3;k++)beam(q.hardware,p,r,11.61,11.77,-1.59-k*3.5,-1.4-k*3.5,0xb5804c)
    for(const d of [-1.3,-8.3]){
      const panel=(k:number,s:number)=>offset(p,r,k,d+s,11.56)
      q.lamps.quad(panel(.13,-.064),panel(.87,-.064),panel(.87,.064),panel(.13,.064),warm)
    }
  }
  for(let i=0;i<lobby.length;i++){
    const a=lobby[i],b=lobby[(i+1)%lobby.length]
    facade(q,a,b);solid(colliders,a,b)
  }
  for(const [u,v] of [[-60.2,48.4],[-52,56.5],[-43.4,61.3],[-33.5,64.6],[-22.9,66.5],
    [-12,67.65],[-1.2,67.64],[9.4,66.55],[19.7,64.6],[29.6,61.8],[39.6,58.15],
    [48.6,53.06],[54.55,45.1],[50.68,30.31],[47.55,19.7],[44.25,9.83],
    [-57.2,5.62],[-63.4,15.7],[-68.2,26.6]])column(q,colliders,u,v)
  for(let i=0;i<7;i++)column(q,colliders,-32+i*10.23,1.15,.33)
  // Sign on the eye-level setback and the raised drop-off.
  for(const [ix,y] of [[3,3.55],[22,8.67]]){
    const a=lobby[ix],b=lobby[ix+1]
    beam(q.shell,a,b,y,y+.97,.04,.44,iron)
    const p=(t:number,h:number)=>offset(a,b,t,.46,y+h)
    q.glass.inset(p(.95,.11),p(.55,.11),p(.55,.88),p(.95,.88),[210,467,494,511])
    q.glass.inset(p(.51,.11),p(.045,.11),p(.045,.88),p(.51,.88),[502,470,798,511])
  }
}
