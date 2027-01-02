/** Houses of the old town on pillars over the pavement, drawn after looking at
 * open photographs of San Ma Lo. No photograph is embedded. */
import {CanvasTexture,BufferGeometry,DoubleSide,Float32BufferAttribute,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace} from 'three'
import type {Batch,BuildingCollider,Detail} from './architecture.ts'
import {arcadeLevel} from '../world/arcade-floor.ts'
import {billSize,billTint} from './wall-bills.ts'

type Point=[number,number]
/** From the face of the pillars to the shops. */
export const arcadeRoom=3
const beam=4.25
function area(r:readonly Point[]){let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j]![0]*r[i]![1]-r[i]![0]*r[j]![1];return Math.abs(s/2)}
/** The part of a ring with x·nx+z·nz below a limit, or above it. */
function part(ring:readonly Point[],nx:number,nz:number,limit:number,below:boolean){
  const out:Point[]=[],k=below?1:-1
  for(let i=0;i<ring.length;i++){
    const a=ring[i]!,b=ring[(i+1)%ring.length]!,da=k*(a[0]*nx+a[1]*nz-limit),db=k*(b[0]*nx+b[1]*nz-limit)
    if(da<=0)out.push(a)
    if(da<0&&db>0||da>0&&db<0){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
  }
  return out
}
export type SetBack={ring:Point[];fronts:number[];paving:{points:Point[];u:number;v:number;at:number;back:number}[]}
/** What is left of a house at street level once the pavement runs beneath its front walls. */
export function setBack(ring:Point[],fronts:readonly number[]):SetBack|undefined{
  let left=ring;const used:number[]=[],paving:SetBack['paving']=[]
  for(const i of fronts){
    const a=ring[i]!,b=ring[(i+1)%ring.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,at=a[0]*nx+a[1]*nz
    // A wing that stands further out would be cut off too.
    if(ring.some(p=>p[0]*nx+p[1]*nz>at+.9))continue
    const rest=part(left,nx,nz,at-arcadeRoom,true)
    if(rest.length<3||area(rest)<area(ring)*.42)continue
    paving.push({points:part(ring,nx,nz,at-arcadeRoom-.05,false),u:nz,v:-nx,at,back:at-arcadeRoom})
    left=rest;used.push(i)
  }
  return used.length?{ring:left.filter((p,i)=>{const q=left[(i+1)%left.length]!;return Math.hypot(p[0]-q[0],p[1]-q[1])>.01}),fronts:used,paving}:undefined
}
type Front={x:number;z:number;yaw:number;width:number;seed:number;top:number}
const rail=0x2c5a48
const mixed=(n:number)=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);return (n^(n>>>15))>>>0}
/** What years of shoulders, trolleys and paste leave on a pillar: knocked edges showing the render,
 * bills on the two sides walkers see, a house number and a conduit up the back. Frame: the front. */
