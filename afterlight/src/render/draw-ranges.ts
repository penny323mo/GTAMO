import {Matrix4,Mesh,MeshStandardMaterial,type BufferAttribute,type BufferGeometry,type Camera,type InstancedMesh,type Material,type Object3D} from 'three'

import {Cover,wallsOf} from './cover.ts'
import type {Obstacle} from '../sim/physics.ts'

// Street furniture, windows and railings are merged into meshes that span
// a whole block. Three keeps or drops each mesh as a unit, so one visible
// corner submitted everything. Here each mesh remembers the bounds of its
// consecutive rows, and a draw submits only the runs inside that camera.
// Data, order, materials and the number of state changes stay the same.
const grain=450,pieces=160,least=600
// A selection stays valid while the camera moves less than this.
const drift=1.5,turn=4*Math.PI/180
type Chunks={size:number;n:number;box:Float32Array;long:Float32Array;thick:Float32Array;rows:number;position:unknown;index:unknown;instances:unknown;versions:number[]}
type Params={vertexCount:number;firstVertex:number;instanceCount:number;firstInstance:number}
type Pass=Record<'setPipeline'|'setBindGroup'|'setIndexBuffer'|'setVertexBuffer'|'setStencilReference'|'setBlendConstant'|'drawIndexed'|'draw',(...a:any[])=>void>
type RenderObject={object:Object3D;material:Material;geometry:BufferGeometry;camera:Camera;context?:{height?:number};getIndex():BufferAttribute|null;getIndirect():unknown}
type Kept={epoch:number;chunks:Chunks;limit:number;sum:number;runs:number[];world:Matrix4}
type Eye={epoch:number;clip:Matrix4;world:Matrix4;stamp:Matrix4;lens:Matrix4;height:number;ortho:boolean;cover?:Cover;origin?:number[];solids?:unknown;kept:WeakMap<Object3D,Kept>}
type Info={update(object:Object3D,count:number,instances:number):void}
type Backend={isWebGPUBackend?:boolean;_draw?:(...a:any[])=>void}

