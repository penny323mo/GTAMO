import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SRGBColorSpace} from 'three'
import {rand} from '../render/geometry.ts'

/** Salt-speckled mineral grain in world space. Both colour and relief use the same field. */
export function mineral(){
  const size=256,bytes=new Uint8Array(size*size*4),r=rand(25611)
  const fields=[4,8,16,32].map(n=>({n,values:Array.from({length:n*n},()=>r()-.5)}))
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let v=220+(r()-.5)*33
    for(const {n,values} of fields){
      const a=x*n/size,b=y*n/size,i=Math.floor(a),j=Math.floor(b),u=a-i,t=b-j
      const pick=(i:number,j:number)=>values[(i%n)+(j%n)*n]
      v+=((1-t)*(pick(i,j)*(1-u)+pick(i+1,j)*u)+t*(pick(i,j+1)*(1-u)+pick(i+1,j+1)*u))*16
    }
    const l=(x+size*y)*4
    if(r()<.061)v*=.81
    const channel=Math.min(255,Math.max(0,v))
    bytes[l]=channel;bytes[l+1]=channel*.992;bytes[l+2]=channel*.983;bytes[l+3]=255
  }
  const t=new DataTexture(bytes,size,size)
  t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter
  t.colorSpace=SRGBColorSpace;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}
