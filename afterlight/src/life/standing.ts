import type {Position} from '../world/types.ts'

/** People who are not going anywhere: friends who have run into each other,
 * somebody on the phone, somebody waiting. Recorded by tools/people/standing.json. */
export type Stance='talk_a'|'talk_b'|'phone_a'|'dial_a'|'hips_a'|'wait_a'|'wait_b'|'rest'|'lean_a'
export type Post={along:number;side:number;yaw:number;stance:Stance}
type Line={x:number;z:number;ux:number;uz:number;length:number;min:number;max:number}

/** How much of a footway runs along the walls of houses, 0 to 1: people go
 * where the shops are, not across the lawn. */
export function frontage(line:Line,walls:readonly {points:readonly (readonly [number,number])[]}[],reach=5.5){
  const mx=line.x+line.ux*line.length/2,mz=line.z+line.uz*line.length/2,far=line.length/2+reach
  const near=walls.filter(({points})=>{
    let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
    for(const [x,z] of points){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)}
    return a<mx+far&&c>mx-far&&b<mz+far&&d>mz-far
  })
  if(!near.length)return 0
  let hit=0,all=0
  for(let s=1.5;s<line.length;s+=4){
    const x=line.x+line.ux*s,z=line.z+line.uz*s;all++
    if(near.some(({points})=>points.some((b,i)=>{
      const a=points[i?i-1:points.length-1],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
      return (a[0]+dx*t-x)**2+(a[1]+dz*t-z)**2<reach*reach
    })))hit++
  }
  return all?hit/all:0
}

const turn=(n:number,k:number)=>((Math.imul(n^k*0x9e3779b1,0x85ebca6b)>>>7)%1000)/1000

/** Straight walks along the water, two metres in from the railing. The map has
 * no footway there, though that is where people stroll. */
export function promenades(rails:readonly {x:number;z:number;yaw:number}[],clear:(x:number,z:number)=>boolean){
  const out:Line[]=[],left=new Set(rails),inland=(r:{x:number;z:number;yaw:number})=>{
    const nx=Math.sin(r.yaw),nz=Math.cos(r.yaw)
    const a=clear(r.x+nx*1.2,r.z+nz*1.2),b=clear(r.x-nx*1.2,r.z-nz*1.2)
    return a===b?0:a?1:-1
  }
  for(const first of rails){
    if(!left.delete(first))continue
    const hand=inland(first)
    if(!hand)continue
    const nx=Math.sin(first.yaw)*hand,nz=Math.cos(first.yaw)*hand,ux=-nz,uz=nx
    // Take in every length that carries on in the same line, both ways.
    let from=0,to=0
    for(const way of [1,-1])for(;;){
      const end=way>0?to:from
      const next=[...left].find(r=>{
        const dx=r.x-first.x,dz=r.z-first.z,s=dx*ux+dz*uz
        return Math.abs(dx*nx+dz*nz)<.45&&(s-end)*way>1.6&&(s-end)*way<2.9&&Math.abs(Math.sin(r.yaw-first.yaw))<.3
      })
      if(!next)break
      left.delete(next)
      const s=(next.x-first.x)*ux+(next.z-first.z)*uz
      if(way>0)to=s;else from=s
    }
    // Trees, lamps and flower beds break the walk; keep the longest open part.
    const at=(s:number,g:number)=>clear(first.x+ux*s+nx*g,first.z+uz*s+nz*g)
    let start=from,lo=0,hi=0
    for(let s=from;s<=to+.01;s+=.4){
      if(![1.4,2,2.6].every(g=>at(s,g)))start=s+.4
      else if(s-start>hi-lo){lo=start;hi=s}
    }
    if(hi-lo<7)continue
    out.push({x:first.x+ux*lo+nx*2,z:first.z+uz*lo+nz*2,ux,uz,length:hi-lo,min:-.45,max:.45})
  }
  return out
}
/** One or two people with their arms on a railing beside a footway, looking out
 * over the water. The railing's far side is wherever nobody can stand. */
