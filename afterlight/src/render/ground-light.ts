import {BufferAttribute,BufferGeometry,Color,DataTexture,DynamicDrawUsage,InstancedMesh,
  InterleavedBuffer,InterleavedBufferAttribute,LinearFilter,Matrix4,Mesh,MeshBasicMaterial,
  CustomBlending,NormalBlending,OneFactor,OneMinusDstColorFactor,OneMinusSrcAlphaFactor,PlaneGeometry,Vector3,type Object3D} from 'three'
import type {ShopAnchor} from '../city/shop-signs.ts'
import type {Obstacle} from '../sim/physics.ts'
import type {Avenue} from './avenue.ts'
import type {VehicleKind} from '../sim/motor.ts'
import {designs} from '../actors/chassis.ts'
import {markLevel,Receiver,touchesRoma} from './ground-receiver.ts'

type Pose={x:number;y:number;z:number;yaw:number}
const small=new Color(),at=new Vector3()
function pool(bright:boolean){
  const n=96,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(x+.5)*2/n-1,dz=(y+.5)*2/n-1
    const d=bright?dx*dx+dz*dz:Math.sqrt(dx**4+dz**4)
    const alpha=Math.max(0,1-d)**(bright?3.25:2.45)
    const k=(y*n+x)*4
    data[k]=data[k+1]=data[k+2]=255
    data[k+3]=Math.round(alpha*255)
  }
  const map=new DataTexture(data,n,n)
  map.magFilter=map.minFilter=LinearFilter;map.needsUpdate=true
  const mat=new MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:bright?CustomBlending:NormalBlending,
    color:bright?0xffffff:0x040711,fog:false,toneMapped:false})
  // On bright stone the nearby point lamps already provide direct light.
  // Screen the projected spill into the remaining channel headroom.
  if(bright){
    mat.premultipliedAlpha=true
    mat.blendSrc=OneMinusDstColorFactor;mat.blendDst=OneFactor
    mat.blendSrcAlpha=OneFactor;mat.blendDstAlpha=OneMinusSrcAlphaFactor
  }
  const mesh=new InstancedMesh(new PlaneGeometry().rotateX(-Math.PI/2),mat,bright?180:500)
  mesh.name=bright?'Lamp pools':'Contact penumbra'
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.renderOrder=bright?3:4
  mesh.count=0
  return mesh
}
type Pool=ReturnType<typeof pool>
// One draw per family. Flat scenes use the original instanced planes. When a
// stamp reaches the footway the same transforms feed a single clipped batch.
class Contour {
  private receiver=new Receiver()
  private pose=new Matrix4()
  private tint=new Color()
  private vertices=0
  private indices=0
  private data!:InterleavedBuffer
  private index!:BufferAttribute
  private mesh:Mesh<BufferGeometry,MeshBasicMaterial>
  private source:Pool
  constructor(source:Pool){
    this.source=source
    const material=source.material.clone()
    material.vertexColors=true
    this.mesh=new Mesh(new BufferGeometry(),material)
    this.mesh.name=source.name+' · ground'
    this.mesh.renderOrder=source.renderOrder
    this.mesh.visible=false;this.mesh.frustumCulled=false
  }
  private grow(size:number){
    const n=Math.max(256,2**Math.ceil(Math.log2(size)))
    const data=new InterleavedBuffer(new Float32Array(n*8),8).setUsage(DynamicDrawUsage)
    const index=new BufferAttribute(new Uint32Array(n*3),1).setUsage(DynamicDrawUsage)
    if(this.data){data.array.set(this.data.array);index.array.set(this.index.array)}
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new InterleavedBufferAttribute(data,3,0))
    geometry.setAttribute('uv',new InterleavedBufferAttribute(data,2,3))
    geometry.setAttribute('color',new InterleavedBufferAttribute(data,3,5))
    geometry.setIndex(index)
    this.mesh.geometry.dispose();this.mesh.geometry=geometry
    this.data=data;this.index=index
  }
  private emit=(ring:Float64Array,n:number)=>{
    if(!this.data||this.vertices+n>this.data.count)this.grow(this.vertices+n)
    const data=this.data.array,idx=this.index.array,{r,g,b}=this.tint
    const first=this.vertices
    for(let j=0;j<n;j++){
      let k=this.vertices++*8
      for(let i=0;i<5;i++)data[k++]=ring[5*j+i]
      data[k++]=r;data[k++]=g;data[k]=b
      if(j>1){idx[this.indices++]=first;idx[this.indices++]=first+j-1;idx[this.indices++]=first+j}
    }
  }
  update(){
    const source=this.source
    this.mesh.visible=false
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,this.pose)
      const m=this.pose.elements
      if(touchesRoma(m[12],m[13],m[14],(Math.abs(m[0])+Math.abs(m[8]))*.5,(Math.abs(m[2])+Math.abs(m[10]))*.5)){
        this.mesh.visible=true;break
      }
    }
    source.visible=!this.mesh.visible&&source.count>0
    if(!this.mesh.visible)return
    if(!this.mesh.parent)source.parent?.add(this.mesh)
    this.vertices=this.indices=0
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,this.pose)
      if(source.instanceColor)source.getColorAt(i,this.tint)
      this.receiver.each(this.pose.elements,this.emit)
    }
    this.mesh.material.opacity=source.material.opacity
    this.mesh.geometry.setDrawRange(0,this.indices)
    this.data.clearUpdateRanges();this.data.addUpdateRange(0,this.vertices*8);this.data.needsUpdate=true
    this.index.clearUpdateRanges();this.index.addUpdateRange(0,this.indices);this.index.needsUpdate=true
  }
  dispose(){
    this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()
  }
}
const dims={car:[1.86,4.48],bike:[.63,2.04],bus:[2.43,9.25]}
export class ContactPools {
  readonly contact=pool(false)
  readonly spill=pool(true)
  private contours=[new Contour(this.contact),new Contour(this.spill)]
  private m=new Matrix4()
  private dark=0
  private wet=0
  constructor(scene:Object3D){scene.add(this.contact,this.spill)}
  begin(night:number,wet:number){
    this.dark=night;this.wet=wet
    this.contact.count=this.spill.count=0
    this.contact.material.opacity=.77
    this.spill.material.opacity=(.17+.24*wet)*night
  }
  private mark(p:Pool,x:number,y:number,z:number,w:number,l:number,yaw:number,color?:number,intensity=1,slope=0){
    if(p.count>=p.instanceMatrix.count)return
    const c=Math.cos(yaw),s=Math.sin(yaw)
    this.m.set(c*w,0,s*l,x,0,1,slope*l,markLevel(x,z,y),-s*w,0,c*l,z,0,0,0,1)
    p.setMatrixAt(p.count,this.m)
    if(color!==undefined)p.setColorAt(p.count,small.setHex(color).multiplyScalar(intensity))
    p.count++
  }
  person(p:Pose,ground:number,feet?:Object3D[]){
    const rise=Math.max(0,p.y-ground)
    this.mark(this.contact,p.x,ground,p.z,.93+rise*.24,.75+rise*.2,p.yaw)
    if(rise>.1)return
    if(feet){
      for(const foot of feet){
        foot.getWorldPosition(at)
        if(at.y-ground<.22)this.mark(this.contact,at.x+.05*Math.sin(p.yaw),ground,at.z+.05*Math.cos(p.yaw),.28,.51,p.yaw)
      }
    }
  }
  // A body pivot is defined by the vehicle mesh. The centre between its axles can be displaced.
  atBody(p:Pose&{kind:VehicleKind},lights:boolean){
    const {front,rear}=designs[p.kind],mid=(front+rear)*.5
    this.vehicle({x:p.x+mid*Math.sin(p.yaw),z:p.z+mid*Math.cos(p.yaw),y:p.y,yaw:p.yaw,kind:p.kind},lights)
  }
  // Contact geometry uses the axle midpoint as its local origin.
  vehicle(p:Pose&{kind:VehicleKind},lights:boolean){
    const [w,l]=dims[p.kind]
    const {front,rear,halfTrack:track}=designs[p.kind]
    const half=(front-rear)/2
    const x=p.x,z=p.z,y=p.y,a=p.yaw,c=Math.cos(a),s=Math.sin(a)
    this.mark(this.contact,x,y,z,w*1.68,l*1.42,a)
    for(const axle of [-half,half]){
      for(const side of track?[1,-1]:[0]){
        this.mark(this.contact,x+side*track*c+axle*s,y,z-side*track*s+axle*c,.55,.77,a)
      }
      if(lights&&this.dark>.1){
        const r=axle>0?l/2+1.55:-l/2-.36
        this.mark(this.spill,x+r*s,y,z+r*c,w*1.8,axle>0?6.2:2.2,a,axle>0?0xffe1ab:0xff3420,axle>0?1.05:.68)
      }
    }
  }
  street(street:Avenue,shops:ShopAnchor[],solids:Obstacle[],focus:{x:number;z:number}){
    const close=(p:{x:number;z:number},range:number)=>Math.abs(p.x-focus.x)<range&&Math.abs(p.z-focus.z)<range
    for(const post of street.obstacles){
      if(close(post,49))this.mark(this.contact,post.x,post.base??0,post.z,post.width+1,.98+post.depth,post.yaw)
    }
    for(const wall of solids){
      if((wall.base??0)>.1||!close(wall,36))continue
      this.mark(this.contact,wall.x,0,wall.z,wall.width*1.45+1,wall.depth*1.43+1.15,wall.yaw)
    }
    if(this.dark<.02)return
    for(const lamp of street.lamps){
      if(lamp.deck){
        if(!close(lamp,110))continue
        const {level,yaw,slope}=lamp.deck
        this.mark(this.spill,lamp.x,level,lamp.z,10.1,18.5,yaw,0xffc887,.67,slope)
        if(this.wet>.02)this.mark(this.spill,lamp.x,level,lamp.z,1.58,24,yaw,0xffdeab,.51*this.wet,slope)
      }else if(close(lamp,70))this.mark(this.spill,lamp.x,0,lamp.z,7.4,8.3,0,0xffba70,.49)
    }
    for(const shop of shops){
      if(!close(shop,70))continue
      const offset=1.56+this.wet
      this.mark(this.spill,shop.x+offset*Math.sin(shop.yaw),0,shop.z+offset*Math.cos(shop.yaw),8.8,6.1+this.wet*4,
        shop.yaw,shop.seed%3===0?0x5beaff:0xff933d,1.18)
    }
  }
  end(){
    for(const mesh of [this.contact,this.spill]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    for(const c of this.contours)c.update()
  }
  dispose(){
    for(const c of this.contours)c.dispose()
    for(const mesh of [this.contact,this.spill]){
      mesh.removeFromParent();mesh.material.map?.dispose();mesh.material.dispose();mesh.geometry.dispose();mesh.dispose()
    }
  }
}
