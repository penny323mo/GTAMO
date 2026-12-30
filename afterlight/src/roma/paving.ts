/** Original Rua de Roma paving study. See design/roma-paving.md for evidence and scope. */
import {
  DataTexture,LinearFilter,LinearMipmapLinearFilter,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,
} from 'three'

const size=512,cells=16,pitch=.1,span=cells*pitch*Math.SQRT2
const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const byte=(v:number)=>Math.max(0,Math.min(255,Math.round(v)))
function random(n:number){
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}
function texture(name:string,rgba:Uint8Array,n:number,width:number){
  const map=new DataTexture(rgba,n,n)
  map.name='roma.paving.'+name
  map.wrapS=map.wrapT=RepeatWrapping
  map.repeat.set(1/width,1/width)
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

/** Add one smoothly interpolated, tileable octave with a power-of-two lattice. */
function variation(field:Float32Array,n:number,step:number,amplitude:number,salt:number){
  const count=n/step,mask=count-1
  const grid=Float32Array.from({length:count*count},(_,i)=>amplitude*(random(salt+i)-.5))
  for(let y=0;y<n;y++){
    const b=Math.floor(y/step),t=(y+.5)/step-b,v=t*t*(3-2*t)
    const j=b*count,j1=((b+1)&mask)*count
    for(let x=0;x<n;x++){
      const a=Math.floor(x/step),q=(x+.5)/step-a,u=q*q*(3-2*q),a1=(a+1)&mask
      const top=grid[j+a]*(1-u)+grid[j+a1]*u
      const bottom=grid[j1+a]*(1-u)+grid[j1+a1]*u
      field[y*n+x]+=top+(bottom-top)*v
    }
  }
}

function weather(){
  // Long-wave variation in indirect light has an independent 13.7 m period.
  const n=128,dirt=new Float32Array(n*n),rgba=new Uint8Array(n*n*4)
  variation(dirt,n,32,65,972)
  variation(dirt,n,8,32,8131)
  variation(dirt,n,2,12,61742)
  for(let i=0;i<dirt.length;i++){
    const v=byte(222+dirt[i]),k=4*i
    rgba[k]=rgba[k+1]=rgba[k+2]=v
    rgba[k+3]=255
  }
  return texture('weather',rgba,n,13.7)
}

function stones(){
  const albedo=new Uint8Array(4*size*size),rough=new Uint8Array(albedo.length)
  const normals=new Uint8Array(albedo.length),elevation=new Float32Array(size*size)
  const grain=new Float32Array(size*size)
  variation(grain,size,64,10,57448)
  variation(grain,size,16,9,131)
  variation(grain,size,4,11,8805)
  const tileMask=cells*2-1
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,k=i*4
    // Rotate the 10 cm lattice by 45°. Pairs (0,1) bond across U,
    // pairs (3,2) across V. The shared interior edge is never grouted.
    // A sub-texel phase avoids aligning the diagonal joint tips at the wrap boundary.
    const u=(x+y+1.375)*cells/size,v=(y-x-.375)*cells/size
    const a=Math.floor(u),b=Math.floor(v),phase=(a-b)&3
    const left=phase===1?a-1:a,bottom=phase===2?b-1:b
    const across=phase<2
    const along=across?u-left:v-bottom,short=across?v-bottom:u-left
    const du=Math.min(along,2-along),dv=Math.min(short,1-short)
    // Canonical brick origins wrap across both texture boundaries, including negative V.
    const seed=((left+bottom)&tileMask)*cells*2+((left-bottom)&tileMask)
    const tone=random(seed+4121),clay=random(seed+10437),patina=random(seed+15987)
    const sand=random(i+93401),chip=random(i+45320)
    // Rounded, chipped arrises and a shallow sand-filled joint, in units of 10 cm.
    const radius=.035+patina*.019
    const p=Math.max(0,radius-du),q=Math.max(0,radius-dv)
    const edge=(p>0&&q>0?radius-Math.sqrt(p*p+q*q):Math.min(du,dv))
      -grain[i]*.00065-(chip>.982?.026:0)
    const joint=clamp((.034+patina*.008-edge)*27)
    const bevel=clamp((.073-edge)*16)
    const grit=(sand-.5)*11+(chip<.012?-20:chip>.969?8:0)
    const sediment=Math.max(0,-grain[i]-4.7)*1.6
    const face=(tone-.5)*33+(patina-.5)*11+grain[i]+grit-sediment
    const wear=bevel*(4+patina*6)+joint*(45+13*clay)
    const value=face-wear
    albedo[k]=byte(180+value+13*(clay-.5))
    albedo[k+1]=byte(153+value+3*(clay-.5))
    albedo[k+2]=byte(119+value-15*(clay-.5)+joint*9)
    albedo[k+3]=255
    const gritRoughness=byte(211+25*(patina-.5)+grain[i]*.73+grit*.66+joint*29+bevel*6)
    rough[k]=rough[k+1]=rough[k+2]=gritRoughness
    rough[k+3]=255
    // Millimetres. The central difference below uses the same physical scale.
    elevation[i]=(.56*(tone-.5)+.013*grit+.012*grain[i])*(1-joint)-.92*bevel-2.35*joint
  }
  const stride=2*span*1000/size,mask=size-1
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=4*(y*size+x)
    const dx=(elevation[y*size+((x-1)&mask)]-elevation[y*size+((x+1)&mask)])/stride
    const dz=(elevation[((y-1)&mask)*size+x]-elevation[((y+1)&mask)*size+x])/stride
    const scale=127.5/Math.sqrt(1+dx*dx+dz*dz)
    normals[k]=byte(127.5+dx*scale)
    normals[k+1]=byte(127.5+dz*scale)
    normals[k+2]=byte(127.5+scale)
    normals[k+3]=255
  }
  const map=texture('clay',albedo,size,span)
  map.colorSpace=SRGBColorSpace
  return {map,normalMap:texture('relief',normals,size,span),roughnessMap:texture('grit',rough,size,span)}
}