export function leaning(line:Line,at:number,seed:number,rails:readonly {x:number;z:number;yaw:number}[],clear:(x:number,z:number)=>boolean):Post[]{
  const put=(r:{x:number;z:number;yaw:number},slide:number):Post|undefined=>{
    const ux=Math.cos(r.yaw),uz=-Math.sin(r.yaw)
    for(const hand of [1,-1]){
      const nx=Math.sin(r.yaw)*hand,nz=Math.cos(r.yaw)*hand
      const x=r.x+ux*slide+nx*.5,z=r.z+uz*slide+nz*.5
      if(!clear(x+nx*.15,z+nz*.15)||clear(r.x+ux*slide-nx*1.2,r.z+uz*slide-nz*1.2))continue
      const along=(x-line.x)*line.ux+(z-line.z)*line.uz,side=(x-line.x)*line.uz-(z-line.z)*line.ux
      if(along<.3||along>line.length-.3||side>line.min-.5&&side<line.max+.5)return
      return {along,side,yaw:Math.atan2(-nx,-nz),stance:'lean_a'}
    }
  }
  const mx=line.x+line.ux*at,mz=line.z+line.uz*at
  const near=rails.map(r=>({r,d:Math.hypot(r.x-mx,r.z-mz)})).filter(n=>n.d<7).sort((a,b)=>a.d-b.d)
  for(const {r} of near.slice(0,4)){
    const slide=(turn(seed,11)-.5)*.5
    const list=(turn(seed,12)<.45?[slide]:[slide-.42,slide+.42]).map(s=>put(r,s)).filter(p=>p!==undefined)
    if(list.length)return list
  }
  return []
}
export type Door={x:number;z:number;front?:{trade:string;shut:boolean}}
const worthIt=new Set(['cafe','noodles','bakery','tea','pharmacy','fruit'])
/** How far along the footway the nearest shop worth queueing for has its door. */
export function queueDoor(line:Line,at:number,doors:readonly Door[]){
  let best:number|undefined,gap=14
  for(const d of doors){
    if(!d.front||d.front.shut||!worthIt.has(d.front.trade))continue
    const x=d.x-line.x,z=d.z-line.z,along=x*line.ux+z*line.uz,off=Math.abs(x*line.uz-z*line.ux)
    if(off<9&&along>1&&along<line.length-1&&Math.abs(along-at)<gap){gap=Math.abs(along-at);best=along}
  }
  return best
}
/** A line of people waiting outside a shop: one behind the other along the
 * wall, the first by the door, out of the way of whoever walks past. */
export function queue(line:Line,at:number,seed:number,clear:(x:number,z:number)=>boolean):Post[]{
  const free=(along:number,side:number)=>along>.5&&along<line.length-.5&&clear(line.x+line.ux*along+side*line.uz,line.z+line.uz*along-side*line.ux)
  const head=Math.atan2(line.ux,line.uz),way=turn(seed,22)<.5?1:-1,count=4+Math.floor(turn(seed,23)*4)
  for(const hand of [1,-1]){
    // The wall of the shop: the first place nobody can stand, going outwards.
    const inner=(hand>0?line.max:-line.min)+.66
    let wall=0
    for(let d=inner+.3;d<inner+3.4;d+=.2)if(!free(at,hand*d)){wall=d;break}
    if(!wall)continue
    const side=hand*Math.max(inner,wall-.62),list:Post[]=[]
    for(let i=0,back=0;i<count;i++){
      if(i)back+=.76+turn(seed,30+i)*.24
      const along=at-way*back,off=side+(turn(seed,40+i)-.5)*.2
      if(![[0,0],[.28,0],[-.28,0],[0,.3*hand],[0,-.3*hand]].every(([a,b])=>free(along+a!,off+b!)))break
      const pick=turn(seed,50+i),to=head+(way>0?0:Math.PI)+(turn(seed,60+i)-.5)*.5
      list.push({along,side:off,yaw:Math.atan2(Math.sin(to),Math.cos(to)),stance:pick<.46?'dial_a':pick<.62?'phone_a':pick<.76?'wait_b':pick<.9?'rest':'hips_a'})
    }
    if(list.length>3)return list
  }
  return []
}
/** A place off the walking line for one to three people, or nothing where the
 * pavement is too narrow to leave passers-by their way. */
export function posts(line:Line,at:number,seed:number,clear:(x:number,z:number)=>boolean):Post[]{
  const spot=(along:number,side:number):Position=>({x:line.x+line.ux*along+side*line.uz,z:line.z+line.uz*along-side*line.ux})
  const free=(along:number,side:number)=>{
    if(along<.6||along>line.length-.6)return false
    const p=spot(along,side)
    return [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([x,z])=>clear(p.x+x,p.z+z))
  }
  const head=Math.atan2(line.ux,line.uz),first=turn(seed,1)<.5?1:-1
  const kind=turn(seed,2),count=kind<.3?1:kind<.76?2:3
  for(let n=count;n>0;n--)for(const hand of [first,-first]){
    // Beyond the furthest line anybody walks on, plus a shoulder.
    const inner=(hand>0?line.max:-line.min)+.72
    const facing=turn(seed,3)*Math.PI*2
    const radius=n===1?0:n===2?.55:.63,side=hand*(inner+radius)
    const list:Post[]=[]
    for(let i=0;i<n;i++){
      const a=facing+i*Math.PI*2/n,along=at+Math.cos(a)*radius,off=side+Math.sin(a)*radius
      if(!free(along,off))break
      // Friends face the middle of the group. Someone alone looks along or across the street.
      const to=n===1?head+(turn(seed,4)<.5?-hand*Math.PI/2:turn(seed,5)<.5?0:Math.PI):head+Math.atan2(-Math.sin(a),-Math.cos(a))
      const pick=turn(seed,6+i)
      list.push({along,side:off,yaw:Math.atan2(Math.sin(to),Math.cos(to)),
        stance:n===1?pick<.36?'dial_a':pick<.6?'phone_a':pick<.74?'hips_a':pick<.88?'wait_b':'rest':i===0?'talk_b':i===1?pick<.4?'talk_a':'wait_a':pick<.25?'dial_a':pick<.5?'hips_a':pick<.8?'wait_b':'wait_a'})
    }
    if(list.length===n)return list
  }
  return []
}
/** The crowd at a bus stop: packed round the pole, thinning out up the street, where
 * the next bus is looked for. A lane between the kerb and the walls stays open.
 * The line begins at the kerb by the pole and runs the way the bus goes; `inward` is the side of the pavement. */
