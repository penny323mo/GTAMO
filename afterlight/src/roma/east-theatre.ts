import {CatmullRomCurve3,Vector3} from 'three'
import type {Point} from '../world/types.ts'
import type {Form,Kit,Vertex} from './east-geometry.ts'

// OSM way 192179917, 2026-12-25. © OpenStreetMap contributors, ODbL 1.0.
// Kept as an out-of-cell anchor for the once-resident New Port ensemble.
export const theatreRing:Point[]=[
  [236.74,89.78],[269.78,92.92],[269.8,96.88],[295.64,97.53],[296.89,160.94],
  [277.07,160.68],[276.37,174.96],[309.1,174.49],[307.91,178.67],[305.62,183.95],
  [302.71,188.31],[297.61,185.97],[289.81,197.77],[276.55,208.21],[264.13,213.42],
  [248.12,214.21],[233.01,207.44],[220.99,196.79],[213.6,182.69],[210.95,166.43],
  [211.91,161.29],[213.87,150.74],[219.63,141.31],[229.04,134.91],
]
const stone=0xb8a784,white=0xdcdcd5,silver=0xb8c2bd,steel=0x657078,shade=0x625749,glass=0x354b56
const split=(p:Point,q:Point,f:number):Point=>[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]
const dot=(p:Point,h:number):Vertex=>[p[0],h,p[1]]

/** Open web of the upturned roof. The two flanges fold together around the end
 * caps. The gap and the steel diagonals are visible against the sky. */
function wing({outline:b,middle:m,close:d}:Kit){
  const profile=(t:number,side:number,h:number):Vertex=>{
    const r=t*2-1
    return [246.6+9.3*t+side*(21.25+1.15*r),22.85+8.5*r*r+.39*side+h,82.7+137.6*t]
  }
  function plate(s:Form,a:number,c:number,lo:number,hi:number,top:number,base:number,hex:number){
    const v=(i:number,j:number,k:number)=>profile(i?c:a,j?hi:lo,k?top:base)
    s.solid([v(0,0,0),v(0,1,0),v(0,1,1),v(0,0,1),
      v(1,0,0),v(1,1,0),v(1,1,1),v(1,0,1)],hex,'alloy')
  }
  const count=24
  for(let i=0;i<count;i++){
    const a=i/count,c=(i+1)/count
    plate(b,a,c,-1,1,.34,0,white)
    plate(b,a,c,-1,1,-2.02,-2.39,0xbdbeb7)
    for(const side of [-1,1]){
      const p=profile(a,side*.976,-1.98),q=profile(a,side*.976,.04)
      const end=profile(c,side*.976,-1.98)
      b.beam(p,q,.145,.145,steel)
      b.beam(q,end,.165,.145,steel)
      m.beam(p,profile(c,side*.976,.04),.086,.092,0x89959c)
      m.beam(profile(a,side,-2.385),profile(c,side,-2.385),.148,.135,white)
      m.beam(profile(a,side,.33),profile(c,side,.33),.148,.135,white)
      for(let j=0;j<5;j++){
        const t=a+(c-a)*j/5
        d.beam(profile(t,side,-2.365),profile(t,side,-2.05),.035,.03,0x666d6e)
      }
    }
    m.beam(profile(a,-.97,-2.41),profile(a,.97,-2.41),.066,.052,0x6e7576)
    if(i%2===0){
      m.beam(profile(a,-.976,-1.98),profile(c,.976,-.05),.22,.25,steel)
      m.beam(profile(a,.976,-1.98),profile(c,-.976,-.05),.22,.25,steel)
    }
  }
  for(const t of [0,1])for(let i=0;i<9;i++){
    const p=-.976+1.952*i/9,q=p+1.952/9
    b.beam(profile(t,p,-2.03),profile(t,q,.04),.15,.16,steel)
    m.beam(profile(t,p,.04),profile(t,q,-2.03),.12,.145,steel)
  }
  for(const t of [.132,.29,.72,.86]){
    for(const k of [-.72,.72]){
      const p=profile(t,k,-2.36)
      // Short inclined supports are carried by the solid theatre walls.
      m.beam([p[0]-k*4.91,14.54,p[2]+(t<.5?6.8:-6.8)],p,.52,.64,0xa4afae)
      m.beam([p[0]-k*4.91,14.54,p[2]+(t<.5?6.8:-6.8)],profile(t+(t<.5?.054:-.054),k,-2.35),.36,.39,steel)
    }
  }
}

