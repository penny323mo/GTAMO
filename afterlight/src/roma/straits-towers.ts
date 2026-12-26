import {channelLights} from './straits-marks.ts'
import {Form,type V} from './furnish-form.ts'
import {cast,member,sides,type Station,type Run} from './straits-frames.ts'

const pale=0xe4e5df,stone=0xb9bbb5,waterline=0x666860,stays=0xf7f2e4,steel=0xd7ddde
// The paired curved shafts flare out towards the underside. Casting both
// the outer and inner returns keeps the petal shape when viewed end-on.
function petal(b:Form,q:Station,side:number,lo:number,hi:number,d:number){
  function ring(t:number){
    const u=side*(5.37+2.35*t*t*t),w=1.62+1.2*t*t*t
    const h=lo+(hi-lo)*t
    return [q.q(u-w,h,-d/2),q.q(u-w,h,d/2),q.q(u+w,h,d/2),q.q(u+w,h,-d/2)]
  }
  let lower=ring(0)
  for(let i=1;i<=6;i++){
    const upper=ring(i/6)
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      b.quad(lower[j],lower[k],upper[k],upper[j],0xc9cac3,.69+i*.052)
    }
    lower=upper
  }
}
function pier(b:Form,run:Run,q:Station,main=false){
  const {id}=run,governor=id==='carvalho',sai=id==='saiVan',fourth=id==='macau'
  const double=sai&&q.z>=180&&q.z<=1750
  const head=q.y-(double?8.28:governor?1.06:fourth?2.48:1.74),w=q.w
  if(head<.95)return
  const spread=governor?2.57:sai?5.37:fourth?w*.62:w*.54
  const base=governor?1.25:main?5.6:fourth?4.2:3.18
  const d=governor?1.36:main?5.5:3.66
  const shoe=main?.75:-.35
  for(const k of sides){
    const u=k*spread
    cast(b,q,u,-2.9,shoe,base*1.65,d*1.65,waterline)
    if(sai)petal(b,q,k,shoe,head,d)
    else cast(b,q,u,shoe,head,base,d,stone,base*(governor?1.05:1.25),d)
    if(!governor||main){
      cast(b,q,u,-1.48,-1.28,base*1.67,d*1.67,0x8b8e80)
      cast(b,q,u,-.64,-.38,base*1.67,d*1.67,0x7b7e70)
    }
    if(main&&!governor)cast(b,q,u,shoe-.46,shoe+.14,base*1.72,d*1.71,fourth?0xd7aa55:0x99998c)
  }
  cast(b,q,0,head-(governor?.74:1.32),head+.39,spread*2+base,d,stone,w*1.83,d+.3)
  if(governor&&head>6){
    const n=Math.max(1,Math.round((head-.8)/7))
    for(let i=0;i<n;i++){
      const lo=.1+(head-.8)*i/n,hi=.1+(head-.8)*(i+1)/n
      for(const k of sides)member(b,q.q(-k*spread,lo),q.q(k*spread,hi),.31,0xc6c6bf)
    }
  }
}

