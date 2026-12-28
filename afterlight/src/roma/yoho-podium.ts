import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {V} from './furnish-form.ts'
import {copperSleeve,portico} from './yoho-portico.ts'
import {Panels,beam,cap,ground,len,lerp,offset,rise,yaw,silver,bronze,gold,iron,pearl,warm} from './yoho-profile.ts'

export const podiumDeck=18.54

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
function directory(q:Panels,level:number,at:(s:number)=>Point,p:(s:number,h:number,d:number)=>V){
  // A canted directory behind one sidelight. The back plate, folded
  // case and plinth remain solid even at a grazing viewing angle.
  const x=level?1.64:-1.64
  const display=(s:number,h:number,d=0)=>p(x+s,h,-.56-.135*h+d)
  beam(q.hardware,at(x-.396),at(x+.396),level+.012,level+.18,-1.03,-.44,bronze)
  const frame=(s:number,h:number)=>display(s,h,-.112)
  const a=display(-.35,.165),b=display(.35,.165),c=display(.35,1.87),d=display(-.35,1.87)
  const e=frame(-.35,.165),f=frame(.35,.165),g=frame(.35,1.87),h=frame(-.35,1.87)
  q.hardware.quad(a,b,c,d,iron);q.hardware.quad(f,e,h,g,iron)
  q.hardware.quad(e,a,d,h,bronze);q.hardware.quad(b,f,g,c,bronze);q.hardware.quad(d,c,g,h,gold)
  q.glass.inset(display(.303,.35,.012),display(-.303,.35,.012),display(-.303,1.807,.012),display(.303,1.807,.012),
    [387,106,439,237])
}
/** A pair of sliding panels runs behind fixed sidelights. Dark perimeter
 * returns keep the reveal legible from the street even when unlit. */