function drum({outline:b,middle:m,close:d}:Kit,ring:Point[]){
  // The surveyed arc is not a perfect circle. Keep each of the real changes
  // in direction, taper the glazing inward and return its ends in stone.
  const curve=new CatmullRomCurve3(ring.slice(11,24).map(([x,z])=>new Vector3(x,0,z)))
  const arc=curve.getPoints(36).map(({x,z}):Point=>[x,z]),centre:Point=[254.8,168.3]
  const inset=(p:Point,r:number)=>split(p,centre,r/Math.hypot(centre[0]-p[0],centre[1]-p[1]))
  const floor=[...arc,[257.6,136.5] as Point]
  b.prism(floor.map(p=>inset(p,.21)),4.3,11.29,stone)
  b.prism(floor.map(p=>inset(p,2.52)),11.27,15.48,0xb2a184)
  b.prism(floor.map(p=>inset(p,5.86)),15.44,16.92,0x91816f)
  for(let i=0;i<arc.length-1;i++){
    const a=arc[i],c=arc[i+1]
    // The western approach ends at the edge of the footprint. Recess
    // the two door leaves behind the covered path, beneath the return.
    const bay=Math.floor(i/3),entrance=bay===8,depth=entrance?2.24:.92,p=inset(a,depth),q=inset(c,depth)
    const length=Math.hypot(q[0]-p[0],q[1]-p[1])
    const window=bay===8||bay===9||bay===10||bay===1||bay===2||bay===3
    b.wall(p,q,2.2,4.45,1.7,window?glass:0xa69376,window?'glass':'stone')
    m.wall(inset(a,.06),inset(c,.06),.17,.34,.23,window?0x474946:0x827560,'alloy')
    b.block((p[0]+q[0])/2,(p[1]+q[1])/2,length+.45,1.91,11,-Math.atan2(q[1]-p[1],q[0]-p[0]))
    const upperA=inset(a,-1.05),upperC=inset(c,-1.05)
    b.wall(upperA,upperC,9.54,3.58,.45,metallic(i%5),'alloy')
    b.wall(inset(a,.09),inset(c,.09),4.52,.58,1.9,stone)
    m.wall(inset(a,-.42),inset(c,-.42),7.76,.17,1.61,shade,'alloy')
    m.wall(inset(a,-.45),inset(c,-.45),11.26,.15,1.74,metallic(i),'alloy')
    for(let j=1;j<7;j++)d.wall(upperA,upperC,7.75+j*.511,.018,.027,0x8c8d8a,'alloy',-.227)
    const n=Math.ceil(length/1.92)
    for(let j=0;j<n;j++){
      const outer=split(a,c,j/n),next=split(a,c,(j+1)/n)
      const v=entrance?inset(outer,1.33):outer,w=entrance?inset(next,1.33):next
      const seam=inset(outer,-1.28)
      d.box(seam[0],9.55,seam[1],.028,3.54,.03,0x898e90,'alloy')
      if(window){
        m.wall(inset(v,-.005),inset(w,-.005),3.44,.078,.19,0x51585a,'alloy')
        m.box(v[0],2.17,v[1],.112,4.35,.108,0x505b5d,'alloy')
        m.wall(inset(v,-.18),inset(w,-.18),4.08,.055,.16,0xffcf8d,'lit')
        d.wall(inset(v,-.08),inset(w,-.08),1.22,.044,.122,0xaeaaa1,'alloy')
        if(entrance){
          d.wall(v,w,.33,.075,.162,0x909b9e,'alloy')
          for(const pos of [.15,.85]){
            const h=split(v,w,pos)
            d.box(h[0]-.152,1.12,h[1],.092,.67,.043,0xb5b9ad,'alloy')
          }
        }
        const centre=split(v,w,.5)
        const warmth=(i+j)%8
        m.wall(inset(v,-.02),inset(w,-.02),2.84,.94,.026,warmth%2?0x48535b:0x424f56,'glass')
        d.box(centre[0],3.93,centre[1],.19,.056,.19,0xd7c493,'lit')
      }
    }
    if(entrance&&i%3!==1)for(const v of [i%3===0?a:c]){
      m.wall(v,inset(v,1.49),2.12,4.24,.164,stone)
      m.wall(v,inset(v,1.59),4.24,.081,.19,0xffdda7,'lit')
    }
    if(!window){
      for(const y of [.78,1.49,2.22,2.95,3.68])d.wall(inset(a,.05),inset(c,.05),y,.021,.041,0x74634f)
      for(let j=0;j<2;j++){
        const v=inset(split(a,c,j*.5),.036)
        d.box(v[0],2.3,v[1],.047,3.93,.047,0x94826d)
      }
    }
    for(const y of [5.37,6.18,7,11.99,12.85,13.75,14.6]){
      const g=y>11.8?2.49:.184
      d.wall(inset(a,g),inset(c,g),y,.019,.034,0x958364)
    }
  }
  b.block(254,166.5,57,51,14.8)
  b.block(254.83,197.04,31,19,9)
  b.block(218.54,165.35,13.13,19.42,8.9)
}

