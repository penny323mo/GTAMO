import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh,PlaneGeometry} from 'three'
import {freeGroup} from '../src/render/geometry.ts'

test('the estuary has independently drifting local wind and longer crosswind ripples, with no allocations during play',async()=>{
 const {estuary}=await import('../src/render/estuary.ts')
 const source=estuary(),m=source.material
 assert.ok(m.isMeshStandardMaterial&&m.normalMap?.isDataTexture&&m.map?.isDataTexture)
 assert.ok(m.map!==m.normalMap&&m.normalMap.image.width>=128)
 const maps=[m.normalMap,m.map],released=[0,0]
 maps.forEach((v,i)=>v.addEventListener('dispose',()=>released[i]++))
 const a=m.normalMap.image.data
 let lo=255,hi=0
 for(let i=0;i<a.length;i+=4){
   lo=Math.min(lo,a[i+1]);hi=Math.max(hi,a[i+1])
   assert.ok(a[i+2]>179)
 }
 assert.ok(hi-lo>69)
 source.update(0,0,0)
 const day=m.color.clone(),flat=m.normalScale.clone()
 const p=m.map.offset.clone(),q=m.normalMap.offset.clone()
 for(let i=0;i<600;i++)source.update(i/60,i/600,i/600)
 assert.ok(!day.equals(m.color)&&m.normalScale.y>flat.y)
 assert.ok(m.map.offset.distanceTo(p)>.05&&m.normalMap.offset.distanceTo(q)>.05)
 assert.ok(m.map.offset.distanceTo(m.normalMap.offset)>.061)
 assert.equal(m.map,maps[1]);assert.equal(m.normalMap,maps[0])
 const g=new Group();g.add(new Mesh(new PlaneGeometry(1,1),m));freeGroup(g)
 assert.deepEqual(released,[1,1])
})
test('changing district resumes the same wave field at the same world clock',async()=>{
 const {estuary}=await import('../src/render/estuary.ts')
 const a=estuary(),b=estuary()
 a.update(3821.653,.32,.48);b.update(3821.653,.32,.48)
 for(const name of ['map','normalMap']){
   const u=a.material[name],v=b.material[name]
   assert.deepEqual(u.image.data,v.image.data)
   assert.deepEqual(u.offset,v.offset)
   assert.notEqual(u,v,'zone teardown must be independent')
   u.dispose();v.dispose()
 }
 a.material.dispose();b.material.dispose()
})