const matrix=new Matrix4()
function grow(box:Float32Array,k:number,x:number,y:number,z:number){
  if(x<box[k])box[k]=x
  if(y<box[k+1])box[k+1]=y
  if(z<box[k+2])box[k+2]=z
  if(x>box[k+3])box[k+3]=x
  if(y>box[k+4])box[k+4]=y
  if(z>box[k+5])box[k+5]=z
}
/** before: the last reading of a mesh whose first rows never change, as told by userData.fixedRows. */
export function chunksOf(mesh:Mesh,before?:Chunks):Chunks{
  const g=mesh.geometry,p=g.attributes.position as BufferAttribute,index=g.index
  const inst=(mesh as InstancedMesh).isInstancedMesh?mesh as InstancedMesh:undefined
  // Rows are instances, or triangles of a single merged mesh.
  // Instances past the count are spare room, often ten times what is shown.
  const rows=inst?Math.min(inst.instanceMatrix.count,Math.max(0,inst.count)):Math.floor((index?.count??p.count)/3)
  const weight=inst?(index?.count??p.count)/3:1
  const size=Math.max(1,Math.round(grain/weight),Math.ceil(rows/pieces)),n=Math.ceil(rows/size),box=new Float32Array(n*6)
  // Largest row in each chunk: its length, and the wider of its other sides.
  const long=new Float32Array(n),thick=new Float32Array(n)
  const stay=Number(mesh.userData.fixedRows)||0,same=inst&&before&&before.size===size&&before.position===p&&before.index===index&&before.instances===inst.instanceMatrix&&before.versions[0]===p.version
  const kept=same?Math.min(n,Math.floor(Math.min(stay,before.rows)/size)):0
  if(kept){box.set(before!.box.subarray(0,kept*6));long.set(before!.long.subarray(0,kept));thick.set(before!.thick.subarray(0,kept))}
  for(let k=kept*6;k<n*6;k+=6){box.fill(Infinity,k,k+3);box.fill(-Infinity,k+3,k+6)}
  if(inst){
    if(!g.boundingBox)g.computeBoundingBox()
    const {min,max}=g.boundingBox!
    const c=[(min.x+max.x)/2,(min.y+max.y)/2,(min.z+max.z)/2],h=[(max.x-min.x)/2,(max.y-min.y)/2,(max.z-min.z)/2]
    const m=inst.instanceMatrix.array
    for(let i=kept*size;i<rows;i++){
      const o=i*16,k=Math.floor(i/size)*6
      const x=m[o]*c[0]+m[o+4]*c[1]+m[o+8]*c[2]+m[o+12],y=m[o+1]*c[0]+m[o+5]*c[1]+m[o+9]*c[2]+m[o+13],z=m[o+2]*c[0]+m[o+6]*c[1]+m[o+10]*c[2]+m[o+14]
      const sx=2*h[0]*Math.hypot(m[o],m[o+1],m[o+2]),sy=2*h[1]*Math.hypot(m[o+4],m[o+5],m[o+6]),sz=2*h[2]*Math.hypot(m[o+8],m[o+9],m[o+10])
      const top=Math.max(sx,sy,sz),j=k/6
      long[j]=Math.max(long[j],top);thick[j]=Math.max(thick[j],Math.max(Math.min(sx,sy),Math.min(Math.max(sx,sy),sz)))
      const a=Math.abs(m[o])*h[0]+Math.abs(m[o+4])*h[1]+Math.abs(m[o+8])*h[2]
      const b=Math.abs(m[o+1])*h[0]+Math.abs(m[o+5])*h[1]+Math.abs(m[o+9])*h[2]
      const d=Math.abs(m[o+2])*h[0]+Math.abs(m[o+6])*h[1]+Math.abs(m[o+10])*h[2]
      grow(box,k,x-a,y-b,z-d);grow(box,k,x+a,y+b,z+d)
    }
  }else{
    const q=new Float64Array(9),flat=(p as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute||p.normalized||p.itemSize!==3?undefined:p.array,order=index?.array
    for(let i=0;i<rows;i++){
      const j=Math.floor(i/size)
      for(let e=0;e<3;e++){
        const v=order?order[i*3+e]:i*3+e
        if(flat)grow(box,j*6,q[e*3]=flat[v*3],q[e*3+1]=flat[v*3+1],q[e*3+2]=flat[v*3+2])
        else grow(box,j*6,q[e*3]=p.getX(v),q[e*3+1]=p.getY(v),q[e*3+2]=p.getZ(v))
      }
      const ax=q[3]-q[0],ay=q[4]-q[1],az=q[5]-q[2],bx=q[6]-q[0],by=q[7]-q[1],bz=q[8]-q[2]
      const side=Math.max(Math.hypot(ax,ay,az),Math.hypot(bx,by,bz),Math.hypot(bx-ax,by-ay,bz-az))
      const area=Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)
      long[j]=Math.max(long[j],side);thick[j]=Math.max(thick[j],side?area/side:0)
    }
  }
  return {size,n,box,long,thick,rows,position:p,index,instances:inst?.instanceMatrix,versions:[p.version,index?.version??0,inst?.instanceMatrix.version??0]}
}

/** Six planes, already in the mesh's own space, as x y z w rows. */
export function localPlanes(out:Float64Array,clip:Matrix4,world:Matrix4){
  const e=matrix.multiplyMatrices(clip,world).elements
  // Near uses the looser -w <= z form, which holds for either depth range.
  for(let k=0;k<6;k++){
    const row=k>>1,s=k&1?-1:1
    for(let j=0;j<4;j++)out[k*4+j]=e[j*4+3]+s*e[j*4+row]
  }
  return out
}
const cache=new WeakMap<Object3D,Chunks>()
/** Everything the first picture of a group would have to find out about its
 * meshes, found out beforehand, one mesh at a time. */
export function* measureRanges(group:Object3D):Generator<void,void>{
  const meshes:Mesh[]=[]
  group.traverse(o=>{if((o as Mesh).isMesh&&!(o as {isSkinnedMesh?:boolean}).isSkinnedMesh&&!(o as {isBatchedMesh?:boolean}).isBatchedMesh&&(o as Mesh).geometry.attributes.position)meshes.push(o as Mesh)})
  for(const mesh of meshes){
    const g=mesh.geometry
    if(!g.boundingBox){g.computeBoundingBox();yield}
    if(!g.boundingSphere){g.computeBoundingSphere();yield}
    if(!mesh.visible||!mesh.frustumCulled)continue
    const inst=(mesh as InstancedMesh).isInstancedMesh?mesh as InstancedMesh:undefined
    if(inst){if(!inst.boundingSphere){inst.computeBoundingSphere();yield}if(!inst.count)continue}
    if((g.index?.count??g.attributes.position.count)/3*(inst?.count??1)<least)continue
    cache.set(mesh,chunksOf(mesh));yield
  }
}
const pad=drift+.03
/** Pixels per metre at unit depth, the clip-space depth row, and the size
 * in pixels below which a row leaves no usable mark. */
