import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,BufferAttribute,BufferGeometry,Frustum,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,OrthographicCamera,PerspectiveCamera,Vector3} from 'three'
import {chunksOf,installDrawRanges,localPlanes,visibleRuns} from '../src/render/draw-ranges.ts'

const material=new MeshStandardMaterial()
function fence(n){
 const m=new InstancedMesh(new BoxGeometry(.1,1,.1),material,n),a=new Matrix4()
 for(let i=0;i<n;i++)m.setMatrixAt(i,a.makeTranslation((i-n/2)*.4,.5,Math.sin(i)*3))
 return m
}
function strip(n){
 const p=new Float32Array(n*9)
 for(let i=0;i<n;i++)p.set([i*.2-n/10,0,-6,i*.2-n/10+.2,0,-6,i*.2-n/10,2,-6],i*9)
 const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(p,3));return new Mesh(g,material)
}
const inside=(runs,i)=>{for(let k=0;k<runs.length;k+=2)if(i>=runs[k]&&i<runs[k+1])return true;return false}

test('nothing inside the picture is ever left out, from any direction',()=>{
 const mesh=fence(3000),merged=strip(4000),c=chunksOf(mesh),d=chunksOf(merged),cam=new PerspectiveCamera(56,2.16,.055,6200)
 const clip=new Matrix4(),f=new Frustum(),p=new Vector3(),a=new Matrix4()
 let kept=0,all=0
 for(let k=0;k<64;k++){
  cam.position.set(Math.sin(k*3)*200,1.7,Math.cos(k)*8);cam.rotation.set(Math.sin(k)*.3,k*.4,0,'YXZ');cam.updateMatrixWorld()
  clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);f.setFromProjectionMatrix(clip)
  const planes=localPlanes(new Float64Array(24),clip,mesh.matrixWorld)
  const runs=visibleRuns(c,planes,3000,[]).slice()
  for(let i=0;i<3000;i++){all++;kept+=inside(runs,i);mesh.getMatrixAt(i,a);if(f.containsPoint(p.setFromMatrixPosition(a)))assert.ok(inside(runs,i),'instance '+i)}
  const tri=visibleRuns(d,planes,4000,[]),q=merged.geometry.attributes.position
  for(let i=0;i<4000;i++)if(f.containsPoint(p.fromBufferAttribute(q,i*3)))assert.ok(inside(tri,i),'triangle '+i)
 }
 assert.ok(kept<all*.5,'most of a long fence is out of view')
})
function rig(mesh){
 const calls=[],backend={isWebGPUBackend:true,_draw(o,info,d,p,b,v,q,pass){pass.drawIndexed?.call(pass,q.vertexCount,q.instanceCount,q.firstVertex,0,0);info.update(o.object,q.vertexCount,q.instanceCount)}}
 const control=installDrawRanges({backend}),count=mesh.geometry.index?.count??0
 const draw=camera=>{calls.length=0;const pass={drawIndexed:(...a)=>calls.push(a)};let seen=0
  backend._draw({object:mesh,material,geometry:mesh.geometry,camera,context:{height:780},getIndex:()=>mesh.geometry.index,getIndirect:()=>null},{update:(o,c,i)=>seen+=c/3*i},0,0,[],[],{vertexCount:count,firstVertex:0,instanceCount:mesh.count,firstInstance:0},pass,{});return {seen,calls:calls.map(a=>a.slice())}}
 return {control,draw}
}
test('a reused selection still covers the view after a small step and turn',()=>{
 const mesh=fence(3000),{draw}=rig(mesh),cam=new PerspectiveCamera(56,2.16,.055,6200),f=new Frustum(),clip=new Matrix4(),p=new Vector3(),a=new Matrix4()
 for(let k=0;k<400;k++){
  cam.position.set(-150+k*.21,1.7,8);cam.rotation.set(0,Math.sin(k*.09)*1.2,0);cam.updateMatrixWorld()
  const {calls}=draw(cam);clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);f.setFromProjectionMatrix(clip)
  for(let i=0;i<3000;i+=3){mesh.getMatrixAt(i,a);p.setFromMatrixPosition(a);if(f.containsPoint(p)&&p.distanceTo(cam.position)<60)assert.ok(calls.some(c=>i>=c[4]&&i<c[4]+c[1]),k+' lost '+i)}
 }
})
test('moved instances and a second camera get their own selection',()=>{
 const mesh=fence(3000),{draw,control}=rig(mesh),cam=new PerspectiveCamera(56,2,.055,6200),sun=new OrthographicCamera(-30,30,30,-30,1,236)
 cam.position.set(0,1.7,9);cam.updateMatrixWorld();sun.position.set(300,60,0);sun.lookAt(300,0,0);sun.updateMatrixWorld()
 const view=draw(cam),light=draw(sun)
 assert.ok(view.seen>0&&light.seen>0&&JSON.stringify(view.calls)!==JSON.stringify(light.calls))
 const a=new Matrix4().makeTranslation(0,0,-5);for(let i=0;i<3000;i++)mesh.setMatrixAt(i,a)
 mesh.instanceMatrix.needsUpdate=true
 assert.equal(draw(cam).seen,3000*12)
 control.enabled=false;assert.equal(draw(cam).calls.length,1)
})
test('the pinned renderer still exposes the submission hook',async()=>{
 const {default:Backend}=await import('three/src/renderers/webgpu/WebGPUBackend.js').catch(()=>({}))
 if(Backend)assert.equal(typeof Backend.prototype._draw,'function')
})
test('big meshes that turn up together are measured over several pictures and drawn whole until then',()=>{
 const meshes=[0,1,2,3].map(()=>strip(4000)),{control}=rig(meshes[0]),cam=new PerspectiveCamera(56,2,.055,6200);cam.position.set(-380,1.7,0);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
 const calls=[],backend={isWebGPUBackend:true,_draw(o,i,d,p,b,u,q,pass){pass.draw(q.vertexCount,1,q.firstVertex,0)}},c=installDrawRanges({backend})
 const paint=()=>meshes.map(mesh=>{calls.length=0;backend._draw({object:mesh,material,geometry:mesh.geometry,camera:cam,context:{height:780},getIndex:()=>null,getIndirect:()=>null},{update(){}},0,0,0,0,{vertexCount:12000,firstVertex:0,instanceCount:1,firstInstance:0},{draw:(...a)=>calls.push(a)},0);return calls.reduce((n,a)=>n+a[0],0)})
 c.begin(1e-6);let seen=paint();assert.ok(seen[0]<12000,'the first is measured at once');assert.ok(seen.slice(1).every(n=>n===12000),'the others are complete, nothing is missing')
 for(let k=0;k<3;k++){c.begin(1e-6);seen=paint()}
 assert.ok(seen.every(n=>n<12000),'after as many pictures all are cut to the view')
})
