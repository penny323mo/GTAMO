import {DataTexture,DoubleSide,LinearFilter,LinearMipmapLinearFilter,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace} from 'three'
import {random} from './furnish-form.ts'

export function tileMap(pixels:Uint8Array,n:number,w:number,d:number){
 const t=new DataTexture(pixels,n,n)
 t.wrapS=t.wrapT=RepeatWrapping
 t.repeat.set(1/w,1/d)
 t.colorSpace=SRGBColorSpace;t.generateMipmaps=true
 t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter
 t.anisotropy=4;t.needsUpdate=true
 return t
}
// Paired 105 mm squares turn into a single 210 mm brick in alternating
// directions. IDs wrap at the tile boundary, including cut perimeter bricks.
export function herringbone(){
 const n=256,pixels=new Uint8Array(n*n*4),rng=random(417921691)
 const clay=Array.from({length:256},()=>[(rng()-.52)*42,(rng()-.5)*24])
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const col=i>>4,row=j>>4,g=(row-col+16)&3
   const u=(i&15)+(g===3?16:0),v=(j&15)+(g===2?16:0)
   const edge=g===0||g===3?Math.min(u,31-u,v,15-v):Math.min(u,15-u,v,31-v)
   const o=4*(j*n+i),id=((col-(g===3?1:0)+16)&15)+16*((row-(g===2?1:0)+16)&15)
   const [light,hue]=clay[id]
   const k=light+24*(rng()-.5)+(edge===1?9:0),joint=edge===0
   pixels[o]=joint?107+k*.22:196+k+hue
   pixels[o+1]=joint?99+k*.22:166+k
   pixels[o+2]=joint?84+k*.22:130+k-hue*.49
   pixels[o+3]=255
 }
 const t=tileMap(pixels,n,1.68,1.68)
 t.rotation=Math.PI/4
 return new MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.013,vertexColors:true,roughness:.86,side:DoubleSide})
}

export function insetAggregate(){
 const n=128,pixels=new Uint8Array(n*n*4),rng=random(2487)
 for(let i=0;i<n*n;i++){
   const s=96+(rng()-.5)*34+(rng()<.028?24:0)
   pixels[4*i]=s+4;pixels[4*i+1]=s;pixels[4*i+2]=s-4;pixels[4*i+3]=255
 }
 const t=tileMap(pixels,n,1.34,1.34)
 return new MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.006,vertexColors:true,side:DoubleSide,roughness:.86})
}
