import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Vector3} from 'three'
import {createHangKei,hangKeiIds} from '../src/roma/hang-kei.ts'

const ids=[328757029,328757034,328757031,192179960,328757037]
const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const buildings=data.buildings.filter(b=>ids.includes(b.id))
const pose=new Vector3(87,1.73,-8)
test('select all and only the four actual Hang Kei blocks and their shared podium',()=>{
 assert.deepEqual(hangKeiIds.slice().sort(),ids.slice().sort())
 assert.equal(buildings.length,5)
 const blank=createHangKei(data.buildings.slice(0,3))
 assert.equal(blank.children.length,0)
 assert.equal(blank.colliders.length,0)
 blank.dispose()
})
test('composite uses bounded material batches and legal geometry in actual projected coordinates',()=>{
 const before=JSON.stringify(buildings)
 const kit=createHangKei(buildings)
 assert.ok(kit instanceof Group)
 kit.update(pose,.2,.7)
 const meshes=[]
 kit.traverse(o=>{if(o.isMesh)meshes.push(o)})
 assert.ok(meshes.length>5 && meshes.length<=24,meshes.length)
 const objects=new Set(), materials=new Set(),textures=new Set()
 let triangles=0, instances=0
 for (const m of meshes){
  const g=m.geometry
  objects.add(g);materials.add(m.material)
  for (const v of Object.values(m.material))if(v?.isTexture)textures.add(v)
  assert.ok(m.material.isMeshStandardMaterial)
  for(const name of ['position','normal','uv']){
   const a=g.getAttribute(name)
   assert.ok(a?.count>0,name)
   assert.ok(a.array.every(Number.isFinite),name)
  }
  if(g.index)assert.ok(g.index.array.every(i=>i>=0 && i<g.getAttribute('position').count))
  if(m.isInstancedMesh){
   assert.ok(m.instanceMatrix.array.every(Number.isFinite))
   instances+=m.count
  }
  triangles+=(m.count??1)*(g.index?.count??g.getAttribute('position').count)/3
 }
 assert.ok(instances>4500)
 assert.ok(triangles>50000)
 assert.equal(JSON.stringify(buildings),before)
 assert.ok(textures.size>=2)
 const emissive=meshes.find(m=>m.name.includes('lantern'))
 assert.ok(emissive)
 const glow=emissive.material.emissiveIntensity
 kit.update(pose,1,1)
 assert.ok(emissive.material.emissiveIntensity>glow)
 const near=meshes.reduce((s,o)=>s+(o.count??1),0)
 kit.update(new Vector3(365,4,188),0,0)
 assert.ok(meshes.reduce((s,o)=>s+(o.count??1),0)<near)
 kit.update(pose,0,0)
 assert.equal(meshes.reduce((s,o)=>s+(o.count??1),0),near)
 const all=[...objects,...materials,...textures,...meshes.filter(m=>m.isInstancedMesh)]
 let disposed=0
 all.forEach(o=>o.addEventListener('dispose',()=>disposed++))
 kit.dispose()
 kit.dispose()
 assert.equal(kit.children.length,0)
 assert.equal(disposed,all.length)
 console.log(JSON.stringify({meshes:meshes.length,materials:materials.size,geometries:objects.size,textures:textures.size,triangles,instances}))
})
test('street boundary and recessed entrances keep physical pavement and recessed approaches clear',()=>{
 const kit=createHangKei(buildings)
 assert.ok(kit.colliders.length>=20)
 for(const box of kit.colliders){
  assert.ok([box.x,box.z,box.width,box.depth,box.yaw,box.base??0,box.height??0].every(Number.isFinite))
  assert.ok(box.width>0&&box.depth>0&&box.z<-10.25)
 }
 const blocked=(x,z)=>kit.colliders.some(c=>{
   const dx=x-c.x,dz=z-c.z,cos=Math.cos(c.yaw),sin=Math.sin(c.yaw)
   return Math.abs(dx*cos-dz*sin)<c.width*.5&&Math.abs(dx*sin+dz*cos)<c.depth*.5&&(c.base??0)<1.5
 })
 for(let x=7;x<=132;x+=.45)assert.equal(blocked(x,-10.12),false)
 for(const x of [61.6,79.1]){
   assert.equal(blocked(x,-12.95),false,'keep portal mouth clear')
   assert.equal(blocked(x,-21.5),true,'solid back of building')
 }
 for(const x of [11,26,31,46,54,84,89,96,107,117,126])assert.equal(blocked(x,-16),true,'shop interior '+x)
 kit.dispose()
})
test('art geometry has finite unit normals, non-degenerate triangles and correct building heights',()=>{
 const kit=createHangKei(buildings)
 const found=new Set()
 let triangleRecords=0
 for(const o of kit.children){
  const g=o.geometry
  if(found.has(g))continue
  found.add(g)
  const p=g.getAttribute('position')
  const normal=g.getAttribute('normal')
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  let maxError=0
  for(let i=0;i<normal.count;i++){
    maxError=Math.max(maxError,Math.abs(a.fromBufferAttribute(normal,i).length()-1))
  }
  assert.ok(maxError<1e-4,o.name+' normal error '+maxError)
  const f=g.index?.array??Array.from({length:p.count},(_,i)=>i)
  for(let i=0;i<f.length;i+=3){
    a.fromBufferAttribute(p,f[i]);b.fromBufferAttribute(p,f[i+1]);c.fromBufferAttribute(p,f[i+2])
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-15,o.name+' degenerate triangle '+i/3)
    triangleRecords++
  }
 }
 const shell=kit.getObjectByName('hang-kei-tile')
 shell.geometry.computeBoundingBox()
 const bounds=shell.geometry.boundingBox
 assert.ok(Math.abs(bounds.max.y-54.5)<.01)
 assert.ok(bounds.min.x>7.3&&bounds.min.x<8)
 assert.ok(bounds.max.x>132&&bounds.max.x<133)
 assert.ok(bounds.max.z<-11&&bounds.min.z>-70)
 console.log('checked unique indexed triangles',triangleRecords)
 kit.dispose()
})
test('walking the full shopfront twice updates the same buffers without accumulating children',()=>{
 const kit=createHangKei(buildings)
 const before=kit.children.map(c=>[c,c.geometry,c.material,c.instanceColor?.array,c.instanceMatrix?.array])
 const camera=new Vector3()
 const timings=[]
 let peak=0
 for(let i=0;i<600;i++){
   const x=i<300?i/299:1-(i-300)/299
   const t=performance.now()
   kit.update(camera.set(1+x*137,1.74,-8.415),x,1-x)
   timings.push(performance.now()-t)
   const tris=kit.children.reduce((total,m)=>total+(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.count??1),0)
   peak=Math.max(peak,tris)
 }
 assert.ok(peak>100000)
 assert.equal(before.length,kit.children.length)
 for(let i=0;i<before.length;i++){
   const [node,geometry,mat,rgb,matrix]=before[i],cur=kit.children[i]
   assert.equal(node,cur)
   assert.equal(geometry,cur.geometry)
   assert.equal(mat,cur.material)
   assert.equal(rgb,cur.instanceColor?.array)
   assert.equal(matrix,cur.instanceMatrix?.array)
 }
 timings.sort((a,b)=>a-b)
 console.log('600 CPU placements, no GPU timing',JSON.stringify({medianMs:timings[300],p95Ms:timings[570],maxMs:timings.at(-1),peak}))
 kit.dispose()
})
