import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ArrayCamera,Box3,BoxGeometry,Frustum,FrustumArray,Group,InstancedMesh,Matrix4,MeshStandardMaterial,OrthographicCamera,Sphere,Vector3} from 'three'
import {cullRigidInstances} from '../src/render/instance-frustum.ts'

function lens(x=0){
 const c=new OrthographicCamera(-2,2,2,-2,.01,20)
 c.position.set(x,0,5);c.updateMatrixWorld()
 return c
}
function view(x=0){
 const c=lens(x)
 return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
}
function fixture(t){
 const mesh=new InstancedMesh(new BoxGeometry(1,1,1),new MeshStandardMaterial(),2)
 const parent=new Group()
 parent.add(mesh)
 mesh.setMatrixAt(0,new Matrix4().makeTranslation(12,0,0))
 mesh.setMatrixAt(1,new Matrix4().makeTranslation(-12,0,0))
 mesh.instanceMatrix.needsUpdate=true
 // A stale sphere at a remote location must not reject a visible instance.
 mesh.boundingSphere=new Sphere(new Vector3(99,88,77),.01)
 mesh.boundingBox=new Box3(new Vector3(80,80,80),new Vector3(81,81,81))
 const native=mesh.intersectsFrustum
 cullRigidInstances(mesh)
 t.after(()=>{mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()})
 return {mesh,parent,native}
}

test('a pass never inherits another camera result, a stale sphere, or a previous instance count',t=>{
 const {mesh}=fixture(t),center=view(),left=view(-12),right=view(12)
 const copy=mesh.instanceMatrix.array.slice()
 for(let i=0;i<3;i++){
   assert.equal(mesh.intersectsFrustum(center),false)
   assert.equal(mesh.intersectsFrustum(right),true)
   assert.equal(mesh.intersectsFrustum(left),true)
   assert.equal(mesh.intersectsFrustum(center),false)
 }
 assert.deepEqual(mesh.instanceMatrix.array,copy)
 assert.equal(mesh.count,2)
 assert.equal(mesh.visible,true)
 mesh.count=1
 assert.equal(mesh.intersectsFrustum(left),false)
 mesh.count=0
 assert.equal(mesh.intersectsFrustum(right),false)
 mesh.count=2
 assert.equal(mesh.intersectsFrustum(left),true)
 const stereo=new FrustumArray().setFromArrayCamera(new ArrayCamera([lens(),lens(-12)]))
 assert.equal(mesh.intersectsFrustum(stereo),true)
})

test('same-count transforms, swapped buffers, parent transforms and instance rotations change the bounds',t=>{
 const {mesh,parent}=fixture(t),fr=view(),m=new Matrix4()
 const visible=()=>{parent.updateMatrixWorld(true);return mesh.intersectsFrustum(fr)}
 mesh.count=1
 assert.equal(visible(),false)
 mesh.setMatrixAt(0,m.identity())
 assert.equal(visible(),true)
 mesh.setMatrixAt(0,m.makeTranslation(5,0,0))
 mesh.instanceMatrix.needsUpdate=true
 assert.equal(visible(),false)
 parent.position.x=-5
 assert.equal(visible(),true)
 parent.position.x=0;parent.rotation.y=Math.PI/2
 assert.equal(visible(),true)
 parent.rotation.y=0;parent.scale.set(.2,2,.4)
 assert.equal(visible(),true)
 parent.scale.set(1,1,1)
 assert.equal(visible(),false)
 const original=mesh.instanceMatrix
 mesh.instanceMatrix=original.clone()
 mesh.setMatrixAt(0,m.makeScale(.5,1,5).setPosition(3.2,0,0))
 assert.equal(visible(),false)
 mesh.setMatrixAt(0,m.makeRotationY(Math.PI/2).scale(new Vector3(.5,1,5)).setPosition(3.2,0,0))
 assert.equal(visible(),true)
 mesh.instanceMatrix.dispose()
 mesh.instanceMatrix=original
 assert.equal(visible(),false)
})

test('geometry edits and release invalidate cached bounds without disposing the owner’s geometry',t=>{
 const {mesh,native}=fixture(t),fr=view()
 let disposed=0
 mesh.geometry.addEventListener('dispose',()=>disposed++)
 mesh.count=1
 assert.equal(mesh.intersectsFrustum(fr),false)
 mesh.geometry.translate(-12,0,0)
 assert.equal(mesh.intersectsFrustum(fr),true)
 const attr=mesh.geometry.attributes.position.clone()
 for(let i=0;i<attr.count;i++)attr.setX(i,attr.getX(i)+10)
 mesh.geometry.setAttribute('position',attr)
 assert.equal(mesh.intersectsFrustum(fr),false)
 mesh.dispose()
 assert.equal(mesh.intersectsFrustum,native)
 assert.equal(disposed,0)
})
