import type {Point} from '../world/types.ts'
import type {Form,Kit} from './east-geometry.ts'

// OSM relation 10677169, joined outer ways 192179918 and 770372402.
// © OpenStreetMap contributors, ODbL 1.0. See design/roma-east-study.md.
export const artRing:Point[]=[
  [166.44,213.66],[166.29,153.06],[166.11,93.46],[166.15,91.92],
  [189.17,91.94],[189.21,180.74],[181.97,180.62],[176.57,213.61],
]
const limestone=0xb2a289,ceramic=0xd1d2cc,metal=0xb8b9b5,frame=0x525960,glass=0x31434a
const seam=0x8b8981,base=0x776d61
const west=(z:number)=>166.11+.00273*(z-93.46)
const east=(z:number)=>z<=180.62?189.18:181.97-.1637*(z-180.62)

function skin(b:Form,m:Form,d:Form,lo:number,hi:number,top:number,slots:number[]){
  // Deep window ribbons interrupt the ceramic cladding. No painted black bands.
  const start=lo+4.62,end=hi-5.06
  const x=(z:number)=>west(z)-.02
  const panel=(a:number,c:number,bottom:number,y:number)=>{
    if(y<=bottom)return
    b.wall([x(a),a],[x(c),c],(y+bottom)/2,y-bottom,.61,ceramic)
  }
  let last=4.71
  for(const y of slots){
    panel(lo,hi,last,y-.255)
    for(const [a,c] of [[lo,start],[end,hi]])panel(a,c,y-.255,y+.255)
    b.wall([x(start),start],[x(end),end],y,.51,.113,glass,'glass',-.146)
    for(const edge of [-1,1])m.wall([x(start),start],[x(end),end],y+edge*.254,.05,.75,metal,'alloy')
    const count=Math.round((end-start)/1.64)
    for(let k=0;k<=count;k++){
      const z=start+(end-start)*k/count
      m.box(x(z)-.031,y,z,.21,.5,.054,frame,'alloy')
    }
    last=y+.255
  }
  panel(lo,hi,last,top)
  const rows=Math.round((top-4.71)/.667),cols=Math.round((hi-lo)/2.32)
  for(let i=1;i<rows;i++){
    const y=4.71+(top-4.71)*i/rows
    if(slots.some(s=>Math.abs(s-y)<.32))continue
    d.joint([x(lo)-.312,lo],[x(hi)-.312,hi],y-.011,y+.011,seam)
  }
  for(let j=1;j<cols;j++){
    const z=lo+(hi-lo)*j/cols
    let from=4.71
    for(const to of [...slots.map(s=>s-.26),top]){
      d.joint([x(z)-.314,z-.009],[x(z)-.314,z+.009],from,to,0xa2a29c)
      from=to+.52
    }
  }
  m.wall([x(lo),lo],[x(hi),hi],4.66,.106,.68,metal,'alloy')
}

function stair(d:Form,m:Form){
  // The upper entrance and escalator are split around the unobstructed ground crossing.
  for(const side of [-1,1]){
    const z=153.11+side*4.05
    const start=161.15,going=.348,rise=.169
    const end=start+going*26
    // The solid stair carriage also reads correctly outside the tread LOD.
    m.solid([[start,-.018,z-1.019],[end,-.018,z-1.019],[end,4.37,z-1.019],[start,.005,z-1.019],
      [start,-.018,z+1.019],[end,-.018,z+1.019],[end,4.37,z+1.019],[start,.005,z+1.019]],0x867a6d)
    for(let i=0;i<26;i++){
      const h=rise*(i+1)
      d.box(start+going*(i+.5),h*.5,z,going,h,2.05,0x908a7e)
      d.box(start+going*i+.027,h+.012,z,.054,.022,2.06,0xc1baab,'alloy')
    }
    for(const sign of [-1,1]){
      const a=z+sign*1.04
      m.beam([start,.98,a],[start+9.048,5.35,a],.09,.095,0x43494a)
      m.beam([start,.48,a],[start+9.048,4.89,a],.053,.83,0x759da2,'glass')
      for(let j=0;j<8;j++)d.box(start+j*1.287,.53+j*.62,a,.041,.95,.043,metal,'alloy')
    }
    m.block(start+4.524,z,9.14,2.17,4.4)
  }
  m.box(164.64,5.54,153.11,10.1,.45,5.78,0x8a8781,'alloy')
  for(const z of [150.42,155.8]){
    m.box(161.22,2.69,z,.24,5.38,.24,frame,'alloy')
    m.block(161.22,z,.24,.24,5.38)
  }
  for(let i=0;i<5;i++)d.box(160.38+i*1.64,5.295,153.11,.16,.06,1.77,0xffddac,'lit')
}

