/** OSM-derived metre frames. Station s follows the road-facing sill, +out faces the approach. */
import {
 Color,DataTexture,Float32BufferAttribute,Group,LinearFilter,LinearMipmapLinearFilter,Matrix4,
 Mesh,MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,type Vector3,
} from 'three'
import type {Building} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,random} from './furnish-form.ts'
import {edges,locate,type Edge} from './sightline-kit.ts'

export type Region='m44'|'site'|'foreshore'
type Area={name:Region;x:number;z:number;reach:number}
const white=new Color(0xffffff),mist=new Color(),day=new Color(0xaac5d0),dusk=new Color(0x38394b)

export function finishSample(){
 const size=128,a=new Uint8Array(size*size*4),next=random(6179)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const base=236+18*(next()-.5)+5*Math.sin(j*.147262)+3*Math.cos((i+j)*.049087)
  const d=next()<.012?-.226:0,k=(i+j*size)*4
  a[k]=Math.round(base*(1+d));a[k+1]=a[k];a[k+2]=Math.min(255,a[k]+1);a[k+3]=255
 }
 const sample=new DataTexture(a,size,size)
 sample.name='promenade:weathered finish'
 sample.colorSpace=SRGBColorSpace
 sample.wrapS=sample.wrapT=RepeatWrapping
 sample.minFilter=LinearMipmapLinearFilter;sample.magFilter=LinearFilter
 sample.generateMipmaps=true;sample.needsUpdate=true
 return sample
}

export class Plot{
 readonly shell=new Form()
 readonly facing=new Form()
 readonly metal=new Form()
 readonly lamps=new Form()
 readonly width:number
 readonly depth:number
 readonly front:Edge
 readonly id:number
 readonly matrix:Matrix4
 private walls:Obstacle[]
 constructor(b:Building,walls:Obstacle[]){
  const aim=b.id===404194489?[-1,0]:b.id===1026990111?[0,1]:b.id===1026990112?[0,-1]:[-.788,-.616]
  const score=(f:Edge)=>f.u*aim[1]-f.v*aim[0]
  const sides=edges(b.points),front=sides.reduce((a,c)=>score(a)>score(c)?a:c)
  const [x,z]=locate(front,front.l*.5,0)
  this.width=front.l
  this.depth=Math.max(...b.points.map(([a,c])=>(a-x)*front.v-(c-z)*front.u))
  this.front=front;this.walls=walls;this.id=b.id
  this.matrix=new Matrix4().makeRotationY(front.yaw).setPosition(x,0,z)
 }
 solid(station:number,out:number,width:number,depth:number,height:number){
  const f=this.front,[x,z]=locate(f,this.width*.5+station,out)
  this.walls.push({x,z,width,depth,height,yaw:f.yaw})
 }
 bake(group:Cluster){
  for(const name of ['shell','facing','metal','lamps'] as const){
   if(this[name].empty)continue
   const g=this[name].geometry()
   group[name].place(g,this.matrix,white);g.dispose()
  }
 }
}

export class Cluster{
 shell=new Form()
 facing=new Form()
 metal=new Form()
 lamps=new Form()
 readonly root=new Group()
 trees?:(distance:number,wet:number)=>void
 private area:Area
 private meshes:Mesh<ReturnType<Form['geometry']>,MeshStandardMaterial>[]=[]
 constructor(root:Group,area:Area){
  this.area=area
  this.root.name='promenade:'+area.name
  if(area.name==='m44')this.root.userData.label='M44 · WC'
  root.add(this.root)
 }
 bake(sample:DataTexture){
  for(const key of ['shell','facing','metal','lamps'] as const){
   if(this[key].empty)continue
   const g=this[key].geometry(),p=g.getAttribute('position'),n=g.getAttribute('normal')
   const uv=new Float32Array(p.count*2)
   for(let i=0;i<p.count;i++){
    const horizontal=Math.abs(n.getY(i))>.66
    uv[2*i]=(horizontal||Math.abs(n.getX(i))<Math.abs(n.getZ(i))?p.getX(i):p.getZ(i))*.35
    uv[2*i+1]=(horizontal?p.getZ(i):p.getY(i))*.35
   }
   g.setAttribute('uv',new Float32BufferAttribute(uv,2))
   const light=key==='lamps',metal=key==='metal'
   const mat=new MeshStandardMaterial({vertexColors:true,fog:false,metalness:metal?.43:.06,roughness:metal?.48:.82})
   mat.name=key
   if(light)mat.emissive.setHex(0xffdc9a)
   else mat.map=sample
   if(key==='facing'){mat.bumpMap=sample;mat.bumpScale=.0028}
   const m=new Mesh(g,mat)
   m.name=this.root.name+':'+key;m.receiveShadow=!light
   this.root.add(m);this.meshes.push(m)
   this[key]=new Form() // release staging arrays after merging
  }
 }
 update(camera:Vector3,night:number,wet:number){
  const a=this.area,gap=Math.max(0,Math.hypot(a.x-camera.x,a.z-camera.z)-a.reach)
  this.root.visible=gap<990
  if(!this.root.visible)return
  this.trees?.(gap,wet)
  const haze=Math.min(.79,Math.max(0,gap-60)*(.00092+wet*.00074))
  mist.copy(day).lerp(dusk,night).multiplyScalar(haze*.47)
  for(const m of this.meshes){
   const mat=m.material,k=mat.name,isLight=k==='lamps',isMetal=k==='metal'
   m.visible=k==='shell'||gap<(isMetal?115:isLight?188:166)
   // The site shell already contains the full loaded silhouette behind the steel section detail.
   m.castShadow=gap<61&&(k==='shell'||(k==='facing'&&a.name!=='site'))
   mat.color.setScalar(1-haze)
   mat.roughness=(isMetal?.48:.82)-wet*(isMetal?.25:.32)
   if(isLight)mat.emissiveIntensity=.036+night*1.66
   else mat.emissive.copy(mist)
  }
 }
}
