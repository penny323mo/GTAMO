import {turf} from '../render/weathering.ts'
/** Irregular hand-set calçada. UVs are expressed in local metres on all park footways. */
import {
 BufferGeometry,DataTexture,DoubleSide,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,
 MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,
} from 'three'
import type {Point} from '../world/types.ts'
import {random} from './furnish-form.ts'

export function groundUV(g:BufferGeometry){
 const p=g.attributes.position,uv=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i++){
   uv[i*2]=p.getX(i)
   uv[i*2+1]=p.getZ(i)
 }
 g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 return g
}
function map(n:number,size:number,pixels:Uint8Array){
 const texture=new DataTexture(pixels,n,n)
 texture.wrapS=texture.wrapT=RepeatWrapping;texture.repeat.set(1/size,1/size)
 texture.generateMipmaps=true;texture.colorSpace=SRGBColorSpace
 texture.minFilter=LinearMipmapLinearFilter;texture.magFilter=LinearFilter
 texture.anisotropy=4;texture.needsUpdate=true
 return texture
}
export function calcada(){
 const n=512,m=32,pixels=new Uint8Array(n*n*4),rng=random(402108665)
 const v=Array.from({length:m*m},()=>({
   a:.5+(rng()-.5)*.62,b:.5+(rng()-.5)*.57,tone:rng(),grey:rng(),w:rng(),
 }))
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=(i+.5)*m/n,s=(j+.5)*m/n+.21*Math.cos(6*Math.PI*i/n)
   const x=Math.floor(u),y=Math.floor(s)
   let d=4,e=4,site=0
   for(let r=y-1;r<=y+1;r++)for(let c=x-1;c<=x+1;c++){
     const k=(c&(m-1))+m*(r&(m-1)),p=v[k]
     const a=(c+p.a-u)**2+(r+p.b-s)**2
     if(a<d){e=d;d=a;site=k}
     else e=Math.min(e,a)
   }
   const {tone,grey,w}=v[site],k=(j*n+i)*4
   const grit=(rng()-.5)*22,joint=Math.min(1,(Math.sqrt(e)-Math.sqrt(d))*15+.08*rng())
   const chip=rng()<.021?22:0
   const stone=(tone<.043?100+tone*132:177+tone*64)+(w-.5)*10-chip
   const l=113+(stone-113)*joint+grit
   pixels[k]=Math.min(255,l+3);pixels[k+1]=Math.min(255,l+grey*4)
   pixels[k+2]=Math.min(255,l-8-grey*7);pixels[k+3]=255
 }
 const tiles=map(n,2.624,pixels)
 tiles.name='Pedra miúda · pale limestone'
 return new MeshStandardMaterial({vertexColors:true,map:tiles,bumpMap:tiles,bumpScale:.012,roughness:.894,side:DoubleSide})
}
/** Independent UV transform for local contact shade, independent of the repeating grass grain. */
export type Patch={sites:{x:number;z:number;size:number}[];palms:Point[];ground:Point[]}
export function lawnTile(){
 const size=256,bits=new Uint8Array(size*size*4),rng=random(805212878)
 const mask=new Uint8Array(size*size)
 // Five tileable octaves run once at loading. The same local texture covers both garden sections.
 for(let n=4;n<=64;n*=2){
   const grid=Uint8Array.from({length:n*n},()=>rng()*49)
   const value=(x:number,z:number)=>grid[(z&(n-1))*n+(x&(n-1))]
   for(let j=0;j<size;j++)for(let i=0;i<size;i++){
     const x=i*n/size,z=j*n/size,u=x|0,v=z|0,a=x-u,b=z-v
     mask[j*size+i]+=(value(u,v)*(1-a)+value(u+1,v)*a)*(1-b)+(value(u,v+1)*(1-a)+value(u+1,v+1)*a)*b
   }
 }
 for(let i=0;i<size*size;i++){
   const k=4*i,l=mask[i]-113+(rng()-.5)*56,dry=rng()<.086?28:0
   bits[k]=85+l*.51+dry;bits[k+1]=112+l*.62+dry*.54
   bits[k+2]=45+l*.29+dry*.47;bits[k+3]=255
 }
 for(let i=0;i<3700;i++){
   const x=Math.floor(rng()*size),z=Math.floor(rng()*size),step=rng()<.5?1:-1,sign=rng()<.61?1:-1
   for(let j=0;j<4;j++){
     const k=4*(((x+Math.round(j*.56)*step)&255)+size*((z+j)&255))
     for(let c=0;c<3;c++)bits[k+c]=Math.max(0,Math.min(255,bits[k+c]+sign*(30-5*j)))
   }
 }
 const green=map(size,3.7,bits)
 green.name='Jardim · mottled blades'
 return green
}
export function lawnMaterial(planting:Patch){
 const green=lawnTile()
 const w=192,h=896,pixels=new Uint8Array(w*h*4).fill(255)
 function shade(x:number,z:number,r:number,opacity:number){
   const cx=(x+220)*w/70,cy=(z+150)*h/380,rx=r*w/70,ry=r*h/380
   for(let j=Math.max(0,Math.floor(cy-ry));j<Math.min(h,cy+ry);j++){
     for(let i=Math.max(0,Math.floor(cx-rx));i<Math.min(w,cx+rx);i++){
       const f=Math.max(0,1-((i+.5-cx)/rx)**2-((j+.5-cy)/ry)**2),k=(j*w+i)*4
       pixels[k]=Math.min(pixels[k],255*(1-f*f*opacity))
     }
   }
 }
 for(const {x,z,size:r} of planting.sites){shade(x,z,3.68*r,.48);shade(x,z,1.24*r,.923)}
 for(const [x,z] of planting.palms)shade(x,z,1.58,.852)
 for(const [x,z] of planting.ground)shade(x,z,1.01,.863)
 const shadeMap=new DataTexture(pixels,w,h)
 shadeMap.offset.set(220/70,150/380);shadeMap.repeat.set(1/70,1/380)
 shadeMap.generateMipmaps=true;shadeMap.minFilter=LinearMipmapLinearFilter;shadeMap.magFilter=LinearFilter
 shadeMap.name='Jardim · roots and canopy';shadeMap.needsUpdate=true
 return turf(new MeshStandardMaterial({vertexColors:true,map:green,bumpMap:green,bumpScale:.025,
    aoMap:shadeMap,aoMapIntensity:1,side:DoubleSide,roughness:1}))
}
export function lagoon(){
 const n=256,pixels=new Uint8Array(n*n*4),rng=random(692801651)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=Math.PI*2*i/n,v=Math.PI*2*j/n
   const a=Math.sin(11*u+v*2)+.52*Math.sin(21*v+Math.cos(u*7)*2.14)+.23*Math.cos(26*u+53*v)
   const height=Math.cos(16*v+a*1.5)+Math.sin(8*u+17*v+Math.sin(13*u))+rng()*.48
   const k=(j*n+i)*4
   const glow=Math.max(0,height+.4)**2*3.31
   pixels[k]=74+glow+height*3;pixels[k+1]=110+glow+height*4;pixels[k+2]=48+glow+height*2;pixels[k+3]=255
 }
 const ripple=map(n,6.6,pixels)
 ripple.name='Jardim · wind ripples'
 return new MeshStandardMaterial({color:0xadd78a,vertexColors:true,map:ripple,bumpMap:ripple,bumpScale:.039,roughness:.324,metalness:.16,
    side:DoubleSide,envMapIntensity:.61})
}
