import {
  BoxGeometry,Color,CylinderGeometry,ExtrudeGeometry,Group,InstancedMesh,
  Matrix4,Mesh,MeshStandardMaterial,Quaternion,Shape,Sphere,Vector3,
} from 'three'
import type {Building,Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'

export type Finish='masonry'|'alloy'|'window'|'lit'|'aurum'|'bronze'|'reveal'|'shop'
type Section='museum'|'residences'|'sands'|'encore'
type Coating={mat:MeshStandardMaterial;base:Color;rough:number;finish:Finish;section:Section}
const coatings:Record<Finish,[number,number]>={
  masonry:[.79,.025],alloy:[.38,.54],window:[.21,.29],lit:[.3,.19],
  aurum:[.23,.66],bronze:[.28,.48],reveal:[.76,.09],shop:[.18,.21],
}
const tintDay=new Color(0xaec6d4),tintNight=new Color(0x323450)
const spanAxis=new Vector3(1,0,0),orientation=new Quaternion()
const position=new Vector3(),size=new Vector3(),matrix=new Matrix4(),colour=new Color()
const hazeColour=new Color()

/** Local X follows the edge. Positive local Z always points into the street. */
export function edge([x,z]:Point,[xx,zz]:Point){
  const l=Math.hypot(xx-x,zz-z),u=(xx-x)/l,v=(zz-z)/l
  return {x,z,l,u,v,yaw:-Math.atan2(v,u)}
}
export type Edge=ReturnType<typeof edge>
export function edges(points:Point[]){
  let area=0
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],[xx,zz]=points[(i+1)%points.length]
    area+=x*zz-z*xx
  }
  return points.map((a,i)=>{
    const b=points[(i+1)%points.length]
    return area>0?edge(b,a):edge(a,b)
  }).filter(f=>f.l>.001)
}
export const locate=(f:Edge,a:number,out:number):Point=>[f.x+f.u*a-f.v*out,f.z+f.v*a+f.u*out]
const clamp=(n:number)=>Math.max(0,Math.min(1,n))

export class Library{
  readonly colliders:Obstacle[]=[]
  readonly unit=new BoxGeometry()
  readonly coats=new Map<string,Coating>()
  readonly fine:{group:Group;x:number;z:number;distance:number}[]=[]
  readonly batches:Batch[]=[]
  material(section:Section,finish:Finish,hex=0xffffff){
    const id=section+'-'+finish+'-'+hex
    let coat=this.coats.get(id)
    if(!coat){
      const [rough,metalness]=coatings[finish]
      const mat=new MeshStandardMaterial({color:hex,metalness,roughness:rough,fog:false})
      if(finish==='shop'){mat.transparent=true;mat.opacity=.48}
      mat.name='roma:'+id
      coat={mat,base:new Color(hex),finish,section,rough}
      this.coats.set(id,coat)
    }
    return coat.mat
  }
  batch(group:Group,section:Section,detail?:[number,number,number]){
    const layer=detail?new Group():group
    if(detail){
      layer.name=group.name+':detail'
      group.add(layer)
      this.fine.push({group:layer,x:detail[0],z:detail[1],distance:detail[2]})
    }
    const batch=new Batch(this,layer,section)
    this.batches.push(batch)
    return batch
  }
  finish(){
    for(const b of this.batches)b.flush()
    this.batches.length=0
  }
  weather(camera:Vector3,night:number,wet:number){
    const n=clamp(night),w=clamp(wet)
    for(const f of this.fine)f.group.visible=Math.hypot(camera.x-f.x,camera.z-f.z)<f.distance
    hazeColour.copy(tintDay).lerp(tintNight,n)
    for(const {mat,finish,section,base,rough} of this.coats.values()){
      const d=section==='museum'?Math.hypot(camera.x-165,camera.z):
        section==='residences'?Math.hypot(camera.x+24,camera.z):
        section==='sands'?Math.hypot(camera.x-317,camera.z+15):Math.hypot(camera.x+509,camera.z+20)
      // The world Fog's 192 m cut-off would erase the entire calibrated skyline.
      // Preserve the actual depth buffer and soften the distant contrast per site.
      const haze=Math.min(.78,Math.max(0,d-42)*(.00068+w*.00114))
      mat.color.copy(base).multiplyScalar(1-haze)
      mat.roughness=rough*(1-w*(finish==='masonry'?.35:.24))
      mat.emissive.copy(hazeColour).multiplyScalar(haze*.59)
      mat.emissiveIntensity=1
      if(finish==='lit'){
        mat.emissive.setHex(0xffb65c)
        mat.emissiveIntensity=.018+(1-haze)*n*.88
      }else if(finish==='aurum'||finish==='bronze'){
        mat.emissive.r+=(1-haze)*(.085+n*.19)
        mat.emissive.g+=(1-haze)*(.034+n*.075)
        mat.emissive.b+=n*.008
      }
    }
  }
  release(root:Group){
    const geometries=new Set([this.unit] as Mesh['geometry'][])
    const mats=new Set([...this.coats.values()].map(c=>c.mat))
    root.traverse(o=>{
      if(o instanceof InstancedMesh)o.dispose()
      if(o instanceof Mesh){
        geometries.add(o.geometry)
        if(o.material instanceof MeshStandardMaterial)mats.add(o.material)
      }
    })
    for(const g of geometries)g.dispose()
    for(const m of mats){m.map?.dispose();m.dispose()}
    this.coats.clear();this.fine.length=0;this.colliders.length=0;root.clear()
  }
}