function entrance(q:Panels,a:Point,b:Point,level:number){
  const width=len(a,b),end=width*.5,top=level?3.94:3.8
  const at=(s:number)=>lerp(a,b,.5+s/width)
  const p=(s:number,h:number,d:number)=>offset(a,b,.5+s/width,d,level+h)
  const trim=(l:number,r:number,lo:number,hi:number,back:number,front:number,tint:number)=>
    beam(q.frames,at(l),at(r),lo+level,hi+level,back,front,tint)
  // A closed display recess: looking obliquely through the glazing
  // reveals the short returns, two columns and a freestanding counter.
  const back=-2.47
  q.glass.inset(p(2.87,0,back),p(-2.87,0,back),p(-2.87,3.17,back),p(2.87,3.17,back),[445,105,637,238])
  q.glass.inset(p(-2.87,3.16,0),p(2.87,3.16,0),p(2.87,3.16,back),p(-2.87,3.16,back),[644,106,951,238])
  q.shell.quad(p(-2.87,.015,0),p(2.87,.015,0),p(2.87,.015,back),p(-2.87,.015,back),0xc3b39e)
  beam(q.hardware,at(-1.12),at(1.12),level+.015,level+.91,-1.94,-1.34,0x814f38)
  beam(q.hardware,at(-1.21),at(1.21),level+.91,level+1.015,-2.02,-1.23,0xe1c8a4)
  q.glass.inset(p(-1.09,.77,-1.324),p(1.09,.77,-1.324),p(1.09,.83,-1.324),p(-1.09,.83,-1.324),[15,482,51,492],[15,482,51,492],warm)

  directory(q,level,at,p)
  // Fixed bays extend to the original wall at each side.
  for(const side of [-1,1]){
    const wall=2.87*side
    q.shell.quad(p(wall,0,0),p(wall,0,back),p(wall,3.16,back),p(wall,3.16,0),0x6c5844)
    q.hardware.pipe(p(2.13*side,0,-1.21),p(2.13*side,3.16,-1.21),.169,.154,gold,8,false)
    const n=Math.ceil((end-2.9)/1.72)
    for(let k=0;k<n;k++){
      const l=side*(2.9+(end-2.9)*k/n),r=side*(2.9+(end-2.9)*(k+1)/n)
      const x=Math.min(l,r),y=Math.max(l,r)
      q.glass.pane(p(x,0,0),p(y,0,0),p(y,top,0),p(x,top,0),0x455461,.93,k)
      if(k)trim(l-.04,l+.04,0,top,-.02,.064,iron)
    }
    const c=2.91*side
    trim(c-.095,c+.095,0,3.24,-.135,.18,bronze)
    trim(c-.033,c+.033,.14,3.19,.176,.195,gold)
  }
  for(let j=-2;j<2;j++){
    const x=1.41*j,y=x+1.41,slider=j===-1||j===0,d=slider?-.081:.026
    q.glass.inset(p(x,0,d),p(y,0,d),p(y,3.17,d),p(x,3.17,d),[181,471,205,510],[126,489,133,498])
    trim(x,y,0,.081,d-.04,d+.032,bronze)
    if(j>-2)trim(x-.039,x+.039,.012,3.06,-.111,.067,iron)
    // Narrow frosted visibility band at chest height.
    const stripe=(s:number,h:number)=>p(s,h,d+.011)
    q.hardware.quad(stripe(x+.046,1.19),stripe(y-.046,1.19),stripe(y-.046,1.24),stripe(x+.046,1.24),0xc4b8aa)
  }
  trim(-2.87,2.87,3.035,3.18,-.14,.198,bronze)
  beam(q.shell,at(-3.16),at(3.16),level+3.16,level+4.53,-.04,.24,0x1c2531)
  const sign=(s:number,h:number)=>p(s,h,.26)
  q.glass.inset(sign(2.32,3.67),sign(-2.32,3.67),sign(-2.32,4.42),sign(2.32,4.42),[210,467,494,511])
  q.glass.inset(sign(2.75,3.2),sign(-2.75,3.2),sign(-2.75,3.66),sign(2.75,3.66),[502,470,798,511])
}
function facade(q:Panels,a:Point,b:Point,level?:number){
  const [u,v]=lerp(a,b,.5),count=Math.ceil(len(a,b)/2.42)
  const lakeEntry=v>59&&u> -18&&u<10
  if(level!==undefined)entrance(q,a,b,level)
  for(let i=0;i<count;i++){
    const from=i/count,to=(i+1)/count
    const p=(k:number,y:number,d=0)=>offset(a,b,from+k/count,d,y)
    for(const [lo,hi] of [[0,3.8],[3.8,5.2],[5.2,9.14],[9.14,13.9]]){
      if(lo===level)continue
      const entry=lakeEntry&&lo===0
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
    if(level!==0)beam(q.frames,l,r,.01,.24,0,.16,iron)
    for(const y of [3.7,5.18,9.18]){
      if(level!==undefined&&y>level-.1&&y<level+4.2)continue
      q.frames.quad(p(0,y-.093,.044),p(1,y-.093,.044),p(1,y+.09,.044),p(0,y+.09,.044),bronze)
    }
    const bar=(lo:number,hi:number)=>q.frames.quad(p(0,lo,.04),p(.05,lo,.04),p(.05,hi,.04),p(0,hi,.04),iron)
    if(level===undefined)bar(0,11.92)
    else{
      if(level>0)bar(0,level)
      bar(level?9.14:3.8,11.92)
    }
  }
}
function solid(colliders:Obstacle[],a:Point,b:Point){
  const p=lerp(a,b,.5),[x,z]=ground(...p)
  colliders.push({x,z,width:len(a,b)+.14,depth:.36,height:14,yaw:yaw-Math.atan2(b[1]-a[1],b[0]-a[0])})
}
function column(q:Panels,colliders:Obstacle[],u:number,v:number,r=.57,sleeveBase?:number){
  const [x,z]=ground(u,v),height=soffit([u,v])+.84
  colliders.push({x,z,width:2*r,depth:2*r,height,yaw})
  q.shell.pipe([u,0,v],[u,height,v],r,r*.91,sleeveBase?0x754333:0x966e56,9,false)
  if(sleeveBase)copperSleeve(q,u,v,height,r,sleeveBase)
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
  const deck=podiumDeck,high=23.38
  for(let j=0;j<split.length;j++){
    const a=split[j],b=split[(j+1)%split.length]
    const m=soffit(a),n=soffit(b),p=(k:number,h:number,d=0)=>offset(a,b,k,d,h)
    const foot=(x:Point)=>rise(lerp(x,[-4,32],.45),12.82)
    q.shell.quad(rise(a,m),rise(b,n),foot(b),foot(a),0x685244)
    const lake=j>=south&&j<northEnd,street=!lake&&(a[0]<-42||a[1]<8)
    const glass=street?(j%9===2?0x9b9387:0x8c847f):(j%9===2?0x667377:0x5c727d)
    q.glass.mirror(rise(a,m),rise(b,n),rise(b,deck),rise(a,deck),glass,1.32+.15*Math.sin(j*.46),j,2)
    strip(q,a,b,soffit,.188,pearl)
    if(lake)strip(q,a,b,()=>deck,.17,pearl)
    else{
      const step=([u,v]:Point)=>Math.min(18.38,10.99+5.2*north(u)+6.78*fade((v-34)/25))
      const second=([u,v]:Point)=>Math.max(17.3+2.48*north(u),step([u,v])+.54)
      q.glass.mirror(p(0,deck),p(1,deck),p(1,high),p(0,high),street?0xada098:0x566574,1.17+.19*Math.cos(j*.64),j,3)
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
  portico(q)
  for(let i=0;i<lobby.length;i++){
    const a=lobby[i],b=lobby[(i+1)%lobby.length]
    // Only the flat approach station meets the 5.2 m threshold.
    facade(q,a,b,i===3?0:i===21?5.2:undefined);solid(colliders,a,b)
  }
  for(const [u,v] of [[-60.2,48.4],[-52,56.5],[-43.4,61.3],[-33.5,64.6],[-22.9,66.5],
    [-12,67.65],[-1.2,67.64],[9.4,66.55],[19.7,64.6],[29.6,61.8],[39.6,58.15],
    [48.6,53.06],[54.55,45.1],[50.68,30.31],[47.55,19.7],[44.25,9.83]])column(q,colliders,u,v)
  // Cover the grade change at each of the three apron intersections.
  for(const [u,v,base] of [[-57.2,5.62,3.23],[-63.4,15.7,4.48],[-68.2,26.6,5.15]])column(q,colliders,u,v,.57,base)
  for(let i=0;i<7;i++)column(q,colliders,-32+i*10.23,1.15,.33)
}