// Support bearings are stationed from the navigation openings first. Fill
// only the intervening approaches. This prevents a pier through a channel.
export function structures(b:Form,lights:Form,run:Run){
  const {id,start,end,along,at}=run
  channelLights(b,lights,id)
  const stations:Station[]=[],gaps:[number,number][]=[]
  function opening(z:number,offsets:number[]){
    const anchors=offsets.map(t=>along(z,t))
    gaps.push([anchors[0].z,anchors.at(-1)!.z])
    for(const q of anchors){pier(b,run,q,true);stations.push(q)}
  }
  if(id==='carvalho')opening(686,[-37,37])
  if(id==='amizade'){
    opening(349,[-129.55,-17.5,17.5,129.55])
    opening(1336,[-56.025,56.025])
    for(const q of stations)friendTower(b,lights,run,q)
  }
  if(id==='saiVan'){
    opening(735,[-90,90])
    for(const q of stations)portal(b,lights,run,q)
  }
  if(id==='macau'){
    for(const z of [1378,2010])opening(z,[-140,140])
    truss(b,lights,run,stations)
  }
  const span={carvalho:32,amizade:64,saiVan:69,macau:86}[id]
  let prev=start
  for(const [next,other] of [...gaps,[end,end]]){
    const n=Math.max(1,Math.round((next-prev)/(span*at((next+prev)/2).dz)))
    for(let j=1;j<n;j++){
      const q=at(prev+(next-prev)*j/n)
      // The lower west crossing road reaches its portal from underneath.
      if(id==='saiVan'&&(q.z<180||q.z>1750))continue
      pier(b,run,q)
    }
    prev=other
  }
}
function friendTower(b:Form,lamps:Form,run:Run,q:Station){
  const top=54.3
  for(const k of sides){
    const u=k*(q.w+.08)
    cast(b,q,u,q.y-1.8,top,1.54,2.36,pale,.78,1.43)
    cast(b,q,u,top-1.18,top+.06,1.19,2.18,0xd5d7d6,1.35,2.42)
    cast(b,q,u,top+.06,top+.26,1.19,2.9,0x9aabaf)
    for(const j of [-1,0,1])member(b,q.q(u+j*.36,top+.22,-1.24),q.q(u+j*.36,top+.22,1.24),.14,steel)
    cast(lamps,q,u,top+.28,top+.86,.59,.65,0xff6d4c)
    for(const dir of sides)for(let i=0;i<3;i++){
      const span=run.along(q.z,dir*(27+i*4.1))
      const tip=span.p(k*(span.w-.18),1.03)
      member(b,q.q(u,top-3.4+i*1.08,dir*.72),tip,.105,stays)
      member(b,span.p(k*(span.w-.18),.06),tip,.22,stone)
    }
  }
}
function portal(b:Form,lamps:Form,run:Run,q:Station){
  const top=83.3,depth=3.15,leg=2.38
  // Two separate soffit openings and a central spine form each M, including
  // the curved return surfaces through the full thickness of the lintel.
  for(const side of [-1,0,1]){
    const u=side*14
    cast(b,q,u,q.y-.9,top,leg+.56,depth*2+.72,0xdbdbd3,leg,depth*2)
    cast(b,q,u,q.y-.03,q.y+2.17,leg+1.53,depth*2+2.31,0xb2b5ad,leg+.76,depth*2+1.18)
    for(const dir of sides){
      const inset=dir*1.36
      member(b,q.q(u+inset,q.y+2.12,dir*(depth+.29)),q.q(u+dir*1.16,top-.08,dir*depth),.097,0xb0b4b0)
      member(lamps,q.q(u+inset,q.y+2.12,dir*(depth+.37)),q.q(u+dir*1.16,top-.09,dir*(depth+.08)),.111,0xffdeb3)
    }
    if(side)cast(lamps,q,u,top,top+.53,.72,.72,0xf68f71)
    for(const dir of sides)for(let j=0;j<5;j++){
      const end=run.along(q.z,dir*(25+13.2*j))
      member(b,q.q(u,top-15.25+j*2.87,dir*depth),end.p(u,1.03),.145,stays)
      member(b,end.p(u,.04),end.p(u,1.03),.255,stone)
    }
  }
  for(const side of sides){
    function profile(t:number){
      const x=7*side+(7-leg/2)*Math.sin(t)
      const low=top-20.8+17.8*Math.cos(t)
      return [q.q(x,low,-depth),q.q(x,top,-depth),q.q(x,top,depth),q.q(x,low,depth)]
    }
    let p=profile(-Math.PI/2)
    for(let i=1;i<=14;i++){
      const r=profile(Math.PI*(i/14-.5))
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        b.quad(p[j],p[k],r[k],r[j],0xe0e0d8,j===3?.72:1)
      }
      p=r
    }
  }
}
function truss(b:Form,lamps:Form,run:Run,bearings:Station[]){
  // Two continuous steel through trusses with four raised chords. The
  // diagonal webs alternate, and the white concrete wind screens sit below.
  const controls=[run.along(bearings[0].z,-202.5),...bearings,run.along(bearings.at(-1)!.z,202.5)]
  for(const side of sides){
    const edge=(s:Station,h:number)=>s.p(side*(s.w-.36),h)
    const peak=(s:Station)=>{
      const d=Math.min(...bearings.map(f=>Math.hypot(f.x-s.x,f.z-s.z)))
      return 5.25+8.95*Math.exp(-Math.pow(d/68,1.64))
    }
    for(let i=1;i<controls.length;i++){
      const a=controls[i-1],c=controls[i]
      const n=2*Math.round(Math.hypot(c.x-a.x,c.z-a.z)/25)
      let prev=a,t:V=edge(a,peak(a)),u:V=edge(a,1.39)
      for(let j=1;j<=n;j++){
        const q=run.at(a.z+(c.z-a.z)*j/n),r=edge(q,peak(q)),v=edge(q,1.39)
        member(b,t,r,.68,0xf9f8f2);member(b,u,v,.52,steel)
        member(b,j%2?t:u,j%2?v:r,.47,pale)
        if(j%4===0)member(b,v,r,.23,0xdde1de)
        if(j%2===1)member(lamps,edge(prev,1.61),edge(q,1.61),.15,0x9edfff)
        prev=q;t=r;u=v
      }
    }
    for(const q of bearings){
      const p=edge(q,peak(q))
      member(b,q.p(side*(q.w-.36),-1.7),p,.92,pale)
      member(lamps,p,[p[0],p[1]+.81,p[2]],.32,0xff8777)
    }
  }
}
