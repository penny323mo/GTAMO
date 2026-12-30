import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,Mesh,PerspectiveCamera,Raycaster,ShaderLib,Vector2,Vector3} from 'three'
import {createFurnishings} from '../src/roma/furnish.ts'
import {prepareTreeSight} from '../src/render/tree-sight.ts'

const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
const samples=[
  // Actual chase poses after the van contact, then a sapling near the crossing.
  [[79.939111,3.802191,2.849693],[88.593361,.677258,-1.051872],59.008618],
  [[79.685638,3.831508,2.963966],[88.465351,.6189,-.994162],59.006601],
  [[122.343568,5.719884,-1.789702],[129.414773,1.5289,-2.062869],59],
]
function hitDistances(root,[position,target,fov]){
  const eye=new PerspectiveCamera(fov,951/585,.055,6200),at=new Vector3(...target)
  const ray=new Raycaster(),matrix=new Matrix4(),trees=[]
  eye.position.set(...position);eye.lookAt(at);eye.updateMatrixWorld()
  root.update(eye.position,0,0)
  for(const part of root.children.filter(m=>m.visible&&/^roma:(bark|shoots|foliage):/.test(m.name))){
    for(let i=0;i<part.count;i++){
      part.getMatrixAt(i,matrix)
      if(new Vector3().setFromMatrixPosition(matrix).distanceTo(eye.position)>16)continue
      const m=new Mesh(part.geometry,part.material)
      m.matrixWorld.copy(matrix)
      trees.push({m,box:m.geometry.boundingBox.clone().applyMatrix4(matrix)})
    }
  }
  ray.far=eye.position.distanceTo(at)-.28;ray.near=eye.near
  const d=[]
  for(const x of [-.19,-.09,0,.09,.19])for(const y of [-.28,-.11,0,.11,.22]){
    ray.setFromCamera(new Vector2(x,y),eye)
    const objects=trees.filter(t=>ray.ray.intersectsBox(t.box)).map(t=>t.m)
    for(const {distance,object,uv} of ray.intersectObjects(objects,false)){
      const map=object.material.alphaMap
      if(map){
        const {width,height,data}=map.image
        const i=Math.floor(uv.y*height)*width+Math.floor(uv.x*width)
        if(data[i*4+1]<255*object.material.alphaTest)continue
      }
      d.push(distance);break
    }
  }
  return d
}
test('real Roma silhouettes stay intact and both leaf-occluded and clear rays remain physically reproducible',async t=>{
  const root=createFurnishings(buildings),s=await prepareTreeSight({isWebGLRenderer:true})
  t.after(()=>{s.dispose();root.dispose()})
  const [a,b,c]=samples.map(view=>hitDistances(root,view))
  assert.ok(a.length>=22&&Math.max(...a)<.13)
  assert.ok(b.length>=11&&Math.max(...b)<.41)
  assert.ok(c.length&&Math.min(...c)>4.35)
  const count=root.children.length
  s.attach(root);s.driving(true,.1)
  assert.equal(root.children.length,count)
  assert.deepEqual(samples.map(view=>hitDistances(root,view)),[a,b,c])
  t.diagnostic(JSON.stringify({near:a.length,second:b.length,distant:c.length}))
})
test('WebGL2 only targets tree materials and one uniform covers entry and a gradual release without another program',async t=>{
  const s=await prepareTreeSight({isWebGLRenderer:true}),root=createFurnishings(buildings)
  t.after(()=>{s.dispose();root.dispose()})
  const all=new Map(root.children.map(o=>[o.material,{hook:o.material.onBeforeCompile,version:o.material.version}]))
  s.attach(root);s.attach(root)
  let shared
  const versions=new Map()
  for(const m of root.children){
    const mat=m.material,old=all.get(mat)
    if(!/^roma:(bark|shoots|foliage):/.test(m.name)){
      assert.equal(mat.onBeforeCompile,old.hook);assert.equal(mat.version,old.version);continue
    }
    const shader={fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}}
    mat.onBeforeCompile(shader,{})
    const u=shader.uniforms.treeSightAmount
    assert.ok(u);assert.equal(u.value,0)
    shared??=u;assert.equal(u,shared)
    assert.ok(shader.fragmentShader.includes('vViewPosition')&&shader.fragmentShader.includes('discard'))
    versions.set(mat,mat.version)
  }
  assert.equal(versions.size,3)
  for(let n=0;n<18;n++)s.driving(true,1/60)
  assert.equal(shared.value,1)
  for(let n=0;n<6;n++)s.driving(false,1/60)
  assert.equal(shared.value,1)
  let previous=1
  for(let n=0;n<48;n++){
    s.driving(false,1/60)
    assert.ok(previous>=shared.value&&previous-shared.value<.1)
    previous=shared.value
  }
  assert.equal(shared.value,0)
  for(const [m,v] of versions)assert.equal(m.version,v)
  s.dispose();s.dispose()
  for(const [m,before] of all)assert.equal(m.onBeforeCompile,before.hook)
})
test('the WebGPU mask leaves shadow coverage independent, restores materials and does not mutate another street',async t=>{
  const root=createFurnishings(buildings),s=await prepareTreeSight({isWebGPURenderer:true})
  t.after(()=>{s.dispose();root.dispose()})
  const other=createFurnishings(buildings)
  t.after(()=>other.dispose())
  const leaves=root.getObjectByName('roma:foliage:middle:2').material
  const wood=root.getObjectByName('roma:bark:2').material
  const original=leaves.alphaMap,hook=leaves.onBeforeCompile
  s.attach(root)
  assert.ok(leaves.maskNode?.isNode&&leaves.maskShadowNode?.isNode)
  assert.equal(other.getObjectByName('roma:foliage:middle:2').material.maskNode,undefined)
  assert.equal(leaves.maskNode,wood.maskNode)
  assert.notEqual(leaves.maskNode,leaves.maskShadowNode)
  assert.equal(leaves.onBeforeCompile,hook);assert.equal(leaves.alphaMap,original)
  const v=leaves.version
  for(let n=0;n<800;n++)s.driving(n%80<33,1/60)
  assert.equal(leaves.version,v)
  s.dispose()
  assert.equal(leaves.maskNode,undefined);assert.equal(wood.maskNode,undefined)
})
test('the city view thins its own street trees on foot too, and forgets those of a street left behind',async()=>{
 const {prepareTreeSight}=await import('../src/render/tree-sight.ts'),{Group,InstancedMesh,BufferGeometry,MeshStandardMaterial}=await import('three')
 const make=()=>{const m=new MeshStandardMaterial(),root=new Group(),mesh=new InstancedMesh(new BufferGeometry(),m,1);mesh.name='Street · leavesA';root.add(mesh);return {m,root}}
 const city=await prepareTreeSight({},true),lab=await prepareTreeSight({}),a=make(),b=make(),plain=b.m.customProgramCacheKey()
 city.attach(a.root);lab.attach(b.root)
 assert.match(a.m.customProgramCacheKey(),/tree-sight-wide/);assert.equal(b.m.customProgramCacheKey(),plain)
 const shader={uniforms:{},fragmentShader:'#include <clipping_planes_fragment>'};a.m.onBeforeCompile(shader,{})
 for(let i=0;i<20;i++)city.driving(false,.05)
 assert.equal(shader.uniforms.treeSightAmount.value,1)
 a.m.dispose();city.dispose();assert.match(a.m.customProgramCacheKey(),/wide/,'a disposed material is left alone')
})
