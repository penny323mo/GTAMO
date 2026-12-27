import {DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,
  type BufferGeometry,type MeshStandardMaterial} from 'three'
import {random,tau} from './furnish-form.ts'

// One repeating relief for the hedge and trees. It is built in linear colour
// and has fully opaque texels. Its silhouette and shadows come from geometry.
const n=256
let pixels:Uint8Array|undefined
function leafLitter(){
 const data=new Uint8Array(n*n*4),rng=random(7957)
 for(let k=0;k<data.length;k+=4){
   const d=24+rng()*37
   data[k]=d*.79;data[k+1]=d;data[k+2]=d*.66;data[k+3]=255
 }
 // Overlapping, tapered leaves. A cluster shares a stem, tint and direction.
 for(let i=0;i<1854;i++){
   const x=rng()*n,y=rng()*n,phase=rng()*tau
   const light=74+112*rng()+23*Math.sin(tau*x/64+Math.sin(tau*y/32))
   for(let j=0;j<3;j++){
     const angle=phase+(j-1)*(1+rng()*.66)
     const c=Math.cos(angle),s=Math.sin(angle)
     const len=2.6+4.5*rng(),radius=Math.ceil(len+1),w=len*(.28+.32*rng())
     const tint=light*(.81+rng()*.53)
     const u=Math.round(x+c*len),v=Math.round(y+s*len)
     for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){
       const along=(a*c+b*s)/len,across=(b*c-a*s)/w
       const fall=1-along*along-Math.abs(across)
       if(fall<=0)continue
       const k=(((v+b)&255)*n+((u+a)&255))*4
       const l=tint*(.81+fall*.26+along*.105+(across>0?.14:0))
       data[k]=Math.min(255,l*(.91+.05*along))
       data[k+1]=Math.min(255,l)
       data[k+2]=Math.min(255,l*.83)
     }
   }
 }
 return data
}

export function coatGarden(geometry:BufferGeometry,material:MeshStandardMaterial){
 const p=geometry.attributes.position,ink=geometry.attributes.color
 const coords=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i++){
   const x=p.getX(i)+490,y=p.getY(i),z=p.getZ(i)-256
   const tree=y>4,period=tree?3.72:2.12
   coords[2*i]=(x+.22*z-.33*y)/period
   coords[2*i+1]=(z+.87*y+.13*x)/period
   const gain=tree?2.31:1.25
   ink.setXYZ(i,ink.getX(i)*gain,ink.getY(i)*gain,ink.getZ(i)*gain)
 }
 geometry.setAttribute('uv',new Float32BufferAttribute(coords,2))
 const tile=new DataTexture(pixels??=leafLitter(),n,n)
 tile.name='Sun Yat-Sen · small leaf relief'
 tile.wrapS=tile.wrapT=RepeatWrapping
 tile.magFilter=LinearFilter;tile.minFilter=LinearMipmapLinearFilter
 tile.generateMipmaps=true;tile.anisotropy=4;tile.needsUpdate=true
 material.map=material.bumpMap=tile
 material.bumpScale=.011
}
