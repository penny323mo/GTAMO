import type {Point} from '../world/types.ts'
import type {Form,Kit,Vertex} from './east-geometry.ts'

// OSM paths 1029642990 and 770372401. The elevated path is scenery only.
// Ground-level collision remains below the superstructure on Avenida Dr. Sun Yat-Sen.
const silver=0xc6c6bd,stone=0xbcae95,rail=0x637073
function link({outline:b,middle:m,close:d}:Kit){
  const start:Point=[180.45,204.61],end:Point=[163.89,299.49]
  const at=(t:number,w:number):Point=>[start[0]+(end[0]-start[0])*t+.98511*w,start[1]+(end[1]-start[1])*t+.17194*w]
  b.wall(start,end,6.57,.91,3.67,0x93958f,'alloy')
  for(const side of [-1,1]){
    const a=at(0,side*1.7),c=at(1,side*1.7)
    b.wall(a,c,7.04,.21,.28,0x656a69,'alloy')
    b.wall(a,c,9.34,.27,.25,silver,'alloy')
    for(const y of [7.47,7.76,8.04])m.wall(a,c,y,.048,.07,rail,'alloy')
    for(let k=0;k<24;k++){
      const p=at(k/24,side*1.7),q=at((k+1)/24,side*1.7)
      m.box(p[0],8.17,p[1],.165,2.44,.155,silver,'alloy',-1.744)
      m.beam([p[0],k%2?9.18:7.13,p[1]],[q[0],k%2?7.13:9.18,q[1]],.171,.174,silver)
      d.box(p[0],8.15,p[1],.245,.24,.24,0x646967,'alloy')
    }
  }
  // No pier inside the road. This is deliberately independent of the simulated paths.
  for(const t of [.04,.67,.91]){
    const [x,z]=at(t,0)
    b.box(x,3.08,z,2.45,6.17,1.42,stone,'stone',-.173)
    m.box(x,5.87,z,3.24,.5,1.67,0xa59986,'stone',-.173)
    b.block(x,z,2.45,1.42,6.17,-.173)
  }
}
function portico(m:Form,d:Form){
  const a:Point=[189.55,159.73],c:Point=[211.38,163.51]
  for(const k of [-2.04,2.04]){
    m.wall(a,c,3.57,.135,.11,rail,'alloy',k)
    for(let i=0;i<6;i++){
      const x=a[0]+1.2+i*3.886-.171*k,z=a[1]+.208+i*.6728+.985*k
      m.box(x,1.76,z,.132,3.52,.132,rail,'alloy')
      m.box(x,.092,z,.285,.178,.285,0x777265)
      m.block(x,z,.18,.18,3.52)
    }
  }
  for(let i=0;i<79;i++){
    const t=i/78,x=a[0]+21.83*t,z=a[1]+3.78*t
    m.box(x,3.71,z,.181,.134,4.68,0x5f6666,'alloy',-.1714)
    if(i%12===4)d.box(x,3.63,z,.17,.055,1.32,0xf1dda9,'lit',-.1714)
  }
}
export function piazza(kit:Kit){
  const {outline:b,middle:m,close:d}=kit
  link(kit);portico(m,d);forecourt(m,d);galleryEdge(m,d)
  // Dark metal between the two approaches. Tree positions and the
  // division of fence panels are approximate.
  for(const [u,v] of [[102.34,144.48],[162.64,204.54]]){
    const z=(u+v)/2,count=18
    for(const y of [.19,.93,1.04])m.box(157.91,y,z,.046,.047,v-u,0x4c5e57,'alloy')
    for(let i=0;i<=count;i++){
      const centre=u+(v-u)*i/count
      m.box(157.91,.54,centre,.074,1.08,.074,0x3e5450,'alloy')
      d.box(157.91,1.085,centre,.104,.056,.115,0x778576,'alloy')
      if(i<count)for(let k=1;k<=8;k++)d.insetBar(157.91,centre+(v-u)*k/(count*9),.19,.93,.026,.027,0x4d6159)
    }
    m.block(157.91,z,.08,v-u,1.08)
  }
  // Blocks of stone follow the public plaza and leave the north/south footway open.
  const paving:Point[]=[[189.36,92.31],[234.28,92.31],[227.04,133.76],[219.26,139.83],
    [211.38,149.41],[209.27,161.69],[209.55,170.64],[189.52,170.57]]
  m.prism(paving,-.071,-.002,0xb9ac9a)
  for(let i=0;i<23;i++){
    const z=94.2+3.29*i,len=z<134?43-.15*(z-94):z<149?35-(z-134):19
    d.box(189.7+len*.5,-.0008,z,len,.002,.035,0x7f786e)
  }
  // A shallow intermittently filled basin, OSM way 468000707, and the south water wall.
  const pool:Point[]=[[194.79,171.04],[208.41,171.13],[219.49,198.16],[237.1,213.53],[194.72,214.02]]
  m.prism(pool,-.065,-.008,0x526967,'glass')
  for(let i=0;i<pool.length;i++){
    const a=pool[i],c=pool[(i+1)%pool.length]
    m.wall(a,c,.026,.078,.33,0xaea28f)
    d.wall(a,c,.069,.008,.088,0x726959,'alloy')
  }
  for(let i=0;i<14;i++)d.box(195.57+1.14*i,-.001,188.72,.038,.003,34.61,0x839997,'glass')
  b.box(204.55,1.11,213.86,18.18,2.22,.45,0x7f8075)
  b.block(204.55,213.86,18.18,.45,2.22)
  m.box(204.54,1.06,213.587,17.75,2,.104,0x627d7e,'glass')
  for(let i=0;i<22;i++)d.box(196.04+i*.806,1.045,213.53,.045,2.05,.04,0x95aba7,'glass')
  d.box(204.55,2.26,213.76,18.23,.087,.58,silver,'alloy')
}

