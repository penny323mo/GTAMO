import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DodecahedronGeometry,
  DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  PlaneGeometry, Quaternion, RepeatWrapping, ShapeUtils, SRGBColorSpace, Vector2, Vector3, type Material, type Object3D,
} from 'three'
import {bushForm,bushMaterial,leafy} from '../city/bush.ts'
import type {Point} from '../world/types.ts'

export function rand(seed:number){
  let state=seed>>>0
  return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
}
export function texture(side:number,paint:(ctx:CanvasRenderingContext2D,size:number)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const ctx=canvas.getContext('2d')!
  paint(ctx,side)
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  map.wrapS=map.wrapT=RepeatWrapping
  map.anisotropy=4
  return map
}
export class Faces{
  xyz:number[]=[];uv:number[]=[];indices:number[]=[]
  vertex(x:number,y:number,z:number,u:number,v:number){
    this.xyz.push(x,y,z);this.uv.push(u,v)
  }
  polygon(points:Point[],y:number,scale:number){
    const p=points.slice()
    if(p.length>1 && p[0][0]===p.at(-1)![0] && p[0][1]===p.at(-1)![1])p.pop()
    const start=this.xyz.length/3
    for(const [x,z] of p)this.vertex(x,y,z,x/scale,-z/scale)
    for(const [a,b,c] of ShapeUtils.triangulateShape(p.map(([x,z])=>new Vector2(x,z)),[]))
      this.indices.push(start+a,start+c,start+b)
  }
  strip(data:Float32Array,dy:number,scale:number){
    const start=this.xyz.length/3
    for(let i=0;i<data.length;i+=7){
      const u=data[i+6]/scale,v=Math.hypot(data[i+3]-data[i],data[i+5]-data[i+2])/scale
      this.vertex(data[i],data[i+1]+dy,data[i+2],u,0)
      this.vertex(data[i+3],data[i+4]+dy,data[i+5],u,v)
      if(i>0){const n=start+2*i/7;this.indices.push(n-2,n-1,n,n,n-1,n+1)}
    }
  }
  geometry(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.indices)
    g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
  addTo(group:Group,material:Material){
    const m=new Mesh(this.geometry(),material)
    m.receiveShadow=true;group.add(m)
    return m
  }
}
type Shape='stripe'|'box'|'pole'|'leaf'|'bush'|'tube'|'lit'
const up=new Vector3(0,1,0),axis=new Vector3(0,1,0)
export class Props{
  private sets=new Map<Shape,{m:Matrix4[];c:number[]}>()
  private add(shape:Shape,x:number,y:number,z:number,sx:number,sy:number,sz:number,q:Quaternion,color:number){
    let list=this.sets.get(shape)
    if(!list)this.sets.set(shape,list={m:[],c:[]})
    list.m.push(new Matrix4().compose(new Vector3(x,y,z),q,new Vector3(sx,sy,sz)))
    list.c.push(color)
  }
  stripe(x:number,y:number,z:number,w:number,d:number,c:number,yaw=0){
    this.add('stripe',x,y,z,w,1,d,new Quaternion().setFromAxisAngle(axis,yaw),c)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0,lit=false){
    this.add(lit?'lit':'box',x,y,z,w,h,d,new Quaternion().setFromAxisAngle(axis,yaw),c)
  }
  pole(x:number,y:number,z:number,r:number,h:number,c:number){
    this.add('pole',x,y,z,r,h,r,new Quaternion(),c)
  }
  branch(a:Vector3,b:Vector3,r:number,c:number){
    const d=b.clone().sub(a),h=d.length()
    const m=a.clone().lerp(b,.5)
    this.add('tube',m.x,m.y,m.z,r,h,r,new Quaternion().setFromUnitVectors(up,d.normalize()),c)
  }
  leaf(x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0){
    const q=new Quaternion().setFromAxisAngle(axis,yaw)
    q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),yaw*.4))
    this.add(leafy(c)?'bush':'leaf',x,y,z,w,h,d,q,c)
  }
  emit(group:Group){
    for(const [type,list] of this.sets){
      const geo=type==='stripe'?new PlaneGeometry(1,1).rotateX(-Math.PI/2):type==='bush'?bushForm():type==='leaf'?new DodecahedronGeometry(1,0):
        type==='pole'||type==='tube'?new CylinderGeometry(type==='pole'?1:.68,1,1,8):new BoxGeometry()
      const m=type==='bush'?bushMaterial():new MeshStandardMaterial({metalness:type==='pole'?.39:.04,roughness:type==='leaf'?.94:.66,
        emissive:type==='lit'?0xffe2a9:0,emissiveIntensity:type==='lit'?1.7:0,
        side:DoubleSide,flatShading:type==='leaf'})
      const mesh=new InstancedMesh(geo,m,list.c.length)
      mesh.name='furniture-'+type
      mesh.castShadow=type!=='lit'&&type!=='stripe';mesh.receiveShadow=type!=='lit'
      list.m.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new Color(list.c[i]))})
      mesh.computeBoundingSphere();group.add(mesh)
    }
    this.sets.clear()
  }
}
export function freeGroup(root:Object3D){
  const freed=new Set<unknown>()
  root.traverse(obj=>{
    if(!(obj instanceof Mesh))return
    if(!freed.has(obj.geometry)){freed.add(obj.geometry);obj.geometry.dispose()}
    if(obj instanceof InstancedMesh)obj.dispose()
    for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
      if(freed.has(m))continue
      for(const key of ['map','normalMap','aoMap','roughnessMap','emissiveMap','bumpMap','alphaMap']){
        if(m[key] && !m[key].userData.sharedSurface && !freed.has(m[key])){freed.add(m[key]);m[key].dispose()}
      }
      freed.add(m);m.dispose()
    }
  })
  root.removeFromParent();root.clear()
}
