import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BoxGeometry,Color,Frustum,Group,InstancedMesh,Matrix4,MeshStandardMaterial,PerspectiveCamera,Scene,
  Vector3,WebGLCoordinateSystem,WebGPUCoordinateSystem} from 'three'
import {captureInstances,viewBatches} from '../src/render/view-batches.ts'

function rig(cells=160){
  const scene=new Scene(),holder=new Group(),camera=new PerspectiveCamera(65,1,.055,800)
  const mat=new MeshStandardMaterial(),mesh=new InstancedMesh(new BoxGeometry(),mat,cells)
  holder.add(mesh);scene.add(holder)
  const render=viewBatches(scene,camera)
  const frame=()=>{
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
    render()
    return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      camera.coordinateSystem,camera.reversedDepth)
  }
  function fill(n=cells,shift=0){
    mesh.count=n
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n
      const m=new Matrix4().makeRotationY(a*3.1)
      m.scale(new Vector3(.43+i%3,.86+(i%5)/2,1.14))
      m.setPosition(Math.cos(a)*(11+i%2),.1*(i%3),Math.sin(a)*11+shift)
      mesh.setMatrixAt(i,m)
      mesh.setColorAt(i,new Color().setRGB(i/256,(i+1)/256,1-i/256))
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    mesh.boundingSphere=null
    const rows=Array.from({length:n},(_,i)=>{
      const m=new Matrix4();mesh.getMatrixAt(i,m);return m
    })
    captureInstances(mesh)
    return rows
  }
  function check(rows,f){
    const seen=[]
    for(let j=0;j<mesh.count;j++){
      const c=new Color(),m=new Matrix4()
      mesh.getColorAt(j,c);mesh.getMatrixAt(j,m)
      const i=256*c.r
      assert.deepEqual(m.elements,rows[i].elements)
      assert.equal(c.g,(i+1)/256)
      assert.equal(c.b,1-i/256)
      assert.ok(i>(seen.at(-1)??-1))
      seen.push(i)
    }
    for(const [i,row] of rows.entries()){
      const world=mesh.matrixWorld.clone().multiply(row)
      const box=new Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(world)
      if(f.intersectsBox(box))assert.ok(seen.includes(i),'culled box '+i)
    }
  }
  return {mesh,holder,camera,scene,frame,fill,check}
}
for(const coordinateSystem of [WebGLCoordinateSystem,WebGPUCoordinateSystem]){
  test('compact a rigid list for the current view, with exact colours and stable uploads '+coordinateSystem,()=>{
    const {mesh,holder,camera,frame,fill,check}=rig()
    const rows=fill()
    camera.coordinateSystem=coordinateSystem
    for(const aspect of [.47,1.82]){
      camera.aspect=aspect;camera.updateProjectionMatrix()
      for(let i=0;i<18;i++){
        camera.rotation.y=i*.51
        holder.rotation.y=i*.13
        holder.scale.set(1.4,1,.75)
        check(rows,frame())
        assert.ok(mesh.count>0&&mesh.count<128)
        const version=[mesh.instanceMatrix.version,mesh.instanceColor.version]
        check(rows,frame())
        assert.deepEqual([mesh.instanceMatrix.version,mesh.instanceColor.version],version)
      }
    }
  })
}
test('a changed list with the same count, a complete turn and a later short upload never reuse stale slots',()=>{
  const {mesh,holder,camera,frame,fill,check}=rig()
  const a=fill(152,28)
  check(a,frame());assert.equal(mesh.count,0)
  camera.rotation.y=Math.PI
  check(a,frame());assert.ok(mesh.count>0)
  const b=fill(152,-28)
  check(b,frame());assert.equal(mesh.count,0)
  holder.position.z=52
  check(b,frame());assert.ok(mesh.count>0)
  holder.position.z=0;camera.rotation.y=0
  const c=fill(4,-28);check(c,frame());assert.equal(mesh.count,4)
  const d=fill(144);check(d,frame());assert.ok(mesh.count<144)
  mesh.dispose();assert.equal(mesh.count,d.length)
})
test('restore full lists for casters and unsafe materials',()=>{
  const {mesh,frame,fill,check}=rig()
  const rows=fill()
  check(rows,frame());assert.ok(mesh.count<160)
  for(const [object,key,v] of [[mesh,'castShadow',true],[mesh.material,'displacementMap',{}],[mesh.material,'transparent',true]]){
    const was=object[key];object[key]=v
    check(rows,frame());assert.equal(mesh.count,160)
    object[key]=was
    check(rows,frame());assert.ok(mesh.count<160)
  }
})
test('near-plane straddlers and identically placed differently coloured parts survive in source order',()=>{
  const {mesh,frame,fill,check}=rig(192)
  const rows=fill(192,36)
  for(const i of [45,97,143]){
    rows[i]=new Matrix4().makeTranslation(.01,0,-.04)
    mesh.setMatrixAt(i,rows[i])
    // Compare to the actual Float32 source before the view is selected.
    mesh.getMatrixAt(i,rows[i])
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null
  captureInstances(mesh)
  check(rows,frame());assert.ok(mesh.count>=3&&mesh.count<100)
})

for(const tinted of [false,true])test('WebGPU keeps bark, pole and double-sided plant slot numbers without uploads '+tinted,()=>{
  const {mesh,camera,frame,fill}=rig(32)
  camera.coordinateSystem=WebGPUCoordinateSystem
  camera.updateProjectionMatrix()
  fill()
  if(tinted)mesh.material.side=2
  else mesh.instanceColor=null
  for(let i=0;i<32;i++)mesh.setMatrixAt(i,new Matrix4().makeTranslation(i/32,0,i>=8&&i<16?-16:16))
  mesh.instanceMatrix.needsUpdate=true
  mesh.boundingSphere=null
  captureInstances(mesh)
  const source=mesh.instanceMatrix.array.slice(),colours=mesh.instanceColor?.array.slice(),v=mesh.instanceMatrix.version
  frame()
  assert.equal(mesh.count,16)
  assert.deepEqual(mesh.instanceMatrix.array,source)
  assert.deepEqual(mesh.instanceColor?.array,colours)
  camera.rotation.y=Math.PI
  frame()
  assert.equal(mesh.count,32)
  assert.equal(mesh.instanceMatrix.version,v)
  assert.deepEqual(mesh.instanceMatrix.array,source)
  camera.rotation.y=0
  camera.coordinateSystem=WebGLCoordinateSystem
  camera.updateProjectionMatrix()
  frame()
  assert.equal(mesh.count,8)
  assert.deepEqual(mesh.instanceMatrix.array.slice(0,128),source.slice(128,256))
  camera.coordinateSystem=WebGPUCoordinateSystem
  camera.updateProjectionMatrix()
  frame()
  assert.equal(mesh.count,16)
  assert.deepEqual(mesh.instanceMatrix.array,source)
  assert.deepEqual(mesh.instanceColor?.array,colours)
  mesh.castShadow=true
  frame()
  assert.equal(mesh.count,32)
})