// Continuation beyond the northern boundary of road-profile. Existing pavement
// ends at z -17.2. Outside that footprint the walker uses elevation zero.
export function returnPavers({middle:m,close:d}:Kit){
  const left=132.86,right=133.86,top=-17.205,end=-37.61
  m.box((left+right)/2,-.044,(top+end)/2,right-left,.08,top-end,0xad9371)
  const colours=[0xc0a278,0xb29770,0xbba17d,0xbc9c76,0xb9986e]
  for(let row=0;row<103;row++){
    const pitch=(top-end)/103,z=top-(row+.5)*pitch
    for(let col=0;col<5;col++){
      const w=(right-left-.14)/5
      d.inlay(left+(col+.5)*w,0,z,w-.006,pitch-.007,colours[(row*17+col*3+row*col)%5])
    }
  }
  for(let i=0;i<21;i++){
    m.box(right-.068,-.028,top-(i+.5)*(top-end)/21,.136,.06,(top-end)/21-.008,i%2?0x999184:0xa09a8e)
  }
  // Inset drainage replaces a strip of paving only. No extra pole or narrowing of the footway.
  const x=133.598,z=-20.47
  d.box(x,.002,z,.315,.004,.595,0x343637,'alloy')
  for(let i=0;i<12;i++)d.box(x,.005,z-.267+i*.048,.305,.004,.016,rail,'alloy')
  for(const sign of [-1,1])d.box(x+sign*.142,.005,z,.022,.004,.589,0x636c6a,'alloy')
}

