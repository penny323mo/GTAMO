import type {Point} from '../world/types.ts'
/** What stands on the roofs of ordinary houses: stair heads, huts under coloured
 * sheet iron, water tanks. Chosen by the number of the house alone and written the
 * same for the street nearby and for the town far off, so a skyline never changes
 * as one comes up to it. */
export interface RoofPaint{wall(a:Point,b:Point,base:number,top:number,color:number):void;cap(ring:Point[],y:number,upward:boolean,color:number):void;slope(ring:Point[],heights:number[],color:number):void}
export type RoofPlace={x:number;z:number;yaw:number;scale:number}
const decks=[0x938f88,0x8b8881,0x9a9287,0x938f88,0x748572,0x93705f,0x8d918f]
const sheets=[0x5f8296,0x6c8a74,0x93624f,0x9aa09d,0x7d8d98,0xa08a68]
const tubs=[0xb9bdbb,0x5d7f9c,0xa9aeac,0x6f8a86]
export const roofPaint=(id:number)=>decks[Math.abs(id>>1)%decks.length]!
const luck=(id:number)=>{let n=Math.abs(id)%2147483647||7;return ()=>(n=n*48271%2147483647)/2147483647}
const inside=(x:number,z:number,ring:readonly Point[])=>{let on=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i]!,b=ring[j]!;if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])on=!on}return on}
const crosses=(a:Point,b:Point,p:Point,q:Point)=>{const s=(u:Point,v:Point,w:Point)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);return s(a,b,p)*s(a,b,q)<0&&s(p,q,a)*s(p,q,b)<0}
const block=(x:number,z:number,w:number,d:number,yaw:number):Point[]=>{const c=Math.cos(yaw),s=Math.sin(yaw);return [[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]].map(([u,v])=>[x+u!*c+v!*s,z-u!*s+v!*c])}
/** Whether a ring lies wholly on the roof. */
const fits=(box:Point[],roof:readonly Point[])=>box.every(p=>inside(p[0],p[1],roof))&&!box.some((a,i)=>roof.some((p,j)=>crosses(a,box[(i+1)%4]!,p,roof[(j+1)%roof.length]!)))
const sides=(out:RoofPaint,r:Point[],base:number,tops:readonly number[],color:number)=>r.forEach((a,i)=>{const b=r[(i+1)%4]!,k=(i+1)%4;out.wall(a,b,base,Math.min(tops[i]!,tops[k]!),color)})
/** The low wall round a roof. Its inner side cannot be seen from streets far away. */
function rim(out:RoofPaint,roof:Point[],y:number,h:number,color:number,far:boolean){
  for(let i=0;i<roof.length;i++){const a=roof[i]!,b=roof[(i+1)%roof.length]!;if(Math.hypot(b[0]-a[0],b[1]-a[1])<.3)continue;out.wall(a,b,y,y+h,color);if(!far)out.wall(b,a,y,y+h,0x9b978d)}
}
/** A low or middling house. `taken` tells where a taller part of the house stands. */
export function roofscape(out:RoofPaint,roof:Point[],y:number,id:number,tall:number,huts:boolean,wall:number,taken:(x:number,z:number)=>boolean,far=false){
  if(tall<6)return
  const r=luck(id);let yaw=0,longest=0,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  roof.forEach((a,i)=>{const b=roof[(i+1)%roof.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>longest){longest=l;yaw=Math.atan2(a[1]-b[1],b[0]-a[0])}x0=Math.min(x0,a[0]);x1=Math.max(x1,a[0]);z0=Math.min(z0,a[1]);z1=Math.max(z1,a[1])})
  rim(out,roof,y,.55+.35*r(),wall,far)
  const size=(x1-x0)*(z1-z0),done:{x:number;z:number;r:number}[]=[]
  const place=(w:number,d:number):[Point[],number,number]|undefined=>{for(let n=0;n<14;n++){
    const x=x0+(x1-x0)*r(),z=z0+(z1-z0)*r(),box=block(x,z,w+.5,d+.5,yaw),q=Math.hypot(w,d)/2
    if(taken(x,z)||done.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+q)||!fits(box,roof))continue
    done.push({x,z,r:q});return [block(x,z,w,d,yaw),x,z]
  }}
  const head=place(2.6,3.4)
  if(head){const h=y+2.5;sides(out,head[0],y,[h,h,h,h],0xbdb3a2);out.cap(block(head[1],head[2],3,3.8,yaw),h+.02,true,0xa5a198)}
  if(huts&&tall<42){const n=Math.min(4,Math.floor(size/110+r()*1.6))
    for(let i=0;i<n;i++){const w=3+3.4*r(),d=2.8+1.8*r(),at=place(w,d),h=y+2+.5*r(),paint=sheets[Math.floor(r()*sheets.length)]!,side=r()<.5?sheets[Math.floor(r()*sheets.length)]!:0xb4aa98
      if(!at)continue
      sides(out,at[0],y,[h,h,h,h],side);out.slope(block(at[1],at[2],w+.5,d+.6,yaw),[h+.6,h,h,h+.6],paint)}}
  const t=size>60?1+Math.floor(r()*2.4):1
  for(let i=0;i<t;i++){const at=place(1.5,1.5);if(!at)continue;const h=y+1.9,q=block(at[1],at[2],1.35,1.35,yaw+.4*r()),c=tubs[Math.floor(r()*tubs.length)]!;sides(out,q,y+.3,[h,h,h,h],c);out.cap(q,h,true,0xc4c7c4)}
}
export type Head={core:Point[];tank?:Point[];/** Metres from the roof to the top of the core, and of everything. */tall:number;total:number;plain:boolean}
/** Lift machines and the big water tank over the core of a tower: the step in the skyline that a
 * plain box lacks. One or two blocks in the middle of the roof, where the plan has room for them.
 * The surveyed height of a tower is that of its highest point, so the roof itself lies lower. */
