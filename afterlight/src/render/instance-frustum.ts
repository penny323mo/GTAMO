import {Box3,BufferAttribute,Matrix4,type InstancedMesh} from 'three'

/** For rigid, undisplaced batches. A single large sphere spans empty space
 * between instances. Three passes a different frustum for each camera and
 * shadow map, so this test must not change visibility or the instance list. */
export function cullRigidInstances(mesh:InstancedMesh){
  const original=mesh.intersectsFrustum
  const local=new Box3(),world=new Box3(),matrix=new Matrix4()
  let source:BufferAttribute|undefined,version=-1
  const intersects:typeof original=frustum=>{
    if(mesh.count===0)return false
    const position=mesh.geometry.attributes.position
    if(!(position instanceof BufferAttribute)||mesh.morphTexture||mesh.geometry.morphAttributes.position?.length)return true
    if(source!==position||version!==position.version){
      local.setFromBufferAttribute(position)
      source=position;version=position.version
    }
    // Re-read live slots even when the count is unchanged. The vegetation
    // pass compacts them and setMatrixAt alone does not increment version.
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      matrix.premultiply(mesh.matrixWorld)
      world.copy(local).applyMatrix4(matrix).expandByScalar(.01)
      if(frustum.intersectsBox(world))return true
    }
    return false
  }
  function release(){
    mesh.removeEventListener('dispose',release)
    if(mesh.intersectsFrustum===intersects)mesh.intersectsFrustum=original
  }
  mesh.intersectsFrustum=intersects
  mesh.addEventListener('dispose',release)
}