type Piece={matrix:number[];tint:number[]}
export class Batch{
  readonly lib:Library
  readonly group:Group
  readonly site:Section
  private readonly sets=new Map<Finish,Piece>()
  constructor(lib:Library,group:Group,site:Section){this.lib=lib;this.group=group;this.site=site}
  private insert(hex:number,finish:Finish){
    let set=this.sets.get(finish)
    if(!set){set={matrix:[],tint:[]};this.sets.set(finish,set)}
    matrix.toArray(set.matrix,set.matrix.length)
    colour.setHex(hex).toArray(set.tint,set.tint.length)
  }
  box(x:number,y:number,z:number,width:number,height:number,depth:number,hex:number,finish:Finish='masonry',yaw=0){
    matrix.makeRotationY(yaw).scale(size.set(width,height,depth)).setPosition(x,y,z)
    this.insert(hex,finish)
  }
  panel(f:Edge,along:number,y:number,out:number,width:number,height:number,depth:number,hex:number,finish:Finish='masonry'){
    const [x,z]=locate(f,along,out)
    this.box(x,y,z,width,height,depth,hex,finish,f.yaw)
  }
  beam(a:[number,number,number],b:[number,number,number],thickness:number,hex:number,finish:Finish='alloy'){
    const direction=position.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const length=direction.length()
    orientation.setFromUnitVectors(spanAxis,direction.normalize())
    position.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5)
    matrix.compose(position,orientation,size.set(length,thickness,thickness))
    this.insert(hex,finish)
  }
  wall(f:Edge,along:number,out:number,width:number,depth:number,height:number,base=0){
    const [x,z]=locate(f,along,out)
    this.lib.colliders.push({x,z,yaw:f.yaw,width,depth,height,base})
  }
  polygon(points:Point[],bottom:number,top:number,hex:number,finish:Finish='masonry'){
    const shape=new Shape()
    shape.moveTo(points[0][0],-points[0][1])
    for(const [x,z] of points.slice(1))shape.lineTo(x,-z)
    shape.closePath()
    const geom=new ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false})
    geom.rotateX(-Math.PI/2)
    const mesh=new Mesh(geom,this.lib.material(this.site,finish,hex))
    mesh.position.y=bottom;mesh.receiveShadow=true
    mesh.castShadow=this.site==='museum'||this.site==='residences'
    this.group.add(mesh)
  }
  cylinder(x:number,z:number,bottom:number,top:number,lower:number,upper:number,hex:number,finish:Finish,name=''){
    const mesh=new Mesh(new CylinderGeometry(upper,lower,top-bottom,36),this.lib.material(this.site,finish,hex))
    mesh.position.set(x,(top+bottom)*.5,z);mesh.receiveShadow=true;mesh.name=name
    this.group.add(mesh)
  }
  flush(){
    for(const [finish,{matrix:values,tint}] of this.sets){
      const mesh=new InstancedMesh(this.lib.unit,this.lib.material(this.site,finish),values.length/16)
      mesh.name=this.group.name+':'+finish
      mesh.instanceMatrix.array.set(values)
      mesh.setColorAt(0,colour.setHex(0xffffff));mesh.instanceColor!.array.set(tint)
      mesh.receiveShadow=true
      mesh.castShadow=(this.site==='museum'||this.site==='residences')&&finish==='masonry'
      // Iterative sphere unions put both residential blocks inside the eastward
      // frustum. Bound the transformed box corners instead, independent of insertion order.
      mesh.computeBoundingBox()
      mesh.boundingSphere=mesh.boundingBox!.getBoundingSphere(new Sphere())
      this.group.add(mesh)
    }
    this.sets.clear()
  }
}

export type Inventory=Map<number,Building>
export function layer(parent:Group,name:string){
  const group=new Group()
  group.name='roma:'+name;parent.add(group)
  return group
}
