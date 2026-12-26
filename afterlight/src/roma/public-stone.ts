import {
  DataTexture,DoubleSide,LinearFilter,LinearMipmapLinearFilter,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace
} from 'three'
import {Form,random,tau,type V} from './furnish-form.ts'
import type {Point} from '../world/types.ts'
import {path} from './plaza-walk.ts'

/** Staggered 205 x 102 mm fired-clay pavers. The through-bands follow
 * curves in world space, independent of the joints between the bricks. */
export function brick(){
  const n=256,rgba=new Uint8Array(n*n*4),rng=random(1445982402)
  const colour=Array.from({length:128},()=>[rng()*37-16,rng()*23-14])
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const row=j>>4,x=(i+16*(row&1))%n
    const u=x&31,v=j&15,[light,hue]=colour[(x>>5)+8*row]
    const k=4*(j*n+i),g=Math.min(u,31-u,v,15-v)
    const l=light+(rng()-.5)*33+(g===1?13:0)
    const joint=g===0
    rgba[k]=joint?99+l*.4:172+l
    rgba[k+1]=joint?86+l*.3:83+l+hue
    rgba[k+2]=joint?75+l*.25:59+l+hue*.62
    rgba[k+3]=255
  }
  const t=new DataTexture(rgba,n,n)
  t.wrapS=t.wrapT=RepeatWrapping
  t.repeat.set(1/1.64,1/1.64)
  t.colorSpace=SRGBColorSpace;t.generateMipmaps=true
  t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter
  t.anisotropy=4;t.needsUpdate=true
  return new MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.014,roughness:.88,metalness:.01,side:DoubleSide})
}

/** Broad Portuguese limestone wave cut into the floor, with a fine edge. */
export function wave(f:Form,a:Point,b:Point,width:number,h:number,period=5.4,plain=0xfff5df,dark=0x534f4b){
 const u=b[0]-a[0],v=b[1]-a[1],l=Math.hypot(u,v)
 const n=Math.ceil(l/.198),edge=width/2
 const point=(i:number,s:number):V=>[a[0]+u*i/n-v*s/l,h,a[1]+v*i/n+u*s/l]
 const offsets=(i:number)=>{
   const d=.153*width*Math.sin(i/n*l*tau/period)
   return [-edge,-edge+.093,-edge+.21,d-width*.094,d+width*.094,edge-.21,edge-.093,edge]
 }
 const shades=[plain,dark,plain,dark,plain,dark,plain]
 let prev=offsets(0)
 for(let i=1;i<=n;i++){
   const off=offsets(i)
   for(let j=0;j<7;j++)f.quad(point(i-1,prev[j]),point(i-1,prev[j+1]),point(i,off[j+1]),point(i,off[j]),shades[j])
   prev=off
 }
}
export function border(f:Form,a:Point,b:Point,w:number){
 path(f,[a,b],w+.26,-.003,0x544f4a)
 path(f,[a,b],w,.0001,0xf6efdd)
}
