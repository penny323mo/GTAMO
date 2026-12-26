import {type CoastKit,type Forms,type XYZ,pc,turn,lerp,dist,rng} from './coast-kit.ts'
import {armour} from './coast-park.ts'
import {figure,mantle} from './coast-figure.ts'
import {apron,bridge,island} from './coast-survey.ts'
import {deckLevel,landing} from './coast-surface.ts'
import type {Point} from '../world/types.ts'

const cream=0xf7f3e6,stone=0x988f82,bronze=0x775339
function lotus(b:Forms,x:number,z:number,near:boolean){
  const N=near?72:20
  b.rod([x,.07,z],[x,1.8,z],9.48,0x7c7b78,'stone',N,9.38)
  b.rod([x,1.8,z],[x,7.19,z],9.4,0xa7a398,'stone',N,5.54)
  b.rod([x,7.16,z],[x,10.46,z],5.59,bronze,'stone',N,4.04)
  b.rod([x,10.4,z],[x,11.6,z],4.14,0xb08b56,'stone',N,3.23)
  b.rod([x,11.55,z],[x,12.03,z],3.22,0x926f40,'stone',N,2.82)
  b.disc(x,z,12.03,2.83,0x926f40,'stone',N)
  for(let i=0;i<16;i++){
    const side=turn/16,base=(i+.5)*side
    const petal=(u:number,v:number,offset=0):XYZ=>{
      const flank=u*2-1,tip=(i%2?9.53:10.79)-.41*flank*flank
      const a=base+flank*side*.66*(1-.97*Math.pow(v,1.65))
      const r=9.62-4.83*Math.pow(v,1.68)+.55*Math.sin(Math.PI*v)-.36*flank*flank+.16*(i%2)+offset
      return pc(x,z,lerp(1.65,tip,v),r,a)
    }
    b.patch(near?10:4,near?14:5,petal,cream,'stone',false,(u,v)=>.80+.18*v+.08*Math.sin(Math.PI*u))
    if(near){
      for(const a of [0,1])b.patch(2,14,(u,v)=>petal(a,v,-u*.22),0xd2d2c6)
      b.patch(10,1,(u,v)=>petal(u,1,-v*.22),cream)
      b.patch(10,1,(u,v)=>petal(u,0,-v*.42),0xc2bdb2)
      b.patch(1,11,(u,v)=>petal(.494+u*.012,v,.012),0xf9f7ee)
    }
  }
  if(!near)return
  // Recess the entry behind a vaulted stone arch. No rectangular cut-out artwork.
  const front=(u:number,v:number):XYZ=>{
    const a=u*Math.PI,r=2.21+v*.36
    return [x+r*Math.cos(a),1.56+r*Math.sin(a)*1.11,z-9.94-.22*v]
  }
  b.patch(32,3,front,0xdfdfd5)
  b.patch(32,1,(u,v)=>{
    const [xx,y,zz]=front(u,0);return [xx,y,zz+v*.56]
  },0x655f56)
  b.patch(24,1,(u,v)=>[x+(2*u-1)*2.24,.09+v*(1.47+Math.sin(Math.acos(2*u-1))*2.40),z-9.79],
    0x183337,'glass')
  for(const side of [-1,1]){
    b.box(x+side*2.39,.82,z-9.83,.37,1.67,.72,0xdfdfd5)
    b.box(x+side*.91,1.31,z-9.846,.075,2.59,.105,0x555044)
    b.rod([x+side*.16,.86,z-9.97],[x+side*.16,1.36,z-9.97],.035,0xe7ce93,'stone')
  }
  b.box(x,1.38,z-9.84,.062,2.76,.097,0x413c36)
  b.box(x,2.57,z-9.91,3.93,.085,.068,0x474741)
  b.sign(x,2.99,z-9.898,2.59,.35,2)
  for(let j=0;j<24;j++){
    const a=j*turn/24
    const pt=(t:number):Point=>[x+9.5*Math.sin(t),z+9.5*Math.cos(t)]
    b.rail(pt(a),pt(a+turn/24),.43,6.76)
  }
  b.solid(x,z-9.75,4.98,.45,3.96)
}
function breakwater(b:Forms,x:number,z:number){
  b.slab(island,-2.4,-1.63,0x716d65,'stone',0x655d4c)
  b.rod([x,-1.15,z],[x,.008,z],16.69,0x706c63,'stone',64,15.73)
  b.disc(x,z,.007,15.74,0xa49e8a,'stone',64)
  const f=rng(2310)
  for(let j=0;j<4;j++)for(let i=0;i<58+j*5;i++){
    const a=turn*(i+f()*.48)/(58+j*5),r=16.49+2.46*j+.95*f()
    const xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r
    if(zz<335.8&&Math.abs(xx+185.54)<6.8)continue
    if(Math.hypot(xx+185.54,zz-347.28)<17.1)continue
    armour(b,xx,zz,1.07+f()*.83,1.1+f()*.82,.42-.391*j+.35*f(),f)
  }
}
function promenade(b:Forms,x:number,z:number){
  b.slab(landing,-1.78,deckLevel,0xe5dfd3,'mosaic',stone)
  b.slab(bridge,-.68,deckLevel-.004,0xe3ded3,'mosaic',stone)
  b.slab(apron,-.42,deckLevel,0xf9f7f0,'mosaic',stone)
  for(const k of [276,287.5,298.5,309.5,320.5]){
    const xx=-185.65+(k-268)*.004
    for(const side of [-1,1])b.rod([xx+side*.98,-2.2,k],[xx+side*.98,-.54,k],.41,stone,'stone',10,.56)
    b.box(xx,-.67,k,4.78,.34,.97,0x928c83)
  }
  // Walkable two-sided bridge with a real belvedere and uninterrupted clear central line.
  for(let i=0;i<bridge.length;i++){
    if(i===7||i===8||i===17)continue
    const a=bridge[i],d=bridge[(i+1)%bridge.length],l=dist(a,d),side=a[0]< -185.5?-1:1
    const at=(q:number,y:number,delta=0):XYZ=>[lerp(a[0],d[0],q)+delta*side,y,lerp(a[1],d[1],q)]
    b.rail(a,d,.16,1.12)
    for(let h=0;h<=6;h++){
      const level=.18+h*.153
      b.rod(at(0,level,.18*level),at(1,level,.18*level),h===6?.051:h===0?.042:.019,cream,'iron',6)
    }
    const n=Math.ceil(l/2.25)
    for(let j=0;j<n;j++){
      const q=j/n
      b.rod(at(q,.035),at(q,1.12,.19),.051,cream,'iron',7)
      if(l>4){
        b.rod(at(q,.046,-.21),at(q,1.105,.19),.034,cream,'iron',6)
        const [px,,pz]=at(q,.45,-.07)
        b.box(px,.45,pz,.055,.68,.117,0xeec576,'lamp')
      }
    }
  }
  for(const i of [...Array.from({length:31},(_,j)=>j),51,52,53,54]){
    const p=apron[i],q=apron[(i+1)%apron.length]
    const a:XYZ=[p[0],.53,p[1]],d:XYZ=[q[0],.53,q[1]]
    b.rod(a,d,.33,0xbdb7a9,'stone',8)
    b.rod([p[0],.94,p[1]],[q[0],.94,q[1]],.094,0xd7d3c8,'stone')
    b.rail(p,q,.53,1.06)
  }
  for(let i=0;i<6;i++){
    const a=turn*(i+.5)/6
    const u=x+10.84*Math.sin(a),v=z+10.84*Math.cos(a)
    b.rod([u,.035,v],[u,.28,v],.21,0x625a54,'iron',10,.18)
    b.disc(u,v,.292,.174,0xe7bb76,'lamp',12)
  }
  // Geometric inset compass motif in the pale cobbles, kept clear of the rails.
  for(const k of [279.8,298.43,317.14]){
    const x0=-185.59+.004*(k-268)
    b.patch(45,1,(u,v)=>pc(x0,k,.054,1.114+v*.092,turn*u),0x5a5c5d,'stone',true)
    for(let i=0;i<8;i++)b.patch(2,1,(u,v)=>pc(x0,k,.055,.105+v*(.935-.76*Math.abs(u-.5)*2),(i+u*.76)*turn/8),0x5e6162)
    b.disc(x0,k,.058,.131,0x6a6257)
  }
}
export function sanctuary(k:CoastKit,p:Point[]){
  const x=p.reduce((s,a)=>s+a[0],0)/p.length,z=p.reduce((s,a)=>s+a[1],0)/p.length
  k.zone('mantle',x,z,171,b=>mantle(b,x,z,true))
  k.zone('figure',x,z,112,b=>figure(b,x,z,true))
  k.zone('figure-middle',x,z,171,b=>figure(b,x,z,false,true),112)
  k.zone('silhouette',x,z,1800,b=>figure(b,x,z,false),171)
  k.zone('lotus',x,z,171,b=>lotus(b,x,z,true))
  k.zone('lotus-outline',x,z,1800,b=>{
    lotus(b,x,z,false)
    mantle(b,x,z,false)
    b.rod([x,-1.7,z],[x,.04,z],17.2,0xb8b29d,'stone',20,15.7)
    b.disc(x,z,.04,15.7,0xa7a190)
    b.slab(bridge,-.71,.036,0xd8d0bd)
    b.slab(landing,-.72,.039,0xd8d0bd)
    b.slab(apron,-.4,.04,0xd8d0bd)
  },171)
  k.zone('quay',x,z,171,b=>breakwater(b,x,z))
  k.zone('causeway',x,z,171,b=>promenade(b,x,z))
}