export function waitForBus(line:Line,inward:number,count:number,seed:number,clear:(x:number,z:number)=>boolean):Post[]{
  const places:{along:number;deep:number;k:number;far:number}[]=[]
  for(const [row,deep] of [.72,1.3,2.72,3.28].entries())for(let k=0;k<24;k++){
    const n=row*31+k,along=2.6-k*.74+(row%2)*.34+(turn(seed,n)-.5)*.2
    places.push({along,deep:deep+(turn(seed,n+200)-.5)*.14,k:n,far:Math.abs(along+.8)+row*1.1+turn(seed,n+400)*2.2})
  }
  const out:Post[]=[]
  for(const p of places.sort((a,b)=>a.far-b.far)){
    if(out.length>=count)break
    const side=inward*p.deep,x=line.x+line.ux*p.along+side*line.uz,z=line.z+line.uz*p.along-side*line.ux
    if(!clear(x,z)||out.some(o=>Math.hypot(o.along-p.along,o.side-side)<.56))continue
    // Most look up the street for the bus, some across it, some at a friend or the telephone.
    const pick=turn(seed,p.k+600),turned=pick<.5?.35:pick<.8?1.1:2.3
    const back=Math.atan2(-line.ux,-line.uz),road=Math.atan2(-inward*line.uz,inward*line.ux),swing=Math.atan2(Math.sin(road-back),Math.cos(road-back))
    const yaw=back+Math.sign(swing)*turned+(turn(seed,p.k+800)-.5)*.5,act=turn(seed,p.k+1000)
    out.push({along:p.along,side,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),stance:act<.34?'dial_a':act<.44?'phone_a':act<.6?'wait_a':act<.76?'wait_b':act<.88?'hips_a':'rest'})
  }
  return out
}
/** One or two people in a few metres of room on a narrow pavement, where nobody walks through. */
export function linger(line:Line,at:number,seed:number,clear:(x:number,z:number)=>boolean):Post[]{
  const head=Math.atan2(line.ux,line.uz)
  const free=(along:number)=>along>.25&&along<line.length-.25&&[-.15,0,.15].every(d=>clear(line.x+line.ux*(along+d),line.z+line.uz*(along+d)))
  const pick=turn(seed,6),two=turn(seed,2)<.6&&free(at-.48)&&free(at+.48)
  if(two)return [{along:at-.48,side:0,yaw:head,stance:'talk_b'},{along:at+.48,side:0,yaw:Math.atan2(-line.ux,-line.uz),stance:pick<.5?'talk_a':'wait_a'}]
  const yaw=turn(seed,5)<.5?head:Math.atan2(-line.ux,-line.uz)
  return free(at)?[{along:at,side:0,yaw,stance:pick<.4?'dial_a':pick<.65?'phone_a':pick<.85?'hips_a':'wait_b'}]:[]
}
/** Broad paved places people cross every which way, with the lie of their paths. */
export const squares:readonly {x:number;z:number;reach:number;yaw:number}[]=[
  {x:778,z:-2838,reach:74,yaw:.32},  // 關閘廣場, between the buses and the border hall
  {x:-2174,z:-549,reach:36,yaw:.5},  // 媽閣廟前地
  {x:-444,z:-235,reach:31,yaw:0},  // along the doors of the StarWorld
  {x:-1735,z:336,reach:36,yaw:.62},  // before the tower's convention centre
]
/** Ways over an open square: the map draws none, but that is where the crowd is.
 * One set leads to and from the doors, a thinner one goes across it. */
export function openWalks(at:{x:number;z:number},clear:(x:number,z:number)=>boolean,places=squares,within=178){
  const out:(Line&{min:number;max:number})[]=[]
  for(const q of places){
    if(Math.hypot(q.x-at.x,q.z-at.z)>within+q.reach)continue
    for(const [turn,apart] of [[0,7],[Math.PI/2,15]] as const){
      const ux=Math.sin(q.yaw+turn),uz=Math.cos(q.yaw+turn)
      for(let o=-q.reach+3;o<q.reach;o+=apart){
        const half=Math.sqrt(q.reach*q.reach-o*o),px=q.x+uz*o,pz=q.z-ux*o
        let start=-half
        const end=(to:number)=>{
          const length=to-start
          if(length<12)return
          const parts=Math.ceil(length/34),each=length/parts
          for(let k=0;k<parts;k++)out.push({x:px+ux*(start+k*each),z:pz+uz*(start+k*each),ux,uz,length:each,min:-.9,max:.9})
        }
        for(let s=-half;s<=half;s+=.5){
          if([-.9,0,.9].every(w=>clear(px+ux*s+uz*w,pz+uz*s-ux*w)))continue
          end(s-.5);start=s+.5
        }
        end(half)
      }
    }
  }
  return out
}