/** Feed world X/Z in metres to UV0. Share one instance across the pavements it owns. */
export function brickPaving():MeshStandardMaterial{
  const maps={...stones(),aoMap:weather()}
  const material=new MeshStandardMaterial({...maps,color:0xdadadf,roughness:1,metalness:0,aoMapIntensity:.95})
  material.name='羅馬街 · 人字磚'
  const release=()=>{
    material.removeEventListener('dispose',release)
    for(const map of Object.values(maps))map.dispose()
  }
  material.addEventListener('dispose',release)
  return material
}

/** Grey concrete pavers in running bond, as laid along Avenida 24 de Junho and
 * round its bus stops. Eight courses of 25 cm over a two-metre tile. */
export function greyPavers(){
  const n=512,units=8,albedo=new Uint8Array(4*n*n),rough=new Uint8Array(4*n*n),normals=new Uint8Array(4*n*n)
  const height=new Float32Array(n*n),stain=new Float32Array(n*n),mask=n-1
  variation(stain,n,128,13,3301);variation(stain,n,32,8,711);variation(stain,n,4,8,9127)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,k=i*4,v=(y+.5)*units/n,row=Math.floor(v),u=(x+.5)*units/n+(row&1?.5:0),col=Math.floor(u)%units
    const seed=row*units+col,tone=random(seed+517),warm=random(seed+2203),grit=random(i+60013)-.5
    const du=u-Math.floor(u),dv=v-row,edge=Math.min(du,1-du,dv,1-dv)*250
    const joint=clamp((5.2-edge)/3),bevel=clamp((10-edge)/5)
    const value=136+(tone-.5)*30+stain[i]+grit*17+(grit>.478?20:grit<-.485?-24:0)-joint*52+bevel*(1-joint)*7
    albedo[k]=byte(value+3+5*(warm-.5));albedo[k+1]=byte(value);albedo[k+2]=byte(value-5-7*(warm-.5));albedo[k+3]=255
    rough[k]=255;rough[k+1]=byte(214+grit*24+joint*26);rough[k+2]=0;rough[k+3]=255
    height[i]=(tone-.5)*.5+grit*.1-joint*2.1-bevel*.5
  }
  const stride=2*2001/n
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=4*(y*n+x),dx=(height[y*n+((x-1)&mask)]-height[y*n+((x+1)&mask)])/stride,dy=(height[((y-1)&mask)*n+x]-height[((y+1)&mask)*n+x])/stride
    const scale=127.5/Math.sqrt(1+dx*dx+dy*dy)
    normals[k]=byte(127.5+dx*scale);normals[k+1]=byte(127.5+dy*scale);normals[k+2]=byte(127.5+scale);normals[k+3]=255
  }
  const color=texture('pavers',albedo,n,1),normal=texture('paver relief',normals,n,1),arm=texture('paver grit',rough,n,1)
  color.colorSpace=SRGBColorSpace
  for(const t of [color,normal,arm]){t.anisotropy=8;t.userData.sharedSurface=true}
  return {color,normal,arm}
}
