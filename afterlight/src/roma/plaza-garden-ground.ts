/** Original paving study. Local metres, © OpenStreetMap contributors, ODbL 1.0.
 * See design/alameda-connection.md for observed access and survey limits. */
import {DataTexture,LinearMipmapLinearFilter} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import type {Point} from '../world/types.ts'
import {Form,type V} from './furnish-form.ts'
import {plazaWays} from './plaza-data.ts'
import type {Patch} from './plaza-stone.ts'

const [cx,cz]=plazaWays[405596066][1]
const [junction]=plazaWays[1124601587]
const [corner]=plazaWays[405596067]
// Westward arrival from 1124745026 and its two flanking walks. Local returns
// stop under the stone apron so a raised border never cuts across an entrance.
export const brickRuns:Point[][]=[
 [[-164.53,36.384],junction,[cx+9.21,cz]],
 plazaWays[1124601587],
 plazaWays[405596062].slice(plazaWays[405596062].findIndex(([x,z])=>x===corner[0]&&z===corner[1])),
]
for(const id of [405596066,405596067])for(const p of [plazaWays[id][0],plazaWays[id][2]]){
 const dx=p[0]-cx,dz=p[1]-cz,k=12.08/Math.hypot(dx,dz)
 brickRuns.push([p,[cx+dx*k,cz+dz*k]])
}

function strip(f:Form,a:Point,b:Point,w:number,h:number,c:number){
 const dx=b[0]-a[0],dz=b[1]-a[1],q=w*.5/Math.hypot(dx,dz)
 const p=([x,z]:Point,s:number):V=>[x+s*dz*q,h,z-s*dx*q]
 f.quad(p(a,-1),p(b,-1),p(b,1),p(a,1),c)
}

function court(f:Form){
 // A light octagonal apron meeting the four dissimilar pergola entrances.
 const ring:Point[]=[]
 for(const [x,z] of [[-8.57,-10.04],[8.57,-10.04],[10.04,-8.57],[10.04,8.57],
   [8.57,10.04],[-8.57,10.04],[-10.04,8.57],[-10.04,-8.57]])ring.push([cx+x,cz+z])
 const core=f.vertex([cx,.008,cz],0xf9edd9)
 const v=ring.map(([x,z])=>f.vertex([x,.008,z],0xe6dcca))
 const dark=0x58554f
 for(let i=0;i<8;i++){
  const j=(i+1)%8
  f.tri(core,v[j],v[i])
  strip(f,ring[i],ring[j],.135,.0091,dark)
 }
 // Black basalt inlays surround each field of small limestone setts.
 for(const k of [-7.08,-2.36,2.36,7.08]){
  strip(f,[cx+k,cz-9.99],[cx+k,cz+9.99],.213,.0101,dark)
  strip(f,[cx-9.99,cz+k],[cx+9.99,cz+k],.213,.0106,dark)
 }
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const x=cx+i*4.72,z=cz+j*4.72,a=(i+j)%2?1.268:1.87
  const diamond:Point[]=[[x+a,z],[x,z+a],[x-a,z],[x,z-a]]
  for(let k=0;k<4;k++)strip(f,diamond[k],diamond[(k+1)%4],.163,.011,dark)
  if((i+j)%2){
   for(const d of [-1,1]){
    strip(f,[x+d*1.52,z-1.52],[x+d*1.52,z+1.52],.146,.0113,dark)
    strip(f,[x-1.52,z+d*1.52],[x+1.52,z+d*1.52],.146,.0117,dark)
   }
  }
 }
 // The diagonal portal in the walk-through has an alternating stone border.
 for(const sign of [-1,1])for(const invert of [false,true]){
  const p=(a:number,b:number):V=>[cx+(invert?b*sign:a),.012,cz+(invert?a:b*sign)]
  for(let i=-10;i<10;i++){
   const a=i*.76,b=a+.76
   f.tri(f.vertex(p(a,8.52),dark),f.vertex(p(b,8.52),dark),f.vertex(p((a+b)/2,8.957),dark))
  }
 }
}

export function gardenPaving(f:Form){
 // Do not lay stone over the road, the ramp heads or the DDA route.
 strip(f,[-157.86,-37.81],[-157.59,44.02],3.65,-.0011,0xeadac6)
 strip(f,[-154.91,36.38],[-167.4,36.39],3.64,.0017,0xf0e1cd)
 strip(f,[-159.23,34.77],[-159.23,37.99],.088,.0044,0x4a7790)
 strip(f,[-164.81,35.14],[-164.81,37.63],.164,.0084,0xe5b575)
 for(const r of brickRuns){
  for(let j=1;j<r.length;j++)strip(f,r[j-1],r[j],2.52,.0022,0xe1b87c)
 }
 // Pale buffer to the opposite-side axial path, under the court edge.
 strip(f,[cx,cz],[-216.91,36.36],2.36,-.0031,0xe8dec9)
 court(f)
}

export function gardenShade(patch:Patch,solids:Obstacle[]){
 // Single fixed local occlusion map. UVs are in metres and clamp to clear
 // white outside this garden, including the four bridge decks.
 const width=512,height=512,x0=-212,z0=-45,sx=width/64,sz=height/108
 const bytes=new Uint8Array(width*height*4).fill(255)
 const paint=(x:number,z:number,rx:number,rz:number,density:number)=>{
  const u=(x-x0)*sx,v=(z-z0)*sz,a=rx*sx,b=rz*sz
  for(let j=Math.max(1,Math.floor(v-b));j<Math.min(height-1,v+b);j++){
   for(let i=Math.max(1,Math.floor(u-a));i<Math.min(width-1,u+a);i++){
    const d=Math.max(0,1-((i+.5-u)/a)**2-((j+.5-v)/b)**2)
    const k=4*(j*width+i)
    bytes[k]=Math.min(bytes[k],Math.round(255*(1-density*d*d)))
   }
  }
 }
 for(const {x,z,size} of patch.sites){
  if(x< -208||z< -40||z>58)continue
  paint(x,z,4.98*size,4.26*size,.52);paint(x,z,1.42*size,1.32*size,.86)
 }
 for(const {x,z,width:w,depth:d} of solids){
  if(x< -208||x> -154.8||z< -40||z>58||w>9||d>9)continue
  paint(x,z,w*.65+.47,d*.65+.42,.76)
 }
 for(const sign of [-1,1])for(const side of [-1,1])paint(cx+sign*6.91,cz+side*6.91,5.18,4.87,.52)
 const map=new DataTexture(bytes,width,height)
 map.name='Jardim · arcade and tree contact';map.repeat.set(1/64,1/108);map.offset.set(-x0/64,-z0/108)
 map.generateMipmaps=true;map.minFilter=LinearMipmapLinearFilter;map.needsUpdate=true
 return map
}