export type Detail={scale:number;w:Float64Array;long:number;thick:number}
export function visibleRuns(c:Chunks,planes:Float64Array,limit:number,out:number[],detail?:Detail,hidden?:(box:Float32Array,k:number)=>boolean){
  out.length=0
  const {box,size}=c
  let end=-1
  for(let i=0;i<c.n;i++){
    const from=i*size
    if(from>=limit)break
    const k=i*6
    let inside=true
    for(let q=0;q<24;q+=4){
      const a=planes[q],b=planes[q+1],d=planes[q+2]
      const x=a>0?box[k+3]+pad:box[k]-pad,y=b>0?box[k+4]+pad:box[k+1]-pad,z=d>0?box[k+5]+pad:box[k+2]-pad
      if(a*x+b*y+d*z+planes[q+3]<0){inside=false;break}
    }
    if(!inside)continue
    if(detail){
      const {w}=detail
      const depth=w[0]*(w[0]>0?box[k]:box[k+3])+w[1]*(w[1]>0?box[k+1]:box[k+4])+w[2]*(w[2]>0?box[k+2]:box[k+5])+w[3]
      if(depth>0){
        const px=detail.scale/depth
        if(c.long[i]*px<detail.long||c.thick[i]*px<detail.thick)continue
      }
    }
    if(hidden?.(box,k))continue
    const to=Math.min(limit,from+size)
    // Neighbours share one call. A short gap costs less than another call.
    if(end>=0&&from-end<=size*2){out[out.length-1]=to}
    else out.push(from,to)
    end=to
  }
  return out
}

function covered(o:RenderObject){
  const mesh=o.object as Mesh,m=o.material as MeshStandardMaterial&{positionNode?:unknown},g=o.geometry
  return (mesh as {isMesh?:boolean}).isMesh&&!(mesh as {isSkinnedMesh?:boolean}).isSkinnedMesh&&!(mesh as {isBatchedMesh?:boolean}).isBatchedMesh&&
    mesh.frustumCulled&&!m.displacementMap&&!m.positionNode&&!m.wireframe&&!(mesh as InstancedMesh).morphTexture&&
    !g.morphAttributes.position?.length&&!(g as {isInstancedBufferGeometry?:boolean}).isInstancedBufferGeometry
}

/** Forwards state to the live encoder and expands one draw into its runs. */
class Runs implements Pass{
  live!:Pass
  runs:number[]=[]
  instanced=false
  setPipeline(a:unknown){this.live.setPipeline(a)}
  setBindGroup(a:number,b:unknown){this.live.setBindGroup(a,b)}
  setIndexBuffer(a:unknown,b:unknown){this.live.setIndexBuffer(a,b)}
  setVertexBuffer(a:number,b:unknown){this.live.setVertexBuffer(a,b)}
  setStencilReference(a:number){this.live.setStencilReference(a)}
  setBlendConstant(a:unknown){this.live.setBlendConstant(a)}
  drawIndexed(count:number,instances:number,first:number){
    const r=this.runs
    for(let i=0;i<r.length;i+=2)
      if(this.instanced)this.live.drawIndexed(count,r[i+1]-r[i],first,0,r[i])
      else this.live.drawIndexed((r[i+1]-r[i])*3,instances,r[i]*3,0,0)
  }
  draw(count:number,instances:number,first:number){
    const r=this.runs
    for(let i=0;i<r.length;i+=2)
      if(this.instanced)this.live.draw(count,r[i+1]-r[i],first,r[i])
      else this.live.draw((r[i+1]-r[i])*3,instances,r[i]*3,0)
  }
}

