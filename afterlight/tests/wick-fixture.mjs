import {readFile} from 'node:fs/promises'
import {Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../src/actors/lead.ts'
import {baseLook} from '../src/actors/appearance.ts'

export async function natural(look=baseLook){
 const loader=new GLTFLoader()
 loader.register(()=>({name:'geometryTest',loadTexture:()=>Promise.resolve(new Texture())}))
 const read=async name=>{
   const b=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url))
   return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 }
 const lead=await read('long'),cuts=await read('cuts')
 return fitLead(lead.scene,cuts.scenes,look,'natural')
}
export const hit={kind:'kick',id:7,toHero:false,x:0,y:0,z:0,dx:0,dz:-1,amount:22,down:false,bodyHook:false,offhand:false}
export function chest(actor,x=.04,y=-.02){
 return actor.joints.chest.getWorldPosition(new Vector3()).add(new Vector3(x,y,.155))
}

// Independent, orthographic phone-scale proxy. Rasterize the output triangles
// and bilinearly filter the actual DataTexture. No game camera, occluders,
// postprocessing or GPU timing are implied by these coverage measurements.
export function covered(mark,ppm=125,yaw=0,ss=8){
 const {geometry:g,material}=mark.mesh
 const {position:p,color:c,uv}=g.attributes
 const {data,width,height}=material.map.image
 const [x,y,z]=mark.stats.point,cs=Math.cos(yaw),sn=Math.sin(yaw)
 const N=32*ss,alpha=new Float32Array(N*N),red=new Float32Array(N*N)
 const point=i=>[(p.getX(i)-x)*cs-(p.getZ(i)-z)*sn,p.getY(i)-y].map(n=>N*.5+n*ppm*ss)
 for(let i=0;i<g.drawRange.count;i+=3){
   const [x0,y0]=point(i),[x1,y1]=point(i+1),[x2,y2]=point(i+2)
   const det=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
   if(det<1e-6)continue
   for(let j=Math.max(0,Math.floor(Math.min(y0,y1,y2)));j<Math.min(N,Math.ceil(Math.max(y0,y1,y2)));j++){
     for(let k=Math.max(0,Math.floor(Math.min(x0,x1,x2)));k<Math.min(N,Math.ceil(Math.max(x0,x1,x2)));k++){
       const a=((x1-k-.5)*(y2-j-.5)-(y1-j-.5)*(x2-k-.5))/det
       const b=((x2-k-.5)*(y0-j-.5)-(y2-j-.5)*(x0-k-.5))/det
       const w=1-a-b
       if(a<0||b<0||w<0)continue
       const u=(a*uv.getX(i)+b*uv.getX(i+1)+w*uv.getX(i+2))*width-.5
       const v=(a*uv.getY(i)+b*uv.getY(i+1)+w*uv.getY(i+2))*height-.5
       const iu=Math.floor(u),iv=Math.floor(v),tx=u-iu,ty=v-iv
       const px=(ch,dx,dy)=>data[(Math.max(0,Math.min(height-1,iv+dy))*width+Math.max(0,Math.min(width-1,iu+dx)))*4+ch]
       const channel=ch=>((px(ch,0,0)*(1-tx)+px(ch,1,0)*tx)*(1-ty)+(px(ch,0,1)*(1-tx)+px(ch,1,1)*tx)*ty)/255
       const opacity=channel(3)*c.getW(i)
       const q=j*N+k
       if(opacity>alpha[q]){alpha[q]=opacity;red[q]=channel(0)*c.getX(i)}
     }
   }
 }
 let area=0,energy=0,low=0,high=0
 for(let j=0;j<N*N;j++){
   area+=alpha[j];energy+=alpha[j]*red[j]
   if(alpha[j]<.35)continue
   const h=(Math.floor(j/N)+.5-N*.5)/ss
   low=Math.min(low,h);high=Math.max(high,h)
 }
 return {area:area/(ss*ss),energy:energy/(ss*ss),low,high}
}