const metallic=(i:number)=>[0xd1d2d0,0xd4d6d3,0xd6d7d5,0xd1d4d2,0xd6d6d4][i%5]
function blackBox({outline:b,middle:m,close:d}:Kit){
  // Guessed setback from the service wing and Sun Yat-Sen slip road.
  // The 2023 extension isn't a separate polygon in the dated PBF.
  const p:Point=[295.25,98.4],q:Point=[296.41,154.62],r:Point=[306.53,154.45],s:Point=[305.19,98.52]
  b.prism([p,q,r,s],.035,13.32,0x948779)
  b.wall(s,r,7.6,10.87,.36,0xbbbebd,'alloy')
  b.wall(p,s,7.62,10.04,1.17,glass,'glass')
  m.wall(p,s,12.72,.24,1.42,steel,'alloy')
  for(let i=0;i<8;i++){
    const v=split(p,s,i/7)
    m.box(v[0],7.6,v[1]-.65,.078,10.29,.155,steel,'alloy')
  }
  for(let i=0;i<6;i++){
    m.wall(p,s,2.72+i*1.94,.105,1.43,steel,'alloy')
    d.wall(p,s,2.86+i*1.94,.05,1.45,silver,'alloy')
  }
  for(const y of [6.44,8.83])for(const [lo,hi] of [[.09,.41],[.68,.9]]){
    const a=split(s,r,lo),c=split(s,r,hi)
    m.wall(a,c,y,.27,.11,glass,'glass',-.225)
  }
  // Modular outer panel joints, parapet rail, loading plinth and corrected end glazing.
  for(let i=1;i<16;i++)m.wall(s,r,2.17+.67*i,.018,.035,0x8a8f91,'alloy',-.19)
  for(let k=0;k<=28;k++){
    const v=split(s,r,k/28)
    m.box(v[0]+.187,7.59,v[1],.031,10.89,.021,0x939a9d,'alloy')
    m.box(v[0]-.49,13.82,v[1],.044,1.01,.038,steel,'alloy')
  }
  for(const y of [13.65,13.97,14.27])m.wall(s,r,y,.045,.03,steel,'alloy',.489)
  m.wall(s,r,2.05,.19,.59,0x8e8d87,'alloy')
  m.wall(s,r,.29,.58,.24,0x777165)
  for(const t of [.15,.28,.76,.84]){
    const a=split(s,r,t),c=split(s,r,t+.044)
    m.wall(a,c,1.1,1.81,.23,0x504c44,'alloy',-.04)
    for(let k=0;k<8;k++)d.wall(a,c,.45+.18*k,.049,.16,0x817a6d,'alloy',-.17)
  }
  b.block(300.95,126.53,10.36,56.29,13.33,.023)
}

