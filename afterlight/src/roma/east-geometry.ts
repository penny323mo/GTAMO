import {
  BufferGeometry,Color,DataTexture,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,Group,Mesh,MeshStandardMaterial,
  ShapeUtils,Vector2,Vector3,
} from 'three'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'

type Finish='stone'|'glass'|'alloy'|'lit'
export type Vertex=[number,number,number]
export type Level='outline'|'middle'|'close'
const palette:Record<Finish,[number,number]>={
  stone:[.86,.01],glass:[.19,.26],alloy:[.41,.46],lit:[.41,.07],
}
const tint=new Color(),normal=new Vector3(),leg=new Vector3()
const faces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[1,2,6,5],[0,4,7,3]]
const dim=new Color(0x33435e),bright=new Color(0xb6cbd8),haze=new Color()
const mid=(a:number,b:number)=>(a+b)*.5

/** A single seamless, 2.4 m mineral sample. Red drives AO and fine relief,
 * green drives roughness. No source photograph, canvas or texture fetch. */
export function stoneSample(){
  const size=256,pixels=new Uint8Array(size*size*4)
  let s=1091319
  const rand=()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296
  const coarse=Float32Array.from({length:64},()=>rand())
  const grain=(x:number,y:number)=>coarse[(y&7)*8+(x&7)]
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=i/32,v=j/32,x=Math.floor(u),y=Math.floor(v)
    const a=u-x,b=v-y
    const low=(grain(x,y)*(1-a)+grain(x+1,y)*a)*(1-b)+(grain(x,y+1)*(1-a)+grain(x+1,y+1)*a)*b
    const veins=Math.sin((i*2+j*9)*Math.PI/128+low*5),salt=rand(),k=4*(j*size+i)
    const pit=salt<.023?48:0
    pixels[k]=176+33*low+34*salt+8*veins-pit
    pixels[k+1]=205+23*rand()+17*low-pit/2
    pixels[k+2]=0;pixels[k+3]=255
  }
  const texture=new DataTexture(pixels,size,size)
  texture.name='east:mineral';texture.wrapS=texture.wrapT=RepeatWrapping
  texture.magFilter=LinearFilter;texture.minFilter=LinearMipmapLinearFilter
  texture.generateMipmaps=true;texture.needsUpdate=true
  return texture
}

/** Indexed faces with a separate normal per fold. Plate, truss, stone and
 * curved soffit share the same world coordinates and one batch per finish. */
class Faces {
  position:number[]=[];normal:number[]=[];rgb:number[]=[];indices:number[]=[];uv:number[]=[]
  emit(points:Vertex[],hex:number){
    const [a,b,c]=points
    normal.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
      .cross(leg.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]))
    if(normal.lengthSq()<1e-18)throw Error('Degenerate east face')
    normal.normalize();tint.setHex(hex)
    const n=this.position.length/3
    for(const p of points){
      this.position.push(...p)
      this.normal.push(normal.x,normal.y,normal.z)
      const horizontal=Math.abs(normal.y)>.72
      const dark=normal.y<-.7?.63:p[1]<.7&&!horizontal?.79:1
      this.rgb.push(tint.r*dark,tint.g*dark,tint.b*dark)
      this.uv.push((horizontal||Math.abs(normal.z)>Math.abs(normal.x)?p[0]:p[2])/2.4,(horizontal?p[2]:p[1])/2.4)
    }
    this.indices.push(n,n+1,n+2)
    if(points.length===4)this.indices.push(n,n+2,n+3)
  }
  finish(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.position,3))
    g.setAttribute('normal',new Float32BufferAttribute(this.normal,3))
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.indices);g.computeBoundingBox();g.computeBoundingSphere()
    return g
  }
}

