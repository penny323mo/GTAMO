import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {createLakeHomes} from '../src/roma/one-central-homes.ts'
import {PerspectiveCamera,Vector2,Raycaster,Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {createFootprintBlock} from '../src/city/footprint.ts'

test('One Central homes and the Wynn nameplate stay singular across streamed zones and retain their respective walls',async()=>{
 const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(map),height=gradedRoads(map.roads)
 const {scenery,resident}=napePreload(index,height)
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const tex=new Texture(),mat={color:tex,arm:tex,normal:tex},materials={road:mat,slab:mat,walk:mat}
 tex.userData.sharedSurface=true
 const city=new Waterfront(scenery,kernel,materials)
 const homes=[192180002,192179979,192179966],deck=192179923,sign=422413328
 const ids=new Set([...homes,deck]),blocks=map.buildings.filter(b=>ids.has(b.id))
 const original=createFootprintBlock(blocks,map.roads)
 let zone
 try{
   assert.ok(city.claimed.has(sign)&&!city.horizon.visibleBuilding(sign))
   for(const id of homes){
     assert.ok(!city.claimed.has(id))
     assert.equal(city.horizon.canTakeFront(id),false,'a second block would appear at distance '+id)
     assert.ok(city.customFronts.has(id)&&city.homes.facades.has(id))
   }
   assert.equal(city.homes.parent,city)
   assert.ok(city.customFronts.has(deck)&&city.horizon.canTakeFront(deck))
   let id=0
   for(const [x,z] of [[-730,201],[-702,-221],[250,157],[-719,188]]){
     const view=selectView(index,height,{x,z,id:++id})
     const previous=zone
     zone=new Zone(view,kernel,materials,true,resident,city)
     previous?.dispose()
     zone.update(new Vector3(x,1.7,z),.68,.7)
     assert.equal(city.homes.parent,city)
     assert.ok(city.homes.visible&&city.homes.children.length>=4)
     for(const k of [...homes,sign])assert.equal(city.horizon.visibleBuilding(k),false)
     if(z<0){assert.equal(zone.block.solids.some(s=>s.id===sign),false);continue}
     if(x>0)continue
     assert.deepEqual(zone.block.solids.filter(s=>ids.has(s.id)).map(s=>s.id).sort(),[...ids].sort())
     const walls=new Set(zone.block.colliders.map(w=>JSON.stringify(w)))
     assert.equal(original.colliders.length,39)
     assert.ok(original.colliders.every(w=>walls.has(JSON.stringify(w))))
   }
 }finally{zone?.dispose();original.dispose();city.dispose();tex.dispose()}
})

test('the blue-roof bus shed and the open bowl have one silhouette and no phantom retail',async()=>{
 const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const index=new CityIndex(map),height=gradedRoads(map.roads)
 const {scenery,resident}=napePreload(index,height)
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const tex=new Texture(),mat={color:tex,arm:tex,normal:tex},mats={road:mat,slab:mat,walk:mat}
 tex.userData.sharedSurface=true
 const city=new Waterfront(scenery,kernel,mats)
 const shed=640261101,bowl=960062015
 let zone,id=0
 try{
   for(const [x,z] of [[-1414,351],[-1707,314],[-2271,301],[-1646,273]]){
     const view=selectView(index,height,{x,z,id:++id})
     const previous=zone
     zone=new Zone(view,kernel,mats,true,resident,city);previous?.dispose()
     zone.update(new Vector3(x,2,z),.56,.2);zone.updateMatrixWorld(true)
     const surfaces=[]
     zone.traverseVisible(m=>{if(m.isMesh&&!m.isInstancedMesh)surfaces.push(m)})
     const top=(x,z)=>new Raycaster(new Vector3(x,60,z),new Vector3(0,-1,0),0,63).intersectObjects(surfaces,false)[0]?.point.y
     const ridge=top(-1414,385.25),stage=top(-1707.23,288.69)
     assert.ok(ridge>8.3&&ridge<9.3,'office standing over the depot '+ridge)
     assert.ok(Math.abs(stage-2.08)<.01,'closed amphitheatre '+stage)
     assert.equal(city.horizon.visibleBuilding(shed),false)
     assert.equal(city.pavilions.facades.size,2)
     assert.equal(city.claimed.has(shed),true)
     assert.equal(zone.block.solids.some(s=>s.id===shed),false)
     assert.equal(zone.obstacles.filter(s=>s.id===shed).length,4)
     const local=view.district.buildings.some(s=>s.id===bowl)
     assert.equal(city.horizon.visibleBuilding(bowl),!local)
     if(local)assert.equal(zone.block.colliders.filter(s=>s.id===bowl).length,19)
   }
 }finally{zone?.dispose();city.dispose();tex.dispose()}
})

test('the complete image from Sai Van puts block seven in front of MGM and leaves the hotel visible between towers',async()=>{
 const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 await attachNamVan(map);await clipNamVanBank(map);attachCrossingTags(map)
 map.roads=refineMarineRoads(map.roads)
 const index=new CityIndex(map),height=gradedRoads(map.roads)
 const {scenery,resident}=napePreload(index,height,map.roads.filter(isMarineRoad))
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const tex=new Texture(),mat={color:tex,arm:tex,normal:tex},mats={road:mat,slab:mat,walk:mat}
 tex.userData.sharedSurface=true
 const city=new Waterfront(scenery,kernel,mats)
 const camera=new PerspectiveCamera(57,1060/636,.055,6200)
 camera.position.set(-2290.047,29.405,568)
 camera.lookAt(-1900.23,139,366.24);camera.updateMatrixWorld(true)
 const {x,z}=camera.position
 const zone=new Zone(selectView(index,height,{x,z,id:1}),kernel,mats,true,resident,city)
 try{
   for(const [night,wet] of [[0,0],[0,.6],[.57,.31],[1,1]]){
     zone.update(camera.position,night,wet);zone.updateMatrixWorld(true)
     const visible=[]
     zone.traverseVisible(m=>{if(m.isMesh)visible.push(m)})
     function scan(u){
       const r=new Raycaster()
       r.setFromCamera(new Vector2(2*(u+.5)/1060-1,1-2*445.5/636),camera)
       return r.intersectObjects(visible,false)
     }
     const front=scan(703),atCorner=front[0]
     assert.equal(atCorner.object.parent,city.homes)
     assert.ok(atCorner.point.distanceTo(new Vector3(-708.1,76.4,254.3))<.35,'residential sightline drift')
     assert.equal(front.find(h=>h.object.parent.name==='west:mgm:silhouette').distance>atCorner.distance+100,true)
     assert.equal(scan(698)[0].object.parent.name,'west:mgm:silhouette')
     assert.equal(scan(712)[0].object.parent,city.oneCentral)
     for(const h of [atCorner,scan(698)[0],scan(712)[0]])assert.ok(h.object.material.fog)
   }
 }finally{zone.dispose();city.dispose();tex.dispose()}
})

test('repeated glazing has one shared panel per batch, preserves its true triangle budget, and frees the instance data once',()=>{
 const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
 const homes=createLakeHomes(map.buildings)
 const draws=[]
 try{
   for(const [x,limit] of [[-672,55000],[-426,23000],[465,5400]]){
     homes.update(new Vector3(x,1.7,210),.8,.3)
     const meshes=[]
     homes.traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
     const submitted=meshes.reduce((n,m)=>n+m.geometry.index.count/3*(m.isInstancedMesh?m.count:1),0)
     assert.ok(submitted<=limit)
     const panes=meshes.filter(m=>m.isInstancedMesh)
     assert.equal(panes.length,1,'individual glass vertices duplicated')
     const [panel]=panes
     assert.ok(panel.count>=100&&panel.instanceColor)
     const bytes=panel.instanceMatrix.array.byteLength+panel.instanceColor.array.byteLength+
       Object.values(panel.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)+panel.geometry.index.array.byteLength
     const separate=panel.count*(4*(12+12+3+8)+6*2)
     assert.ok(bytes<separate*.55)
     draws.push(panel)
     console.log('Homes',x,submitted,panel.count,bytes,separate)
   }
   assert.ok(draws.every(p=>p===draws[0]))
   let freed=0
   draws[0].addEventListener('dispose',()=>freed++)
   homes.dispose();homes.dispose()
   assert.equal(freed,1)
 }finally{homes.dispose()}
})