function worn(f:Front,b:Batch,x:number,pw:number,i:number){
  const n=mixed(f.seed+i*97),render=0xa79f90
  for(let k=0;k<5;k++){
    const q=mixed(n+k*31),side=q&1?1:-1,y=1.12+(q>>>3&63)/63*(k<3?.5:1.7),tall=.018+(q>>>9&15)/15*.05,wide=.009+(q>>>13&7)*.002
    b.box(x+side*(pw/2-wide/2+.002),y,-.01-wide/2+.003,wide,tall,wide,render);b.box(x+side*(pw/2-wide*.3+.0025),y+tall*.42,-.01-wide*.3+.0035,wide*.6,tall*.5,wide*.6,render)
  }
  b.box(x-pw*.3,2.05,-.565,.028,2.1,.03,0x8c8f88,'drum')
  if(n%3===0){b.box(x,2.5,-.004,.19,.13,.012,0x1f4a86);b.box(x,2.5,.0025,.165,.105,.002,0xe9e6da)}
  // Seen on the way along the pavement: the flanks, each from its own side.
  for(const side of [-1,1]){
    const q=mixed(n+side*53+7),m=q%4
    if(!m)continue
    b.place({...b.point(x+side*pw/2,-.28),yaw:f.yaw+side*Math.PI/2})
    for(let k=0;k<m;k++){const z=mixed(q+k*17),[w,h]=billSize(.3+(z&3)*.025);b.box(((z>>>4&15)/15-.5)*.16,1.3+k*.37+(z>>>8&7)*.012,.005+k*.002,w,h,.002,billTint(z>>>11),'bill',((z>>>16&15)/15-.5)*.08)}
    b.place(f)
  }
}
/** Pillars, the beam over them, green railings and the lamps behind. */
export function emitArcadeRow(f:Front,b:Batch,detail:Detail,wall:number,trim:number,colliders?:BuildingCollider[]){
  b.place(f)
  const w=f.width,n=Math.max(1,Math.round((w-.5)/4.3)),pw=w<5.4?.42:.52,base=[0x6f6a62,0x46584e,0x8b8478,0x5b4a42][(f.seed>>>3)%4]!
  const at=(i:number)=>(w-pw-.02)*(i/n-.5)
  for(let i=0;i<=n;i++){
    const x=at(i)
    colliders?.push({kind:'column',...b.point(x,-.28),width:pw,depth:.54,yaw:f.yaw,seed:f.seed})
    b.box(x,beam/2,-.28,pw,beam,.54,wall)
    if(detail===2)continue
    b.box(x,.5,-.28,pw+.08,1,.62,base);b.box(x,1.03,-.28,pw+.12,.07,.66,trim)
    b.box(x,3.5,-.28,pw+.1,.09,.64,trim);b.box(x,3.72,-.28,pw+.18,.14,.72,trim)
    if(!detail)worn(f,b,x,pw,i)
  }
  b.box(0,4.02,-.27,w,.5,.46,wall)
  b.box(0,beam+.02,.06,w+.01,.16,.3,trim)
  if(detail===2)return
  const soft=f.seed%3===0
  for(let i=0;i<n;i++){
    const l=at(i)+pw/2,r=at(i+1)-pw/2,mid=(l+r)/2,gap=r-l
    // Rounded shoulders make a shallow arch out of a straight beam.
    if(soft)for(const s of [-1,1])for(let k=0;k<(detail?1:3);k++)b.box(mid+s*(gap/2-.1-k*.16),3.72-.1+k*.045,-.27,.18+k*.02,.28-k*.09,.4,wall)
    b.box(mid,4.19,-1.6,Math.min(1.2,gap*.5),.05,.13,0xfff2d8,'warm')
    if((f.seed>>>(i+4))%5<3&&gap>2.2){
      for(const y of [.42,.98])b.box(mid,y+arcadeLevel,-.18,gap,.045,.045,rail,'iron')
      for(let k=0,m=Math.max(1,Math.round(gap/1.5));k<=m;k++)b.box(l+gap*k/m+(k?k===m?-.05:0:.05),.56+arcadeLevel,-.18,.07,1.06,.07,rail,'iron')
    }
  }
}
/** Mouldings and a small gable on the parapet, in place of pipes and cages. */
export function emitCrown(f:Front,b:Batch,detail:Detail,wall:number,trim:number){
  if(detail===2)return
  b.place(f);const w=f.width,t=f.top,style=(f.seed>>>6)%4
  b.box(0,t-.5,.16,w+.02,.14,.46,trim);b.box(0,t-.12,.24,w+.06,.18,.6,trim)
  if(detail===0)for(let i=0,m=Math.max(2,Math.round(w/.7));i<m;i++)b.box((i+.5-m/2)*w/m,t-.3,.2,.14,.2,.36,trim)
  if(style===0){b.box(0,t+.5,.02,w*.44,.7,.24,wall);b.box(0,t+.9,.05,w*.48,.12,.34,trim);b.box(0,t+1.1,.02,w*.2,.3,.24,wall);b.box(0,t+1.28,.04,w*.23,.09,.3,trim)}
  else if(style===1)for(let i=0,m=Math.max(3,Math.round(w/.42));i<m;i++)b.box((i+.5-m/2)*(w-.3)/m,t+.38,.06,.14,.5,.14,trim)
  if(style===1)b.box(0,t+.68,.06,w,.12,.24,trim)
  if(style===2)for(const s of [-1,0,1])b.box(s*(w/2-.2),t+.45,.03,.34,.72+(s?0:.35),.3,wall)
  if(style!==3)for(const s of [-1,1])b.box(s*(w/2-.17),t+.5,.06,.3,.8,.3,trim)
}
let sheet:{map:CanvasTexture;users:number}|undefined
/** White and black limestone setts, with a star in every third metre. */
function setts(){
  const n=1024,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d')!
  let s=77;const r=()=>{s=Math.imul(s^(s>>>15),0x2c1b3c6d);s=Math.imul(s^(s>>>12),0x297a2d39);s^=s>>>15;return (s>>>0)/4294967296}
  g.fillStyle='#8d877b';g.fillRect(0,0,n,n)
  const m=62,q=n/m
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){
    const x=(i+.5)/m,y=(j+.5)/m,dx=x-.5,dy=y-.46,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx)
    const star=d<.07+.15*Math.abs(Math.cos(a*2.5+.785))**2.2,ring=Math.abs(d-.31)<.012,band=Math.abs(y-.07)<.024||Math.abs(y-.93)<.024
    const dark=star||ring||band,v=dark?42+r()*26:188+r()*44
    g.fillStyle='rgb('+Math.round(v+(dark?2:4))+','+Math.round(v)+','+Math.round(v-(dark?0:12))+')'
    g.save();g.translate((i+.5)*q,(j+.5)*q);g.rotate((r()-.5)*.5);const k=q*(.76+r()*.16),h=q*(.76+r()*.16);g.fillRect(-k/2+(r()-.5)*2,-h/2+(r()-.5)*2,k,h);g.restore()
  }
  for(let k=0;k<60;k++){g.fillStyle='rgba(50,44,36,'+(.02+r()*.05)+')';g.beginPath();g.arc(r()*n,r()*n,10+r()*50,0,7);g.fill()}
  const t=new CanvasTexture(c);t.name='Calçada setts';t.wrapS=t.wrapT=RepeatWrapping;t.colorSpace=SRGBColorSpace;t.anisotropy=8;t.minFilter=LinearMipmapLinearFilter
  return t
}
export function pavingMesh(list:SetBack['paving'],triangulate:(ring:Point[])=>number[][]){
  if(!list.length||typeof document==='undefined')return
  const at:number[]=[],uv:number[]=[],index:number[]=[]
  for(const p of list){
    const first=at.length/3,nx=-p.v,nz=p.u
    for(const [x,z] of p.points){at.push(x,arcadeLevel,z);uv.push((x*p.u+z*p.v)/arcadeRoom,(x*nx+z*nz-p.back)/arcadeRoom)}
    for(const [a,b,c] of triangulate(p.points)){
      const A=p.points[a!]!,B=p.points[b!]!,C=p.points[c!]!,up=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])<0
      index.push(first+a!,first+(up?b!:c!),first+(up?c!:b!))
    }
  }
  sheet??={map:setts(),users:0};sheet.users++
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(at,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere()
  const m=new MeshStandardMaterial({map:sheet.map,roughness:.82,metalness:0,side:DoubleSide}),mesh=new Mesh(g,m);mesh.name='Calçada under the arcades';mesh.receiveShadow=true
  const done=()=>{m.removeEventListener('dispose',done);if(sheet&&!--sheet.users){sheet.map.dispose();sheet=undefined}}
  m.addEventListener('dispose',done)
  return mesh
}