export function theatre(kit:Kit,ring:Point[]){
  const {outline:b,middle:m,close:d}=kit
  const rear=ring.slice(0,7).concat([[251.84,157.75],ring[23]])
  b.prism(rear,.01,15.21,stone)
  b.block(265.9,124.73,56.38,57.15,15.2,-.028)
  b.block(239.64,136.09,11.26,23.51,15.2,.169)
  b.prism([[250.41,103.81],[285.44,104.46],[286.01,145.47],[250.24,145.47]],15.2,19.32,0xaf9e80)
  b.box(280.85,22.4,122.74,12.7,6.4,31.12,0xb9aa8f)
  b.box(280.85,25.69,122.74,13.1,.23,31.46,white,'alloy')
  for(const y of [21.85,23.68]){
    m.box(287.21,y,122.62,.145,.31,18.58,glass,'glass')
    for(let i=0;i<13;i++)d.box(287.32,y,113.8+i*1.49,.112,.314,.078,0x837765,'alloy')
  }
  for(const y of [19.99,20.76,21.55,22.33,23.08,23.95,24.76,25.47])
    m.box(287.216,y,122.7,.035,.018,31.03,0x8a7763)
  for(let i=0;i<17;i++)m.box(287.216,22.35,107.28+i*1.931,.034,6.34,.017,0x978d7b)
  for(const y of [4.13,8.07,12.23])m.box(287.94,y,161.12,16.55,.32,.32,0x746d5a)
  const a=ring[23],c=ring[0]
  b.wall(a,c,11.44,7.47,.5,0xb9aa91)
  for(const slot of [5.4,9.78,12.62]){
    b.wall(split(a,c,.19),split(a,c,.83),slot,.49,.055,glass,'glass',-.283)
    m.wall(split(a,c,.19),split(a,c,.83),slot-.31,.097,.63,metallic(2),'alloy')
  }
  for(let j=0;j<19;j++)d.wall(a,c,.72+j*.78,.021,.05,0x8c7c64,'stone',-.256)
  const front=ring[0],end=ring[1]
  b.wall(front,end,9.63,10.11,1.71,glass,'glass',-.41)
  for(let i=0;i<=16;i++){
    const loc=split(front,end,i/16)
    m.box(loc[0],9.65,loc[1]-1.31,.108,10.27,.19,steel,'alloy')
  }
  for(let i=0;i<=6;i++){
    m.wall(front,end,4.51+i*1.71,.096,.19,steel,'alloy',-1.33)
    if(i%2===1)d.wall(front,end,4.57+i*1.71,.045,.18,silver,'alloy',-1.47)
  }
  // The eastern approach fans out into a recessed glazed vestibule.
  const gate=ring.slice(6,12).concat([[273.52,188.1]])
  b.prism(gate,.01,6.15,glass,'glass');b.prism(gate,6.16,6.67,metallic(1),'alloy')
  b.block(287.21,179.96,21.6,10.26,6.59)
  for(let i=6;i<11;i++){
    const p=ring[i],q=ring[i+1]
    m.beam(dot(p,1.3),dot(q,1.3),.12,.09,steel)
    m.beam(dot(p,4.53),dot(q,4.53),.12,.09,steel)
    m.box(p[0],3.06,p[1],.24,6.12,.24,steel,'alloy')
  }
  drum(kit,ring);wing(kit);blackBox(kit)
}
