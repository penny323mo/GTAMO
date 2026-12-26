import type {Cuts} from './xian-tower.ts'
import {terrazzo} from './xian-floor.ts'
import {locate,type Batch,type Edge} from './sightline-kit.ts'

const cream=0xc5c2b5,dark=0x263032,steel=0x8b908c,gold=0xad8649
const stone=[0x758681,0x819089,0x888e84,0x717f7b,0x778884,0x768681]

// A small raised, purpose-drawn sans serif office name, not a photographed logo.
// Horizontal local coordinates read left to right when viewed from the street.
const letters:Record<string,string[]>={
  G:['404 104 003 001 100 400 402 202'],
  O:['104 304 403 401 300 100 001 003 104'],
  L:['004 000 400'],D:['004 000 300 401 403 304 004'],
  E:['404 004 000 400','002 302'],N:['000 004 400 404'],
  R:['000 004 304 403 302 002','202 400'],A:['000 104 304 400','001 401'],
  C:['404 104 003 001 100 400'],T:['004 404','204 200'],
}
function raised(d:Batch,f:Edge,centre:number){
  const title='GOLDEN DRAGON CENTRE'
  const at=(u:number,v:number):[number,number,number]=>{
    const [x,z]=locate(f,u,-3.927)
    return [x,4.128+v*.098,z]
  }
  for(let k=0;k<title.length;k++){
    const x0=centre+(k-title.length/2)*.374
    for(const stroke of letters[title[k]]??[]){
      const p=stroke.split(' ').map(a=>at(x0+.063*Number(a[0]),Number(a[2])))
      for(let j=1;j<p.length;j++)d.beam(p[j-1],p[j],.035,0xe5c77b,'aurum')
    }
  }
}
function lobby(m:Batch,d:Batch,f:Edge,mid:number){
  // A visible vestibule behind the glazing. Its interior fit-out is an
  // independent design. Physics still stops at the closed exterior doors.
  m.panel(f,mid,2.13,-7.61,11.6,4.26,.33,0x65675f,'reveal')
  m.panel(f,mid,-.054,-5.89,11.62,.111,3.76,0xa8a596)
  m.panel(f,mid,3.75,-5.89,11.62,.19,3.75,0xc1bbad)
  m.panel(f,mid,1.226,-7.38,9.95,2.47,.127,0x735b44,'bronze')
  m.panel(f,mid,1.154,-6.055,4.14,.093,.991,0xccc0a4)
  m.panel(f,mid,.552,-6.179,3.97,1.105,.746,0x50483c)
  m.panel(f,mid,.875,-5.795,3.91,.043,.031,0xe9c381,'lit')
  for(let i=0;i<32;i++){
    d.panel(f,mid-4.78+.308*i,1.263,-7.274,.096,2.526,.106,0x917a58,'bronze')
    if(i<22)d.panel(f,mid-1.853+.176*i,.506,-5.784,.073,.711,.062,0xab8a65,'bronze')
  }
  for(const side of [-1,1]){
    m.panel(f,mid+side*5.61,2.1,-5.8,.21,4.2,3.7,0x898779)
    m.panel(f,mid+side*3.29,2.586,-7.32,3.27,.068,.101,0xffd08c,'lit')
    d.panel(f,mid+side*2.41,3.629,-5.84,3.54,.072,.162,0xffcf8f,'lit')
    for(const a of [1.34,3.94]){
      d.panel(f,mid+side*a,3.624,-6.868,.244,.103,.236,0xe4c384,'lit')
      d.panel(f,mid+side*a,.006,-5.82,.026,.005,3.39,0x7b786e)
    }
  }
  m.panel(f,mid,4.227,-4.139,11.78,1.04,.368,gold,'bronze')
  m.panel(f,mid,3.733,-4.013,11.91,.073,.26,0xceb47b,'aurum')
  m.panel(f,mid,4.75,-4.018,11.86,.063,.212,0xd2ae71,'aurum')
  m.panel(f,mid,4.64,-4.002,11.82,.036,.153,0x81613b,'bronze')
  raised(d,f,mid)
  // A freestanding wayfinding display within the vestibule, out of the
  // pedestrian path. Original enamel motifs, no reproduced advertising.
  const signAt=mid-4.53
  d.panel(f,signAt,.088,-4.816,1.335,.18,.71,0x414744,'alloy')
  d.panel(f,signAt,1.6,-4.816,1.245,2.879,.139,0x333a3a,'alloy')
  d.panel(f,signAt,1.607,-4.729,1.121,2.517,.037,0xb76d23,'bronze')
  d.panel(f,signAt,2.707,-4.701,1.122,.294,.027,0xffdb98,'lit')
  d.panel(f,signAt,.686,-4.701,1.122,.614,.027,0x2e6a66,'alloy')
  for(let k=0;k<4;k++){
    const a=signAt-.364+k*.242
    d.panel(f,a,1.181,-4.676,.144,.371+k*.151,.037,0xf2c577,'aurum')
    d.panel(f,a,2.719,-4.663,.133,.067,.061,0x464c4a,'alloy')
  }
  for(let i=0;i<3;i++)d.panel(f,signAt-i*.033,2.34-i*.107,-4.689,.811-.067*i,.039,.038,0xffe5b9,'lit')
  m.panel(f,mid,3.918,-3.948,11.54,.139,.113,0x4d4331,'bronze')
  m.panel(f,mid,5.634,-4.031,11.218,1.323,.094,0x283533,'reveal')
  for(let i=0;i<12;i++)d.panel(f,mid-5.493+i*.999,5.64,-3.953,.072,1.379,.113,0x8b8778,'alloy')
  for(const sign of [-1,1]){
    m.panel(f,mid+sign*5.67,1.94,-4.17,.435,3.84,.571,0xbab3a2)
    m.panel(f,mid+sign*5.67,.136,-4.13,.469,.272,.647,0x6c6d69)
    d.panel(f,mid+sign*5.67,2.19,-3.864,.245,.188,.037,0xccac77,'aurum')
    for(let k=0;k<4;k++){
      const u=mid+sign*(.657+k*1.324)
      m.panel(f,u,1.79,-4.138,1.276,3.52,.085,k<2?0x96abae:0x82979a,'shop')
      d.panel(f,u,1.076,-4.07,1.291,.113,.029,0x99a9a8,'alloy')
      d.panel(f,u,3.532,-4.07,1.28,.086,.033,steel,'alloy')
      d.panel(f,u,.133,-4.051,1.292,.163,.057,0x596363,'alloy')
      const jamb=u+sign*.647
      m.panel(f,jamb,1.777,-4.062,.058,3.57,.12,steel,'alloy')
    }
    for(const u of [mid+sign*.155,mid+sign*2.47]){
      d.panel(f,u,1.38,-3.96,.041,1.255,.046,0xceccbf,'alloy')
      for(const y of [.795,1.97])d.panel(f,u,y,-4.014,.047,.046,.139,0xaeafa9,'alloy')
    }
    for(const u of [mid+sign*4.16,mid+sign*1.31]){
      d.panel(f,u,3.32,-4.042,1.032,.047,.029,0xffdd9b,'lit')
    }
  }
  m.panel(f,mid,1.79,-4.066,.041,3.58,.127,steel,'alloy')
  m.panel(f,mid,3.619,-4.058,10.72,.162,.195,0x414c4b,'alloy')
  m.panel(f,mid,.003,-3.43,4.96,.012,1.18,0x363e3d)
  for(let i=0;i<11;i++)d.panel(f,mid,.011,-3.944+i*.094,4.94,.004,.013,0x5a5a53,'reveal')
}