export function artMuseum({outline:b,middle:m,close:d}:Kit){
  // Five levels. The recessed centre and two different roof heights remain in the far model.
  // The deep northern return, including two load paths down to the plinth.
  // The column line clears both the footway and the underground parking throat.
  for(const x of [165.12,189.96]){
    m.box(x,2.14,90.15,.76,4.28,.76,limestone)
    m.box(x,.14,90.15,.82,.28,.82,0x756d61)
    m.block(x,90.15,.76,.76,4.28)
  }
  for(let j=0;j<9;j++)m.box(167.94+2.28*j,2.05,92.17,.15,4.1,.29,frame,'alloy')
  m.box(177.08,2.17,92.236,18.31,3.48,.12,glass,'glass')
  m.box(177.75,4.14,91.23,26.32,.25,2.61,0x776e61)
  for(let i=1;i<29;i++){
    const y=4.18+.732*i
    d.joint([190.82,89.693],[164.45,89.693],y-.009,y+.009,0xa19d93)
  }
  for(let j=0;j<11;j++){
    const x=165.13+2.47*j
    d.joint([x+.01,89.691],[x-.01,89.691],4.15,25.39,0xa9a69d)
  }
  const north:Point[]=[[166.85,91.93],[189.17,91.94],[189.19,144.18],[166.94,144.18]]
  const south:Point[]=[[167.05,158.38],[189.2,158.38],[189.21,180.74],[181.97,180.62],[176.57,213.61],[167.15,213.65]]
  b.prism(north,4.43,24.08,limestone)
  b.prism(south,4.43,23.57,limestone)
  b.prism(artRing,4.31,4.63,base)
  b.box(178.67,13.14,151.28,17.24,17.22,14.34,glass,'glass')
  b.box(178.1,4.735,151.18,20.52,.37,13.93,frame,'alloy')
  for(const [lo,hi] of [[92.34,148.04],[158.13,180.14],[180.67,210.64]]){
    const width=lo>180?9.46:18.67,len=hi-lo,x=167.73+width/2,z=(lo+hi)/2
    b.box(x,2.19,z,width,4.38,len,base)
    b.box(167.09,2.24,z,.17,3.65,len,glass,'glass')
    b.block(x,z,width,len,4.38)
    const n=Math.round(len/3.52)
    for(let i=0;i<=n;i++){
      const at=lo+len*i/n
      m.box(166.84,2.18,at,.66,4.36,.32,limestone)
      if(i<n)m.box(166.939,3.89,at+len/(2*n),.08,.075,len/n-.42,0xffdca1,'lit')
    }
    d.box(166.932,1.04,z,.185,.073,len,0x5f615e,'alloy')
    d.box(166.968,.14,z,.37,.28,len,0x726858)
  }
  b.block(177.72,136.52,22.56,88.96,17.25,0,4.31)
  b.block(172.78,196.9,12.31,32.6,17.25,.06,4.31)
  skin(b,m,d,93.25,143.48,22.6,[7.02,10.87,18.04])
  skin(b,m,d,158.84,211.54,23.81,[8.95,12.57,16.39])
  // The long overhanging frame returns to street level at its north end.
  b.box(177.71,25.89,127.7,26.68,.64,76.01,ceramic,'alloy')
  b.box(177.71,25.41,127.7,26.05,.33,75.58,frame,'alloy')
  b.box(177.63,14.86,90.02,26.52,21.5,.64,ceramic)
  b.box(177.5,20.27,91.38,21.9,5.42,1.78,0x9c907e)
  for(let k=0;k<11;k++){
    const z=94.1+k*6.83
    m.box(177.76,26.32,z,26.39,.29,.27,0xe3dfd4,'alloy')
    for(const x of [167.22,187.78]){
      if(z<144.22||z>158.2)m.box(x,24.56,z,.24,2.09,.22,metal,'alloy')
      else m.box(x,23.43,z,.24,4.12,.22,metal,'alloy')
      if(k<10)m.beam([x,23.95,z],[x,25.37,z+6.81],.125,.112,frame)
    }
  }
  for(const x of [169.96,187.34]){
    for(let i=0;i<=8;i++)m.box(x,13.26,144.15+i*1.77,.26,17.19,.115,frame,'alloy')
    for(let i=0;i<=5;i++)m.box(x,4.76+i*3.43,151.22,.28,.127,14.4,frame,'alloy')
  }
  for(const [lo,hi] of [[92,144.17],[158.47,180.58],[181.22,211.36]]){
    const a=east(lo),c=east(hi)
    for(const y of [8.62,13.2,17.5]){
      b.wall([a,lo],[c,hi],y,.56,.09,glass,'glass',-.032)
      m.wall([a,lo],[c,hi],y-.33,.082,.42,metal,'alloy',-.055)
    }
    for(let j=0;j<16;j++){
      const t=(j+.5)/16
      d.box(a+(c-a)*t+.09,13.8,lo+(hi-lo)*t,.152,18.21,.086,0x877e6e)
    }
  }
  // The south terrace tapers beside the real elevated path. Its deep reveal is open underneath.
  b.box(171.78,2.21,212.14,9.46,4.42,2.71,0x726962)
  b.block(171.78,212.14,9.46,2.71,4.42)
  m.box(171.9,16.2,213.68,9.72,10.92,.22,0xb8b6ac)
  for(let i=0;i<8;i++)m.box(171.83,6.43+i*.42,213.77,9.57,.18,.48,metal,'alloy')
  stair(d,m)
}
