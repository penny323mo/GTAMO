import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, StaticDrawUsage,
  Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial, PlaneGeometry,
  ShapeUtils, SphereGeometry, Texture, Vector2, Vector3, Matrix4, Euler, Sphere, Uint8BufferAttribute,
} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {Obstacle} from '../sim/physics.ts'
import type {Point} from '../world/types.ts'
import {finishes,Letterpress,tint,type Glyph,type Finish} from './hang-kei-surfaces.ts'

type Primitive=Exclude<Finish,'tile'|'trim'|'ashlar'|'clear'|'letters'|'shade'|'bleed'>
type Surface=Exclude<Finish,Primitive>
type P=[number,number,number]
type Cells={x:number;y:number;z:number;range:number;records:number[]}
type Run={x:number;y:number;z:number;range:number;matrix:Float32Array;rgb:Float32Array}
type Instances={mesh:InstancedMesh;runs:Run[];fixed:number;mask:Uint8Array}
const white=0xffffff
const swatches=new Map<number,Color>()
function linear(h:number){
  let c=swatches.get(h)
  if(!c){c=new Color(h);swatches.set(h,c)}
  return c
}
export const localGrade=.105
const zeroUV=[0,0,1,1] as const
/** Indexed planar surfaces have their own dimensions, world-aligned UVs and per-corner occlusion. */
class Planes{
  pos:number[]=[]
  uv:number[]=[]
  col:number[]=[]
  idx:number[]=[]
  add(a:P,b:P,c:P,d:P,h:number,uv:readonly number[]=zeroUV,shade:readonly number[]=[1,1,1,1]){
    const start=this.pos.length/3
    this.pos.push(...a,...b,...c,...d)
    this.uv.push(uv[0],uv[1],uv[2],uv[1],uv[2],uv[3],uv[0],uv[3])
    const tint=linear(h)
    for(let i=0;i<4;i++){
      const f=shade[i]*255
      this.col.push(Math.min(255,Math.round(tint.r*f)),Math.min(255,Math.round(tint.g*f)),Math.min(255,Math.round(tint.b*f)))
    }
    this.idx.push(start,start+1,start+2,start+2,start+3,start)
  }
  top(points:Point[],y:number,color:number){
    const start=this.pos.length/3
    const c=linear(color)
    for(const [x,z] of points){
      this.pos.push(x,y,z);this.uv.push(x/2.112,z/2.112)
      this.col.push(Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255))
    }
    const tris=ShapeUtils.triangulateShape(points.map(p=>new Vector2(...p)),[])
    for(const [i,j,k] of tris){
      const [a,b,d]=[points[i],points[j],points[k]]
      const cross=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])
      this.idx.push(start+i,start+(cross<0?j:k),start+(cross<0?k:j))
    }
  }
  bake(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new Uint8BufferAttribute(this.col,3,true))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}
