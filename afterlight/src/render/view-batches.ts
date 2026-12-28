import {Box3,FrontSide,WebGPUCoordinateSystem,Frustum,InstancedMesh,Matrix4,MeshStandardMaterial,type Camera,type Object3D,type Scene} from 'three'

// Only opt in producers that overwrite every active slot on each update.
// The producer is authoritative. Geometry, materials and GPU buffer identities
// stay in place. A turn never depends on the previous crop.
const sources=new WeakMap<InstancedMesh,ViewSlots>()
const matrix=new Matrix4(),item=new Box3()
function supported(mesh:InstancedMesh){
  const mat=mesh.material
  return !mesh.castShadow&&mesh.frustumCulled&&!mesh.morphTexture&&
    !mesh.geometry.morphAttributes.position?.length&&mat instanceof MeshStandardMaterial&&
    !mat.displacementMap&&!mat.transparent
}
class ViewSlots {
  readonly mesh:InstancedMesh
  private transforms=new Float32Array(0)
  private colours=new Float32Array(0)
  private groups:Box3[]=[]
  private mask=new Uint8Array(0)
  private packed=false
  private length=0
  private span=1
  private chunks=0
  constructor(mesh:InstancedMesh){
    this.mesh=mesh
    mesh.addEventListener('dispose',this.release)
  }
  release=()=>{
    const mesh=this.mesh
    mesh.removeEventListener('dispose',this.release)
    sources.delete(mesh)
    this.restore()
  }
  private restore(){
    if(this.packed)this.emit(true)
    else this.mesh.count=this.length
  }
  capture(){
    const mesh=this.mesh,geo=mesh.geometry
    this.packed=false
    this.length=mesh.count
    if(!geo.boundingBox)geo.computeBoundingBox()
    const local=geo.boundingBox!
    if(this.transforms.length<this.length*16)this.transforms=new Float32Array(mesh.instanceMatrix.array.length)
    this.transforms.set(mesh.instanceMatrix.array.subarray(0,this.length*16))
    if(mesh.instanceColor){
      if(this.colours.length<this.length*3)this.colours=new Float32Array(mesh.instanceColor.array.length)
      this.colours.set(mesh.instanceColor.array.subarray(0,this.length*3))
    }
    // Neighbouring facade parts share a box. Expensive trees get one apiece.
    const count=geo.index?.count??geo.attributes.position.count
    this.span=count<=48?8:count<=144?4:1
    this.chunks=Math.ceil(this.length/this.span)
    if(this.mask.length<this.chunks)this.mask=new Uint8Array(this.chunks)
    this.mask.fill(1,0,this.chunks)
    for(let i=0;i<this.chunks;i++){
      const bounds=this.groups[i]??=new Box3()
      bounds.makeEmpty()
      for(let j=i*this.span;j<Math.min(this.length,(i+1)*this.span);j++){
        matrix.fromArray(this.transforms,j*16)
        bounds.union(item.copy(local).applyMatrix4(matrix))
      }
      bounds.expandByScalar(.03)
    }
  }
  private emit(all=false){
    const {mesh,span,length}=this
    if(all)this.mask.fill(1,0,this.chunks)
    let n=0
    for(let i=0;i<this.chunks;){
      if(!this.mask[i]){i++;continue}
      const start=i*span
      while(i<this.chunks&&this.mask[i])i++
      const end=Math.min(length,i*span)
      mesh.instanceMatrix.array.set(this.transforms.subarray(start*16,end*16),n*16)
      if(mesh.instanceColor)mesh.instanceColor.array.set(this.colours.subarray(start*3,end*3),n*3)
      n+=end-start
    }
    mesh.count=n
    this.packed=n!==length
    if(n)for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
      if(!a)continue
      a.clearUpdateRanges()
      a.addUpdateRange(0,n*a.itemSize)
      a.needsUpdate=true
    }
  }
  project(f:Frustum,gpu:boolean){
    const {mesh}=this
    if(!supported(mesh)){
      this.restore()
      return
    }
    // Three can query this sphere after projection. Keep the complete bound
    // for the next camera, including when the current selection is empty.
    if(!mesh.boundingSphere)mesh.computeBoundingSphere()
    const world=mesh.matrixWorld
    const fixed=world.equals(identity)
    // On WebGPU, renumbering trunks, poles and opaque two-sided plants
    // changed fine edge pixels in frozen views. Keep these original rows
    // intact and skip only the off-screen tail, without a buffer upload.
    const mat=mesh.material
    if(gpu&&(!mesh.instanceColor||(mat instanceof MeshStandardMaterial&&mat.side!==FrontSide&&!mat.alphaTest))){
      if(this.packed)this.restore()
      let n=this.chunks
      for(;n>0;n--){
        const local=this.groups[n-1]
        if(f.intersectsBox(fixed?local:item.copy(local).applyMatrix4(world)))break
      }
      mesh.count=Math.min(this.length,n*this.span)
      return
    }
    if(!this.packed)mesh.count=this.length
    let changed=false
    for(let i=0;i<this.chunks;i++){
      const local=this.groups[i]
      const inside=f.intersectsBox(fixed?local:item.copy(local).applyMatrix4(world))?1:0
      if(inside!==this.mask[i]){this.mask[i]=inside;changed=true}
    }
    if(changed)this.emit()
  }
}
const identity=new Matrix4()

export function captureInstances(mesh:InstancedMesh){
  let slot=sources.get(mesh)
  if(!slot){
    if(!supported(mesh)||mesh.count<12)return
    slot=new ViewSlots(mesh)
    sources.set(mesh,slot)
  }
  slot.capture()
}

// Scene.onBeforeRender runs after world transforms have been refreshed.
// Use the actual projection, including reorientation and the arrival passes.
export function viewBatches(scene:Scene,camera:Camera){
  const frustum=new Frustum(),clip=new Matrix4()
  const visit=(o:Object3D)=>{
    if(o instanceof InstancedMesh)sources.get(o)?.project(frustum,camera.coordinateSystem===WebGPUCoordinateSystem)
  }
  return ()=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    scene.traverseVisible(visit)
  }
}