// OSM 1012327622 is the whole recreation ground. The generic park material
// runs beneath the passages here. Keep separate the two actual grass beds
// 805212877 and 805212878 and the real east-side motor access. Joint widths
// and tile colours are estimates. Surface heights follow Avenue and Rapier.
function forecourt(m:Form,d:Form){
  const pale=0xb8ac97,edge=0x84796b
  m.prism([[158.33,95.57],[167.93,95.57],[167.93,213.49],[158.81,213.49]],-.052,-.006,pale)
  m.prism([[153.4,145.06],[158.68,145.06],[158.75,161.43],[155.29,161.43],[154.63,156.39]],
    -.047,-.009,0xb6a88e)
  m.prism([[166.14,148.01],[189.52,148.01],[189.53,158.16],[166.14,158.16]],-.038,-.003,0xab9b83)
  m.prism([[141.73,95.67],[158.92,95.66],[158.98,104.22],[141.92,104.25]],-.052,-.011,0xb6a993)
  // Continue the colonnade beneath the theatre. Preserve a separate water edge.
  m.prism([[207.64,145],[223.83,145],[223.26,171.02],[207.64,171.02]],-.059,-.005,0xbaad9b)
  for(const [x,w] of [[158.86,.16],[160.89,.12],[165.91,.24]]){
    d.inlay(x,-.002,154.52,w,116.72,edge)
  }
  for(const z of [150.21,150.53,155.69,156.01]){
    d.inlay(172.07,.0006,z,34.69,.12,edge)
  }
  for(let i=0;i<30;i++)d.inlay(171.86,-.001,148.42+.319*i,33.34,.012,0x8f836e)
  for(let i=0;i<28;i++)d.inlay(155.47+i*1.23,.001,153.12,.014,9.53,0x807664)
  for(let i=0;i<88;i++){
    const z=96.21+1.33*i
    if(z>148&&z<158.2)continue
    d.inlay(162.91,-.0021,z,8.17,.021,0x928574)
  }
  for(let i=0;i<17;i++)d.inlay(150.28,-.0072,96.1+.461*i,16.85,.021,0x948673)
  // Separately edged planting with an open approach at the measured cross path.
  for(const [a,c] of [[102.18,144.61],[162.55,204.66]]){
    const z=(a+c)*.5
    m.box(156.79,-.025,z,2.1,.045,c-a,0x465535)
    for(const x of [155.72,157.86])m.box(x,.037,z,.115,.114,c-a,0x908674)
    for(const k of [a,c])m.box(156.79,.038,k,2.22,.11,.11,0x9a8e7d)
    for(let i=0;i<28;i++){
      const t=a+(i+.5)*(c-a)/28
      d.inlay(156.8,.0002,t,1.97,(c-a)/28-.009,i%3?0x58613a:0x545f3a)
    }
  }
}

// OSM 805212877 and 805212878 are the actual grass boundaries. Keep the
// existing park surface visible. This is a low, traversable stone edging.
function galleryEdge(m:Form,d:Form){
  const beds:Point[][]=[
    [[142.27,104.51],[159.07,104.49],[159.1,111.86],[146.53,111.87],[146.66,140.63],[146.1,142.77],
      [144.62,144.78],[142.47,146.19]],
    [[150.1,161.61],[149.88,191.94],[149.42,193.82],[148.38,195.64],[147.12,196.16],
      [145.69,196.02],[144.2,195.28],[143.47,193.79],[143.04,192.27],[143.19,165.04],
      [143.5,163.53],[143.99,161.95],[144.58,160.85],[146.12,159.99],[148.28,159.83]],
  ]
  for(const ring of beds)for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length]
    m.wall(a,b,.018,.093,.144,i%2?0xa59782:0xa59d8c)
    d.wall(a,b,.066,.008,.091,0xc1b6a0)
  }
  // Plain, folded fabric and a small cleat, without artwork or branding.
  // The official photograph establishes the rows, not exact flag dimensions.
  const row=[119.4,125.8,132.2,173.2,179.6,186,192.4,198.8],x=162.45
  row.forEach((z,i)=>{
    const y=i<3?11.82:12.52
    m.box(x,y*.5,z,.083,y,.083,0xc0c1c0,'alloy')
    m.box(x,.147,z,.319,.295,.32,0x897d68)
    m.box(x,.46,z,.142,.348,.142,0x86827b,'alloy')
    d.box(x,y+.033,z,.13,.102,.13,0xb9aa84,'alloy',.38)
    d.box(x-.061,1.19,z,.056,.173,.053,0x667074,'alloy')
    m.block(x,z,.214,.214,y)
    if(i===0||i===1)return
    const cloth=(t:number,v:number):Vertex=>[
      x-.018-.4*t+.112*Math.sin(11*t+i*.19+v*.6),
      y-.33-v*1.03-t*t*.57-.101*Math.sin(t*5+v*.51),
      z-.011+(.97+i*.047)*t+.093*Math.sin(t*4+v*.11)]
    for(let j=0;j<8;j++){
      const a=j/8,b=(j+1)/8,colour=i===2?0xe8e6dd:j===7?0xc9b679:i%2?0x605371:0xafb6a0
      m.fabric(cloth(a,0),cloth(b,0),cloth(b,1),cloth(a,1),colour)
    }
  })
}