const v=new Matrix4(),rot=new Euler()
const pos=new Vector3()
const capacity=19
function leaflet(){
  const p:number[]=[],uv:number[]=[],col:number[]=[],ix:number[]=[]
  for(let j=0;j<7;j++){
    const t=j/6
    const span=Math.pow(Math.sin(Math.PI*t),.72)*.49+.010
    const bend=Math.sin(t*1.8)*.073
    const arc=.65*t*t-.114
    for(const s of [-1,0,1]){
      const q=1-Math.abs(s)
      p.push(s*span+bend,t-.5-t*t*t*.102,arc-q*.083)
      uv.push(s*.5+.5,t)
      const light=.56+t*.52+(s===1?.042:0)
      col.push(light*.94,light,light*.82)
    }
    if(j===0)continue
    for(let k=0;k<2;k++){
      const i=3*(j-1)+k
      ix.push(i,i+1,i+4,i,i+4,i+3)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setAttribute('color',new Float32BufferAttribute(col,3))
  g.setIndex(ix);g.computeVertexNormals()
  return g
}
function shape(k:Primitive,cube:BoxGeometry):BufferGeometry{
  if(k==='pipe')return new CylinderGeometry(.5,.5,1,10,1,false)
  if(k==='fan'||k==='pane'||k==='life')return new PlaneGeometry(1,1)
  if(k==='sash'){
    // Rolled aluminium C-section. Its two legs continue into the window reveal.
    const channel=new BoxGeometry()
    const f=channel.index!.array
    channel.setIndex(Array.from(f.slice(0,12)).concat(Array.from(f.slice(24,30))))
    channel.clearGroups()
    return channel
  }
  if(k==='leaf')return leaflet()
  if(k==='disc')return new CylinderGeometry(.5,.5,1,36)
  if(k==='enamel')return new RoundedBoxGeometry(1,1,1,1,.078)
  return cube
}
function buildRun(c:Cells):Run{
  const count=c.records.length/capacity
  const matrix=new Float32Array(count*16),rgb=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    const index=i*capacity
    for(let j=0;j<16;j++)matrix[i*16+j]=c.records[index+j]
    for(let j=0;j<3;j++)rgb[i*3+j]=c.records[index+16+j]
  }
  return {x:c.x,y:c.y,z:c.z,range:c.range,matrix,rgb}
}

export class Assembly extends Group{
  readonly colliders:Obstacle[]=[]
  readonly shopText=new Letterpress()
  private readonly materials=finishes()
  private readonly parts=new Map<Primitive,Map<string,Cells>>()
  private readonly sheets=new Map<Surface,Planes>()
  private readonly batches:Instances[]=[]
  private readonly ownedGeometry=new Set<BufferGeometry>()
  private readonly textures=new Set<Texture>()
  private last=new Vector3(Infinity,Infinity,Infinity)
  private released=false
  private previousNight=-1
  private previousWet=-1
  constructor(){
    super()
    this.name='Jardim Hang Kei · Roma'
  }
  sheet(k:Surface){
    let g=this.sheets.get(k)
    if(!g){g=new Planes();this.sheets.set(k,g)}
    return g
  }
  element(k:Primitive,x:number,y:number,z:number,w:number,h:number,d:number,hex:number,
          yaw:number,range=0,roll=0,pitch=0){
    let groups=this.parts.get(k)
    if(!groups){groups=new Map();this.parts.set(k,groups)}
    const cx=range?Math.floor(x/8)*8+4:0
    const cy=range?Math.floor(y/8)*8+4:0
    const cz=range?Math.floor(z/8)*8+4:0
    const id=range?cx+'/'+cy+'/'+cz+'/'+range:'fixed'
    let cell=groups.get(id)
    if(!cell){cell={x:cx,y:cy,z:cz,range,records:[]};groups.set(id,cell)}
    const color=linear(hex)
    if(roll===0&&pitch===0){
      const co=Math.cos(yaw),si=Math.sin(yaw)
      cell.records.push(w*co,0,-w*si,0,0,h,0,0,d*si,0,d*co,0,x,y,z,1,color.r,color.g,color.b)
    }else{
      v.makeRotationFromEuler(rot.set(pitch,yaw,roll,'YXZ'))
      v.scale(pos.set(w,h,d));v.setPosition(x,y,z)
      cell.records.push(...v.elements,color.r,color.g,color.b)
    }
  }
  private upload(b:Instances,camera:Vector3,initial=false){
    let change=initial
    for(let i=0;i<b.runs.length;i++){
      const cell=b.runs[i]
      if(!cell.range)continue
      const visible=(camera.x-cell.x)**2+(camera.y-cell.y)**2+(camera.z-cell.z)**2<(cell.range+7)**2?1:0
      if(b.mask[i]!==visible){b.mask[i]=visible;change=true}
    }
    if(!change)return
    const mesh=b.mesh
    let count=0
    for(let i=0;i<b.runs.length;i++){
      const run=b.runs[i]
      if(run.range&&!b.mask[i])continue
      if(run.range||initial){
        mesh.instanceMatrix.array.set(run.matrix,count*16)
        mesh.instanceColor!.array.set(run.rgb,count*3)
      }
      count+=run.rgb.length/3
    }
    if(initial||count>b.fixed){
      const from=initial?0:b.fixed
      for(const a of [mesh.instanceMatrix,mesh.instanceColor!]){
        a.clearUpdateRanges();a.addUpdateRange(from*a.itemSize,(count-from)*a.itemSize)
        a.needsUpdate=true
      }
    }
    mesh.count=count;mesh.visible=count>0
  }
  finish(){
    if(this.sheets.has('letters')){
      const t=this.shopText.print()
      if(t){
        this.materials.letters.map=t
        this.materials.letters.emissiveMap=t
      }else this.sheets.delete('letters')
    }
    const cube=new BoxGeometry()
    if(this.parts.size)this.ownedGeometry.add(cube)
    else cube.dispose()
    for(const [key,cells] of this.parts){
      const runs=Array.from(cells.values()).sort((a,b)=>a.range-b.range).map(buildRun)
      const count=runs.reduce((n,r)=>n+r.rgb.length/3,0)
      if(!count)continue
      const geom=shape(key,cube)
      this.ownedGeometry.add(geom)
      const mesh=new InstancedMesh(geom,this.materials[key],count)
      mesh.setColorAt(0,new Color(white))
      mesh.instanceMatrix.setUsage(StaticDrawUsage)
      mesh.instanceColor!.setUsage(StaticDrawUsage)
      mesh.name='hang-kei-'+key
      mesh.boundingSphere=new Sphere(new Vector3(70,25,-40),91)
      // Painted relief lies flat on the stone, which already casts the same shade.
      mesh.castShadow=key==='stone'||key==='enamel'
      mesh.receiveShadow=key!=='lantern'
      const fixed=runs[0]?.range===0?runs[0].rgb.length/3:0
      // The draw list need not read the lasting rows again.
      mesh.userData.fixedRows=fixed
      const b={mesh,runs,fixed,mask:new Uint8Array(runs.length)}
      this.upload(b,new Vector3(28,1.65,-6),true)
      this.batches.push(b);this.add(mesh)
    }
    this.parts.clear()
    for(const [key,sheet] of this.sheets){
      if(!sheet.idx.length)continue
      const geom=sheet.bake()
      this.ownedGeometry.add(geom)
      const mesh=new Mesh(geom,this.materials[key])
      mesh.name='hang-kei-'+key
      mesh.castShadow=key==='tile'||key==='ashlar'
      mesh.receiveShadow=key!=='letters'
      if(key==='clear')mesh.renderOrder=3
      if(key==='shade')mesh.renderOrder=2
      if(key==='bleed')mesh.renderOrder=4
      this.add(mesh)
    }
    this.sheets.clear()
    for(const mat of Object.values(this.materials)){
      for(const property of Object.values(mat)){
        if(property instanceof Texture)this.textures.add(property)
      }
    }
    this.userData.purpose='Independent visual reconstruction. Street release credit 0.'
    return this
  }
  update(camera:Vector3,night:number,wet:number){
    if(this.released)return
    if(this.last.distanceToSquared(camera)>2.25){
      for(const b of this.batches)this.upload(b,camera)
      this.last.copy(camera)
    }
    const mat=this.materials
    if(night!==this.previousNight){
      mat.life.emissiveIntensity=night*.69
      mat.lantern.emissiveIntensity=.48+night*2.6
      mat.letters.emissiveIntensity=.06+night*.83
      mat.bleed.opacity=.117+night*.370
      mat.clear.opacity=.49-night*.222
      mat.pane.envMapIntensity=1.58-night*1.39
      mat.life.envMapIntensity=1.34-night*1.18
      mat.clear.envMapIntensity=1.33-night*1.18
      this.previousNight=night
    }
    if(wet!==this.previousWet){
      mat.tile.roughness=.76-.28*wet
      mat.stone.roughness=.64-.29*wet
      mat.ashlar.roughness=.71-.30*wet
      mat.metal.roughness=.39-.16*wet
      mat.clear.roughness=.038-.015*wet
      this.previousWet=wet
    }
  }
  dispose(){
    if(this.released)return
    this.released=true
    for(const b of this.batches)b.mesh.dispose()
    for(const g of this.ownedGeometry)g.dispose()
    for(const tex of this.textures)tex.dispose()
    for(const mat of Object.values(this.materials))mat.dispose()
    this.ownedGeometry.clear();this.textures.clear();this.batches.length=0
    this.clear()
  }
}

/** Face-local u increases along the street. Positive d is out of the wall. */
export class Face{
  readonly owner:Assembly
  readonly x:number
  readonly z:number
  readonly length:number
  readonly yaw:number
  readonly c:number
  readonly s:number
  constructor(owner:Assembly,[x,z]:Point,[x2,z2]:Point){
    this.owner=owner;this.x=x;this.z=z
    this.length=Math.hypot(x2-x,z2-z)
    this.c=(x2-x)/this.length;this.s=(z2-z)/this.length
    this.yaw=Math.atan2(-this.s,this.c)
  }
  point(u:number,y:number,d:number):P{
    return [this.x+this.c*u-this.s*d,y,this.z+this.s*u+this.c*d]
  }
  basis(u:number,d:number,turn:number){
    const [x,,z]=this.point(u,0,d)
    return new Face(this.owner,[x,z],[x+Math.cos(this.yaw+turn),z-Math.sin(this.yaw+turn)])
  }
  part(kind:Primitive,u:number,y:number,d:number,w:number,h:number,t:number,hex:number,range=0,roll=0,pitch=0){
    if(kind==='pane'||kind==='life')d+=t*.5
    const x=this.x+this.c*u-this.s*d,z=this.z+this.s*u+this.c*d
    this.owner.element(kind,x,y,z,w,h,t,hex,this.yaw,range,roll,pitch)
  }
  /** Dressed panel with mitred corners. d is the finished face, all depth runs into the pier. */
  slab(u:number,y:number,d:number,w:number,h:number,depth:number,color:number,bevel=.008){
    const out=this.owner.sheet('ashlar')
    const r=Math.min(bevel,w*.2,h*.2,depth*.45)
    const ring=(e:number,z:number)=>[
      this.point(u-w*.5+e,y-h*.5+e,z),this.point(u+w*.5-e,y-h*.5+e,z),
      this.point(u+w*.5-e,y+h*.5-e,z),this.point(u-w*.5+e,y+h*.5-e,z),
    ]
    const front=ring(r,d),rim=ring(0,d-r),back=ring(0,d-depth)
    // A consistent texel pitch independent of aspect. Adjacent courses are separate stone cuts.
    const sx=(u-w*.5)%1.6+y*.39,sy=(y-h*.5)%1.6+u*.23
    const uv=(a:number,b:number)=>[sx/1.6,sy/1.6,(sx+a)/1.6,(sy+b)/1.6]
    out.add(front[0],front[1],front[2],front[3],color,uv(w-2*r,h-2*r),[.93,.94,1,.98])
    out.add(back[1],back[0],back[3],back[2],color,uv(w,h))
    for(let i=0;i<4;i++){
      const j=(i+1)%4,wide=i%2?h:w
      out.add(rim[i],rim[j],front[j],front[i],color,uv(wide,r*Math.SQRT2),[.73,.73,1,1])
      out.add(back[i],back[j],rim[j],rim[i],color,uv(wide,depth-r),[.58,.58,.89,.89])
    }
  }
  wall(a:number,b:number,low:number,high:number,d:number,color:number,shade:readonly number[]=[.9,.92,1,.99]){
    this.owner.sheet('tile').add(
      this.point(a,low,d),this.point(b,low,d),this.point(b,high,d),this.point(a,high,d),color,
      [a/2.112,low/2.112,b/2.112,high/2.112],shade)
  }
  plane(k:Surface,a:number,b:number,low:number,high:number,d:number,hex:number,shade:readonly number[]=[1,1,1,1]){
    this.owner.sheet(k).add(this.point(a,low,d),this.point(b,low,d),this.point(b,high,d),this.point(a,high,d),hex,zeroUV,shade)
  }
  pane(u:number,y:number,d:number,w:number,h:number,hex=0xa4c8d1){
    this.plane('clear',u-w/2,u+w/2,y-h/2,y+h/2,d,hex,[.45,.60,.99,.87])
  }
  glyph(u:number,y:number,d:number,w:number,h:number,mark:Glyph){
    const uv=this.owner.shopText.add(mark)
    this.owner.sheet('letters').add(
      this.point(u-w/2,y-h/2,d),this.point(u+w/2,y-h/2,d),
      this.point(u+w/2,y+h/2,d),this.point(u-w/2,y+h/2,d),white,uv)
  }
  obstacle(u:number,d:number,width:number,depth:number,height=3.95,base=0){
    const [x,,z]=this.point(u,0,d)
    const box:Obstacle={x,z,width,depth,height,base,yaw:this.yaw}
    this.owner.colliders.push(box)
    return box
  }
  /** Shading belongs to the structure and is independent of the realtime sun direction. */
  wash(a:number,b:number,lo:number,hi:number,d:number,kind:'shadow'|'minerals'|'edge'|'light'='shadow',power=.45){
    const uv=kind==='shadow'?[.008,.008,.492,.492]:kind==='minerals'?[.008,.508,.492,.992]:
      kind==='edge'?[.508,.508,.992,.992]:zeroUV
    const key=kind==='light'?'bleed':'shade'
    this.owner.sheet(key).add(this.point(a,lo,d),this.point(b,lo,d),this.point(b,hi,d),this.point(a,hi,d),
      kind==='light'?0xffffff:kind==='minerals'?0x503e2d:0x211f19,uv,[power,power,power,power])
  }
  contact(a:number,b:number,y:number,near:number,far:number,foot=false,luminous=false){
    const sheet=this.owner.sheet(luminous?'bleed':'shade')
    sheet.add(this.point(a,y,far),this.point(b,y,far),this.point(b,y,near),this.point(a,y,near),
      luminous?0xffdbb2:0x151716,luminous?zeroUV:foot?[.508,.008,.992,.492]:[.008,.008,.492,.492])
  }
  /** Six-sided recess from the back of the frame to the face, with hand-tuned occlusion. */
  reveal(a:number,b:number,lo:number,hi:number,front:number,back:number,hue:number){
    const f=this.owner.sheet('trim')
    const p=(u:number,y:number,d:number)=>this.point(u,y,d)
    f.add(p(a,lo,front),p(a,lo,back),p(a,hi,back),p(a,hi,front),hue,zeroUV,[.76,.42,.48,.85])
    f.add(p(b,lo,back),p(b,lo,front),p(b,hi,front),p(b,hi,back),hue,zeroUV,[.56,.78,.87,.48])
    f.add(p(a,lo,front),p(b,lo,front),p(b,lo,back),p(a,lo,back),tint(hue,1.06),zeroUV,[1,1,.58,.54])
    f.add(p(a,hi,back),p(b,hi,back),p(b,hi,front),p(a,hi,front),tint(hue,.75),zeroUV,[.49,.52,.78,.76])
  }
  /** Extruded rounded perimeter in the facade plane. */
  surround(u:number,y:number,d:number,w:number,h:number,r:number,border:number,depth:number,hue:number){
    const cuts=r>.36?9:5
    const ring=this.owner.sheet('trim')
    const loop:(readonly [number,number,number,number])[]=[]
    for(let side=0;side<4;side++)for(let j=0;j<=cuts;j++){
      const a=(side+j/cuts)*Math.PI/2
      const dx=Math.cos(a),dy=Math.sin(a)
      const x=u+((side===0||side===3)?1:-1)*(w/2-r)
      const z=y+(side<=1?1:-1)*(h/2-r)
      loop.push([x+r*dx,z+r*dy,dx,dy])
    }
    const at=(i:number,ex:number,push:number)=>{
      const [x,y,dx,dy]=loop[i%loop.length]
      return this.point(x-dx*ex,y-dy*ex,d+push)
    }
    const levels=[
      [0,-depth,.53],[0,-.036,.89],[.024,0,1.08],[border-.024,0,1],
      [border,-.027,.86],[border,-depth,.54],
    ]
    for(let i=0;i<loop.length;i++)for(let j=0;j<levels.length-1;j++){
      const [e,p,r0]=levels[j],[e1,p1,r1]=levels[j+1]
      ring.add(at(i,e,p),at(i+1,e,p),at(i+1,e1,p1),at(i,e1,p1),hue,zeroUV,[r0,r0,r1,r1])
    }
  }
}