export function installDrawRanges(renderer:object){
  const backend=(renderer as {backend?:Backend}).backend
  const draw=backend?._draw
  // The hook is private to the pinned Three version. Without it, or on the
  // WebGL backend, everything is submitted as before.
  if(!backend?.isWebGPUBackend||typeof draw!=='function')return
  let left=Infinity
  const late=new WeakMap<Object3D,number>()
  /** A whole district turning up at once would be measured in one picture. Big
   * meshes take turns; until its turn a mesh is simply drawn complete. */
  const mayMeasure=(mesh:Mesh,rows:number)=>{
    if(rows<1500||left>0)return true
    const n=(late.get(mesh)??0)+1;late.set(mesh,n)
    return n>40
  }
  const control={enabled:true,
    /** A new picture begins: milliseconds it may spend on measuring. */
    begin(ms=2.5){left=ms},
    /** Solids of the district. Whatever they hide is not submitted. */
    solids:undefined as readonly Obstacle[]|undefined,occlusion:true,view:{long:.9,thick:.2},shadow:{long:2,thick:1}}
  const detail:Detail={scale:0,w:new Float64Array(4),long:0,thick:0}
  const planes=new Float64Array(24),clip=new Matrix4(),pass=new Runs(),quiet:Info={update(){}}
  const eyes=new WeakMap<Camera,Eye>()
  let known:readonly Obstacle[]|undefined,walls:ReturnType<typeof wallsOf>=[]
  const rest=new Matrix4(),moved=new Float32Array(6)
  function hider(cover:Cover,world:Matrix4){
    if(world.equals(rest))return (box:Float32Array,k:number)=>cover.hides(box,k)
    const m=world.elements
    return (box:Float32Array,k:number)=>{
      for(let r=0;r<3;r++){
        let mid=m[12+r],half=0
        for(let c=0;c<3;c++){mid+=m[c*4+r]*(box[k+c]+box[k+3+c])/2;half+=Math.abs(m[c*4+r])*(box[k+3+c]-box[k+c])/2}
        moved[r]=mid-half;moved[r+3]=mid+half
      }
      return cover.hides(moved)
    }
  }
  function look(camera:Camera,height:number){
    let e=eyes.get(camera)
    const m=camera.matrixWorld.elements,p=camera.projectionMatrix.elements
    if(e){
      if(e.solids===(e.ortho||!control.occlusion?undefined:control.solids)&&e.stamp.equals(camera.matrixWorld)&&e.lens.equals(camera.projectionMatrix)&&e.height===height)return e
      const r=e.world.elements,q=e.lens.elements
      const ahead=m[8]*r[8]+m[9]*r[9]+m[10]*r[10],above=m[4]*r[4]+m[5]*r[5]+m[6]*r[6]
      const near=e.solids===(e.ortho||!control.occlusion?undefined:control.solids)&&Math.hypot(m[12]-r[12],m[13]-r[13],m[14]-r[14])<drift&&Math.min(ahead,above)>Math.cos(turn)&&e.height===height
      if(near&&(e.ortho?q.every((v,i)=>v===p[i]):Math.abs(p[0]/q[0]-1)<.03&&Math.abs(p[5]/q[5]-1)<.03)){e.stamp.copy(camera.matrixWorld);return e}
    }else{
      e={epoch:0,clip:new Matrix4(),world:new Matrix4(),stamp:new Matrix4(),lens:new Matrix4(),height:0,ortho:!!(camera as {isOrthographicCamera?:boolean}).isOrthographicCamera,kept:new WeakMap()}
      eyes.set(camera,e)
    }
    e.epoch++;e.height=height
    e.world.copy(camera.matrixWorld);e.stamp.copy(camera.matrixWorld);e.lens.copy(camera.projectionMatrix)
    // Widen the view by the permitted turn and zoom.
    clip.copy(camera.projectionMatrix)
    if(!e.ortho)for(const i of [0,5]){
      const half=Math.atan(1/clip.elements[i])+turn*1.45
      clip.elements[i]=.97/Math.tan(Math.min(1.5,half))
    }
    e.clip.multiplyMatrices(clip,camera.matrixWorldInverse)
    if(!e.ortho&&control.occlusion&&control.solids){
      if(control.solids!==known){known=control.solids;walls=wallsOf(known)}
      const w=camera.matrixWorld.elements
      // Turning on the spot keeps the same cover.
      const o=e.origin
      if(!e.cover||!o||e.solids!==known||Math.hypot(w[12]-o[0],w[13]-o[1],w[14]-o[2])>.4){
        (e.cover??=new Cover(drift+.4)).build(walls,w[12],w[13],w[14]);e.origin=[w[12],w[13],w[14]]
      }
      e.solids=known
    }else e.solids=undefined
    return e
  }
  function select(o:RenderObject,mesh:Mesh,inst:InstancedMesh|undefined,params:Params,c:Chunks):Kept{
    const e=look(o.camera,o.context?.height??0),limit=inst?params.instanceCount:Math.floor(params.vertexCount/3)
    let k=e.kept.get(mesh)
    if(k&&k.epoch===e.epoch&&k.chunks===c&&k.limit===limit&&k.world.equals(mesh.matrixWorld))return k
    if(!k){k={epoch:0,chunks:c,limit,sum:0,runs:[],world:new Matrix4()};e.kept.set(mesh,k)}
    k.epoch=e.epoch;k.chunks=c;k.limit=limit;k.world.copy(mesh.matrixWorld)
    const cut=e.ortho?control.shadow:control.view,world=mesh.matrixWorld.elements
    const stretch=Math.max(1,Math.hypot(world[0],world[1],world[2]),Math.hypot(world[4],world[5],world[6]),Math.hypot(world[8],world[9],world[10]))
    detail.long=cut.long;detail.thick=cut.thick
    detail.scale=stretch*e.lens.elements[5]*e.height/2
    // localPlanes leaves clip * world in the shared matrix.
    localPlanes(planes,e.clip,mesh.matrixWorld)
    for(let j=0;j<4;j++)detail.w[j]=matrix.elements[j*4+3]
    visibleRuns(c,planes,limit,k.runs,limit*(inst?params.vertexCount/3:1)<least?undefined:detail,e.solids?hider(e.cover!,mesh.matrixWorld):undefined)
    k.sum=0
    for(let i=0;i<k.runs.length;i+=2)k.sum+=k.runs[i+1]-k.runs[i]
    return k
  }
  backend._draw=function(o:RenderObject,info:Info,data:unknown,pipeline:unknown,bindings:unknown,buffers:unknown,params:Params,encoder:Pass,sets:unknown,slot?:number){
    const mesh=o.object as Mesh,inst=(mesh as InstancedMesh).isInstancedMesh?mesh as InstancedMesh:undefined
    // Small meshes are only worth a test against the buildings.
    const small=params.vertexCount/3*params.instanceCount<least
    if(!control.enabled||mesh.userData.restless||small&&(!control.solids||!control.occlusion||(o.camera as {isOrthographicCamera?:boolean}).isOrthographicCamera)||(o.camera as {isArrayCamera?:boolean}).isArrayCamera||!covered(o)||o.getIndirect())
      return draw.call(this,o,info,data,pipeline,bindings,buffers,params,encoder,sets,slot)
    const g=o.geometry,p=g.attributes.position as BufferAttribute,index=g.index
    let c=cache.get(mesh)
    if(!c||c.position!==p||c.index!==index||c.instances!==inst?.instanceMatrix||c.versions[0]!==p.version||
      c.versions[1]!==(index?.version??0)||c.versions[2]!==(inst?.instanceMatrix.version??0)||inst&&c.rows<params.instanceCount){
      if(!mayMeasure(mesh,inst?params.instanceCount:params.vertexCount/3))return draw.call(this,o,info,data,pipeline,bindings,buffers,params,encoder,sets,slot)
      const t=performance.now()
      c=chunksOf(mesh,c);cache.set(mesh,c);late.delete(mesh);left-=performance.now()-t
    }
    const whole=inst?params.firstVertex===0:params.firstVertex===0&&params.vertexCount<=c.rows*3
    if(!whole)return draw.call(this,o,info,data,pipeline,bindings,buffers,params,encoder,sets,slot)
    const kept=select(o,mesh,inst,params,c),sum=kept.sum
    if(!sum)return
    if(sum===kept.limit)return draw.call(this,o,info,data,pipeline,bindings,buffers,params,encoder,sets,slot)
    pass.runs=kept.runs
    pass.live=encoder;pass.instanced=!!inst
    draw.call(this,o,quiet,data,pipeline,bindings,buffers,params,pass,sets,slot)
    if(inst)info.update(mesh,params.vertexCount,sum);else info.update(mesh,sum*3,params.instanceCount)
  }
  return control
}