function column(m:Batch,d:Batch,f:Edge,a:number){
  const pos=-.57
  m.panel(f,a,3.28,pos,.94,6.58,.964,cream)
  m.panel(f,a,.736,pos,1.035,1.475,1.027,dark,'reveal')
  m.panel(f,a,1.497,pos,1.064,.104,1.038,steel,'alloy')
  m.panel(f,a,6.384,pos,1.071,.248,1.059,0xb9b4a5)
  m.wall(f,a,pos,1.047,1.034,6.61)
  for(const y of [2.39,3.31,4.23,5.15,6.07]){
    d.panel(f,a,y,-.079,.94,.015,.023,0x918f83)
    for(const n of [-1,1])d.panel(f,a+n*.47,y,pos,.014,.014,.976,0xa49d90)
  }
}
function promenade({body:b,medium:m,close:d}:Cuts,f:Edge,n:number){
  const stride=(f.l-1.22)/n
  b.panel(f,f.l*.5,6.607,-2.22,f.l,.204,4.58,0xa4a59d)
  m.panel(f,f.l*.5,6.521,-2.38,f.l-.16,.081,4.19,0xb9b8ac)
  m.panel(f,f.l*.5,5.538,-4.26,f.l-5,1.93,.37,cream)
  m.panel(f,f.l*.5,-.047,-2.27,f.l,.063,4.67,0x928978)
  m.panel(f,f.l*.5,-.042,1.478,f.l,.059,2.956,0xaa8d67)
  for(let i=0;i<=n;i++){
    const a=.61+i*stride
    if(i<n)column(m,d,f,a)
    if(i===n)break
    for(let j=0;j<3;j++){
      const at=a+stride*(j+.5)/3
      d.panel(f,at,6.474,-2.43,.187,.021,.176,0xb49a71,'bronze')
      d.panel(f,at,6.454,-2.43,.117,.026,.109,0xffe0ac,'lit')
    }
    for(let j=0;j<6;j++)d.panel(f,a+j*stride/6,6.463,-2.37,.012,.012,3.99,0x908980)
    d.panel(f,a,0,-2.25,.042,.007,4.49,0x817b6e)
  }
}
function retail({medium:m,close:d}:Cuts,f:Edge,lo:number,hi:number,n:number){
  const pitch=(hi-lo)/n
  for(let i=0;i<n;i++){
    const u=lo+pitch*(i+.5)
    m.panel(f,u,2.327,-4.34,pitch-.01,4.62,.34,0xb7b1a5)
    m.panel(f,u,2.028,-4.101,pitch-.37,3.83,.178,i%3?0x31484e:0x374b4f,'window')
    m.panel(f,u,4.12,-4.08,pitch-.26,.29,.218,0x51574e,'alloy')
    m.panel(f,u,.174,-4.067,pitch-.192,.315,.238,0x606761)
    d.panel(f,u,1.109,-3.997,pitch-.35,.052,.076,0x7e8581,'alloy')
    d.panel(f,u,3.532,-3.988,pitch-.48,.066,.077,0xcfbb8e,'lit')
    for(let j=0;j<=3;j++)d.panel(f,u+(j/3-.5)*(pitch-.39),2.021,-3.984,.062,3.74,.098,0x56615e,'alloy')
    d.panel(f,u,5.61,-4.053,pitch-.438,1.194,.146,0x344445,'reveal')
    for(let j=1;j<6;j++)d.panel(f,u+(j/6-.5)*(pitch-.39),5.61,-3.944,.056,1.194,.108,0x717b74,'alloy')
  }
}
export function arcade(kit:Cuts,faces:Edge[]){
  const {body:b,medium:m,close:d}=kit,[front,north,back,south]=faces
  const half=front.l/2,w=north.l,mid=28.89
  // The street is on the +X side. Recess the ground floor from three façades,
  // leave the east colonnade uninterrupted and share no volume with Zhu Kuan.
  b.panel(front,half,3.278,-(w+8.04)/2,front.l-8.49,6.556,w-8.08,0x6c736f)
  b.wall(front,half,-(w+4.09)/2,front.l-8.19,w-4.09,6.56)
  b.wall(front,half,-w/2,front.l,w,84.84,6.56)
  b.panel(front,half,9.901,-w/2,front.l,6.767,w-.068,0x6a807e)
  for(const [k,f] of faces.entries()){
    b.panel(f,f.l*.5,8.693,.008,f.l,4.183,.171,0x657a75,'window')
    b.panel(f,f.l*.5,12.027,-.028,f.l,2.51,.108,0x3b595e,'window')
    m.panel(f,f.l*.5,6.663,.103,f.l+.158,.184,.247,0xb6b5a4,'alloy')
    m.panel(f,f.l*.5,10.75,.091,f.l+.097,.107,.212,0xb1af9b,'alloy')
    m.panel(f,f.l*.5,11.98,.082,f.l,.144,.235,0x7f9798,'alloy')
    const n=k%2?18:24
    for(let j=0;j<n;j++){
      const u=(j+.5)*f.l/n
      m.panel(f,u,8.694,.111,f.l/n-.025,3.905,.039,stone[(j+k*3)%stone.length])
      d.panel(f,u,8.74,.145,f.l/n,.042,.057,0xb3ac96,'alloy')
      m.panel(f,u,12.014,.117,.063,2.39,.097,0x64767a,'alloy')
    }
  }
  promenade(kit,front,7);promenade(kit,north,5);promenade(kit,south,5)
  column(m,d,back,.61)
  terrazzo(kit,faces)
  lobby(m,d,front,mid)
  retail(kit,front,4.12,mid-5.84,4)
  retail(kit,front,mid+5.84,front.l-4.12,3)
  retail(kit,north,4.15,north.l-.23,7)
  retail(kit,south,.12,south.l-4.12,7)
  for(const f of [front,north,south]){
    // Frieze returns and recessed vertical joints around the stone lintel.
    for(let j=1;j<f.l/2.6;j++)d.panel(f,j*2.6,6.569,.187,.061,.074,.088,0x7b7c72,'alloy')
  }
}
