import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'

test('Seaview keeps a single owner on both sides of the stream boundary and releases it with the waterfront',async()=>{
 const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(data),heights=gradedRoads(data.roads)
 const {resident,scenery}=napePreload(index,heights)
 const shared=new Texture()
 shared.userData.sharedSurface=true
 const mat={color:shared,arm:shared,normal:shared},mats={road:mat,slab:mat,walk:mat}
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const district=new Waterfront(scenery,kernel,mats)
 let zone
 try{
  for(const id of [334133654,334133648])assert.ok(district.claimed.has(id),'unclaimed '+id)
  const housing=district.seaview
  assert.equal(housing.parent,district)
  assert.ok(housing.colliders.length>0)
  let serial=41
  for(const [x,z] of [[-445.5,255],[-441,155],[-445,59],[-195,40],[19,-11],[-445.5,255]]){
   const view=selectView(index,heights,{id:serial++,x,z})
   const old=zone
   zone=new Zone(view,kernel,mats,true,resident,district)
   old?.dispose()
   zone.update(new Vector3(x,1.82,z),.79,.67)
   for(const id of [334133654,334133648]){
    assert.equal(district.horizon.visibleBuilding(id),false)
    assert.equal(zone.block.solids.some(b=>b.id===id),false)
   }
   assert.equal(zone.getObjectsByProperty('name',housing.name).length,1)
   assert.ok(housing.colliders.every(o=>zone.obstacles.includes(o)))
   let triangles=0
   housing.traverseVisible(m=>{if(m.isMesh)triangles+=m.geometry.index.count/3})
   assert.ok(triangles>500&&triangles<38000)
   if(x===-445.5)assert.ok(triangles>25000)
   if(x===19)assert.ok(triangles<2000)
  }
 }finally{zone?.dispose();district.dispose();shared.dispose()}
 assert.equal(district.seaview.children.length,0)
})
