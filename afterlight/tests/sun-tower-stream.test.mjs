import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'

test('the lake podium has a single roof through approach, streaming, retreat and distant re-entry',async()=>{
 const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(data),heights=gradedRoads(data.roads)
 const {resident,scenery}=napePreload(index,heights)
 const shared=new Texture()
 shared.userData.sharedSurface=true
 const mat={color:shared,arm:shared,normal:shared},mats={road:mat,slab:mat,walk:mat}
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const district=new Waterfront(scenery,kernel,mats)
 let zone,serial=2000
 try{
   const deck=district.oneCentralDeck,id=192179923
   const heightsSeen=[]
   for(const x of [200,-40,-230,-395,-445,-630,-740,-1050,-1250,-1600,-1040,-620,180]){
     const view=selectView(index,heights,{id:serial++,x,z:282})
     const old=zone
     zone=new Zone(view,kernel,mats,true,resident,district)
     old?.dispose()
     zone.update(new Vector3(x,4,283),.2,.42)
     zone.updateMatrixWorld(true)
     const masks=[]
     const mesh=o=>{if(o.isMesh)masks.push(o)}
     district.horizon.traverseVisible(mesh)
     deck.traverseVisible(mesh)
     zone.block.traverseVisible(mesh)
     const ray=new Raycaster(new Vector3(-736.517,44,304.38),new Vector3(0,-1,0),0,45)
     const hits=ray.intersectObjects(masks,false).filter(h=>Math.abs(h.point.y-20.1)<.01)
     assert.equal(hits.length,1,'overlap or hole at '+x)
     heightsSeen.push(hits[0].point.y)
     const far=district.horizon.visibleBuilding(id)
     assert.equal(Number(far)+Number(deck.visible),1,'missing owner at '+x)
     if(x>0||x< -1400)assert.ok(far,'far profile not drawn at '+x)
     if(x===-740||x===-445)assert.ok(!far,'glass detailing missing at '+x)
   }
   assert.ok(Math.max(...heightsSeen)-Math.min(...heightsSeen)<.001)
 }finally{zone?.dispose();district.dispose();shared.dispose()}
})

test('the hotel screens keep one owner across four origin changes without losing the supporting solid',async()=>{
 const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(data),heights=gradedRoads(data.roads)
 const {resident,scenery}=napePreload(index,heights)
 const shared=new Texture()
 shared.userData.sharedSurface=true
 const mat={color:shared,arm:shared,normal:shared},mats={road:mat,slab:mat,walk:mat}
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const district=new Waterfront(scenery,kernel,mats)
 const id=192179923
 let zone
 try{
   const deck=district.oneCentralDeck
   assert.ok(deck?.facades.has(id),'missing resident screens')
   assert.ok(!district.claimed.has(id))
   let serial=1000
   for(const [x,z] of [[-445.5,255],[-620,310],[-720,350],[-980,351],[-445.5,255]]){
     const view=selectView(index,heights,{id:serial++,x,z})
     const old=zone
     zone=new Zone(view,kernel,mats,true,resident,district)
     old?.dispose()
     zone.update(new Vector3(x,1.8,z),.42,.15)
     assert.equal(district.horizon.visibleBuilding(id),false)
     assert.equal(zone.block.solids.some(b=>b.id===id),view.district.buildings.some(b=>b.id===id))
     assert.equal(zone.getObjectsByProperty('name',deck.name).length,1)
     let draws=0
     deck.traverseVisible(m=>{if(m.isMesh)draws++})
     assert.ok(draws>=2&&draws<=4)
   }
 }finally{zone?.dispose();district.dispose();shared.dispose()}
 assert.equal(district.oneCentralDeck.children.length,0)
})

test('the One Central hotel is resident before arrival and remains a single solid at stream boundaries',async()=>{
 const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(data),heights=gradedRoads(data.roads)
 const {resident,scenery}=napePreload(index,heights)
 const shared=new Texture()
 shared.userData.sharedSurface=true
 const mat={color:shared,arm:shared,normal:shared},mats={road:mat,slab:mat,walk:mat}
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const district=new Waterfront(scenery,kernel,mats)
 const id=192179922,deck=192179923
 let zone
 try{
   assert.ok(district.claimed.has(id),'missing tower in the resident set')
   assert.ok(!district.claimed.has(deck),'podium should remain in the ordinary building system')
   const tower=district.oneCentral
   assert.equal(tower.parent,district)
   assert.ok(tower.colliders.length>0)
   let serial=600
   for(const [x,z,lod] of [[-445.5,255,2],[-600,304,3],[-720,350,4],[-815,371,3],[-983,362,2],[-445.5,255,2]]){
     const view=selectView(index,heights,{id:serial++,x,z})
     const old=zone
     zone=new Zone(view,kernel,mats,true,resident,district)
     old?.dispose()
     zone.update(new Vector3(x,1.82,z),.79,.67)
     assert.equal(district.horizon.visibleBuilding(id),false)
     assert.ok(!zone.block.solids.some(b=>b.id===id))
     assert.equal(zone.getObjectsByProperty('name',tower.name).length,1)
     assert.ok(tower.colliders.every(o=>zone.obstacles.includes(o)))
     let draws=0
     tower.traverseVisible(m=>{if(m.isMesh)draws++})
     assert.equal(draws,lod,'at '+x)
   }
 }finally{zone?.dispose();district.dispose();shared.dispose()}
 assert.equal(district.oneCentral.children.length,0)
})