export function towerHead(roof:Point[],id:number):Head|undefined{
  const r=luck(id^0x5bd1);let yaw=0,longest=0,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  roof.forEach((a,i)=>{const b=roof[(i+1)%roof.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>longest){longest=l;yaw=Math.atan2(a[1]-b[1],b[0]-a[0])}x0=Math.min(x0,a[0]);x1=Math.max(x1,a[0]);z0=Math.min(z0,a[1]);z1=Math.max(z1,a[1])})
  const x=(x0+x1)/2,z=(z0+z1)/2,c=Math.cos(yaw),s=Math.sin(yaw),us=roof.map(p=>(p[0]-x)*c-(p[1]-z)*s),vs=roof.map(p=>(p[0]-x)*s+(p[1]-z)*c)
  const wide=Math.max(...us)-Math.min(...us),deep=Math.max(...vs)-Math.min(...vs),share=.4+.2*r(),tall=3.4+1.8*r()
  for(const k of [1,.8,.62,.46,.32]){
    const w=Math.min(26,wide*share*k),d=Math.min(14,deep*.62*k)
    if(w<3||d<3)return
    if(!fits(block(x,z,w+1,d+1,yaw),roof))continue
    const side=(r()<.5?-1:1)*w*.2,more=1.6+1.2*r(),two=r()<.75,plain=r()<.5
    return {core:block(x,z,w,d,yaw),tall,total:two?tall+more:tall,plain,...(two?{tank:block(x+side*c,z-side*s,w*.42,d*.6,yaw)}:{})}
  }
}
export function raiseHead(out:RoofPaint,h:Head,deck:number,wall:number){
  const mid=deck+h.tall,top=deck+h.total
  sides(out,h.core,deck,[mid,mid,mid,mid],wall);out.cap(h.core,mid,true,0xa09b91)
  if(h.tank){sides(out,h.tank,mid,[top,top,top,top],h.plain?0xb9b4a8:wall);out.cap(h.tank,top,true,0xa09b91)}
}
/** The plant of a high block seen from afar: the same places as the full one. */
export function farPlant(out:RoofPaint,roof:Point[],deck:number,top:number,id:number,p:RoofPlace){
  rim(out,roof,deck,.74,0xb0ac9f,true)
  const s=p.scale,c=Math.cos(p.yaw),n=Math.sin(p.yaw),put=(u:number,v:number,w:number,d:number,a:number,b:number,color:number,lid:number)=>{const q=block(p.x+u*s*c+v*s*n,p.z-u*s*n+v*s*c,w*s,d*s,p.yaw);sides(out,q,a,[b,b,b,b],color);out.cap(q,b,true,lid)}
  put(-1.43,.31,4.3,4.9,deck,top,0xc2b5a0,0xaaa698)
  for(const k of [-1,1])put(2.32,1.48*k,1.9,1.9,deck+.2,deck+1.6,[0x8babb0,0xaabdb5,0x84a1b7][Math.abs(id)%3]!,0xb8c0be)
}