export class Form {
  private sets=new Map<Finish,Faces>()
  private section:Group
  readonly collisions:Obstacle[]
  constructor(parent:Group,level:Level,obstacles:Obstacle[]){
    this.collisions=obstacles
    this.section=new Group()
    this.section.name=parent.name+':'+level
    parent.add(this.section)
  }
  private set(kind:Finish){
    if(!this.sets.has(kind))this.sets.set(kind,new Faces())
    return this.sets.get(kind)!
  }
  solid(corners:Vertex[],hex:number,finish:Finish='stone'){
    const target=this.set(finish)
    for(const f of faces)target.emit(f.map(i=>corners[i]),hex)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,hex:number,finish:Finish='stone',yaw=0){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const v=(a:number,b:number,e:number):Vertex=>[x+a*w*c/2+e*d*s/2,y+b*h/2,z-a*w*s/2+e*d*c/2]
    this.solid([v(-1,-1,-1),v(1,-1,-1),v(1,1,-1),v(-1,1,-1),
      v(-1,-1,1),v(1,-1,1),v(1,1,1),v(-1,1,1)],hex,finish)
  }
  /** Both ends are welded inside solid rails. Only the four long faces are exposed. */
  insetBar(x:number,z:number,lo:number,hi:number,w:number,d:number,hex:number){
    const target=this.set('alloy')
    const ring:Point[]=[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]
    for(let i=0;i<4;i++){
      const [a,b]=ring[i],[c,e]=ring[(i+1)%4]
      target.emit([[a,lo,b],[a,hi,b],[c,hi,e],[c,lo,e]],hex)
    }
  }
  // Applied finishes sit on an already solid, watertight substrate. Avoid
  // spending six closed faces on every individual joint and surface inlay.
  inlay(x:number,y:number,z:number,w:number,d:number,hex:number){
    const a=x-w*.5,c=x+w*.5,u=z-d*.5,v=z+d*.5
    this.set('stone').emit([[a,y,u],[a,y,v],[c,y,v],[c,y,u]],hex)
  }
  joint(a:Point,c:Point,lo:number,hi:number,hex:number){
    this.set('stone').emit([[a[0],lo,a[1]],[c[0],lo,c[1]],[c[0],hi,c[1]],[a[0],hi,a[1]]],hex)
  }
  fabric(a:Vertex,b:Vertex,c:Vertex,d:Vertex,hex:number){
    const side=this.set('stone')
    side.emit([a,b,c],hex);side.emit([a,c,d],hex)
    side.emit([c,b,a],hex);side.emit([d,c,a],hex)
  }
  block(x:number,z:number,w:number,d:number,h:number,yaw=0,base=0){
    this.collisions.push({x,z,width:w,depth:d,height:h,base,yaw})
  }
  /** A wall on the exact measured chord. Positive offset is to its left in XZ. */
  wall(a:Point,b:Point,y:number,h:number,d:number,hex:number,finish:Finish='stone',out=0){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
    this.box(mid(a[0],b[0])-out*dz/l,y,mid(a[1],b[1])+out*dx/l,l+.002,h,d,hex,finish,-Math.atan2(dz,dx))
  }
  beam(a:Vertex,b:Vertex,w:number,h:number,hex:number,finish:Finish='alloy'){
    const u=new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    const t=Math.abs(u.y)>.999?new Vector3(1,0,0):new Vector3(0,1,0)
    const r=new Vector3().crossVectors(u,t).normalize(),v=new Vector3().crossVectors(r,u)
    v.multiplyScalar(h/2);r.multiplyScalar(w/2)
    const point=(p:Vertex,i:number,j:number):Vertex=>[p[0]+i*v.x+j*r.x,p[1]+i*v.y+j*r.y,p[2]+i*v.z+j*r.z]
    this.solid([point(a,-1,-1),point(b,-1,-1),point(b,1,-1),point(a,1,-1),
      point(a,-1,1),point(b,-1,1),point(b,1,1),point(a,1,1)],hex,finish)
  }
  prism(plan:Point[],bottom:number,top:number,hex:number,finish:Finish='stone'){
    const ring=plan.map(([x,z])=>new Vector2(x,z))
    const target=this.set(finish),v=(i:number,y:number):Vertex=>[ring[i].x,y,ring[i].y]
    if(ShapeUtils.isClockWise(ring))ring.reverse()
    for(const [i,j,k] of ShapeUtils.triangulateShape(ring,[])){
      target.emit([v(i,bottom),v(j,bottom),v(k,bottom)],hex)
      target.emit([v(i,top),v(k,top),v(j,top)],hex)
    }
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      target.emit([v(i,bottom),v(i,top),v(j,top),v(j,bottom)],hex)
    }
  }
  finish(sample:DataTexture){
    const group=this.section
    const surfaces:Surface[]=[]
    for(const [kind,set] of this.sets){
      const [roughness,metalness]=palette[kind]
      const material=new MeshStandardMaterial({vertexColors:true,fog:false,roughness,metalness})
      if(kind==='stone'){
        material.bumpMap=material.aoMap=material.roughnessMap=sample
        material.bumpScale=.014;material.aoMapIntensity=.74
      }
      if(kind==='glass')material.envMapIntensity=1.64
      const mesh=new Mesh(set.finish(),material)
      mesh.name=group.name+':'+kind
      mesh.receiveShadow=true
      mesh.castShadow=kind==='stone'||kind==='alloy'
      group.add(mesh);surfaces.push({mesh,material,kind,roughness})
    }
    this.sets.clear()
    return {surfaces,group}
  }
}
type Surface={mesh:Mesh<BufferGeometry,MeshStandardMaterial>;material:MeshStandardMaterial;kind:Finish;roughness:number}
export type Kit={outline:Form;middle:Form;close:Form}

export function site(root:Group,id:string,box:[number,number,number,number],obstacles:Obstacle[],sample:DataTexture,build:(kit:Kit)=>void){
  const shell=new Group();shell.name='east:'+id;root.add(shell)
  const outline=new Form(shell,'outline',obstacles),middle=new Form(shell,'middle',obstacles),close=new Form(shell,'close',obstacles)
  build({outline,middle,close})
  const parts=[outline.finish(sample),middle.finish(sample),close.finish(sample)]
  const [west,east,north,south]=box
  return {
    update(eye:Vector3,n:number,w:number){
      const d=Math.hypot(Math.max(0,west-eye.x,eye.x-east),Math.max(0,north-eye.z,eye.z-south),eye.y*.65)
      const fog=Math.min(.78,Math.max(0,d-42)*(.00095+.00142*w))
      haze.copy(bright).lerp(dim,n)
      for(let i=0;i<parts.length;i++){
        const {group,surfaces}=parts[i]
        group.visible=i===0||d<(i===1?184:74)+(group.visible?6:0)
        if(!group.visible)continue
        for(const {material:m,kind,roughness} of surfaces){
          m.color.setScalar(1-fog)
          m.roughness=roughness*(1-w*(kind==='stone'?.37:.2))
          m.emissive.copy(haze).multiplyScalar(.54*fog)
          if(kind==='lit')m.emissive.add(tint.setHex(0xffc57a).multiplyScalar(n*(1.08-fog)))
        }
      }
    },
    dispose(){
      for(const {surfaces} of parts)for(const {mesh,material} of surfaces){
        mesh.geometry.dispose();material.dispose()
      }
      shell.removeFromParent();shell.clear()
    },
  }
}
