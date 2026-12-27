import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Texture,Vector2,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {selectView,napePreload} from '../src/world/district.ts'
import {makeKernel,gradedRoads} from '../src/world/street.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {Zone,Waterfront} from '../src/render/zone.ts'
import {createOneCentral} from '../src/roma/one-central.ts'
import {createWestDistrict} from '../src/roma/west-district.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(data);await clipNamVanBank(data);attachCrossingTags(data)
data.roads=refineMarineRoads(data.roads)
const index=new CityIndex(data),alt=gradedRoads(data.roads)
const {scenery,resident}=napePreload(index,alt,data.roads.filter(isMarineRoad))

function meshes(root){
 const all=[]
 root.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh)all.push(o)})
 return all
}

async function span(t){
 const tx=new Texture()
 tx.userData.sharedSurface=true
 const mat={color:tx,arm:tx,normal:tx},materials={road:mat,slab:mat,walk:mat,grass:tx}
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
 const camera=new PerspectiveCamera(57,1060/636,.055,6200)
 camera.position.set(-2290.047,29.405,568)
 camera.lookAt(-1900.23,139,366.24);camera.updateMatrixWorld(true)
 const {x,z}=camera.position
 const w=new Waterfront(scenery,kernel,materials)
 const zone=new Zone(selectView(index,alt,{x,z,id:1}),kernel,materials,true,resident,w)
 t.after(()=>{zone.dispose();w.dispose();tx.dispose()})
 function update(night,wet){
   zone.update(camera.position,night,wet);zone.updateMatrixWorld(true)
   const all=meshes(zone)
   return (x,y)=>{
     const ray=new Raycaster()
     ray.setFromCamera(new Vector2(2*(x+.5)/1060-1,1-2*(y+.5)/636),camera)
     const hit=ray.intersectObjects(all,false)[0]
     assert.ok(hit,'missing geometry '+[x,y])
     return {mesh:hit.object,height:hit.point.y,depth:-hit.point.clone().applyMatrix4(camera.matrixWorldInverse).z}
   }
 }
 return {w,update}
}

test('the Sai Van rays hit real glass and the supporting podium under one atmosphere',async t=>{
 const {w,update}=await span(t)
 for(const [night,wet] of [[0,0],[0,.6],[.57,.31],[1,1]]){
   const hit=update(night,wet)
   const top=hit(720,444),base=[468,471,476].map(y=>hit(720,y))
   assert.ok(meshes(w.oneCentral).includes(top.mesh)&&top.height>76&&top.height<78)
   assert.ok(base.every(h=>meshes(w.horizon).includes(h.mesh)))
   assert.ok(Math.abs(top.depth-1457)<2&&base.every(h=>Math.abs(h.depth-1440)<5))
   assert.ok(base[0].height>18&&base[0].height<20.1&&base[2].height<.5&&base[2].height>0)
   const hotels=[562,619,703].map(x=>hit(x,445))
   assert.deepEqual(hotels.map(h=>h.mesh.parent.name),['west:wynn:silhouette','west:wynn:silhouette','west:mgm:silhouette'])
   const actual=[top,...hotels,...base]
   for(const {mesh} of actual){
     assert.equal(mesh.material.fog,true,mesh.name+' cannot bypass the atmosphere at the bridge')
     assert.equal(mesh.material.color.r,1,'do not add another diffuse haze '+mesh.name)
     assert.equal(mesh.material.emissiveMap?.image.data[0]??0,0,'no baked fog colour in the unlit slot')
   }
   const through=actual.map(({depth})=>Math.exp(-((depth*(.00112+.00194*wet+.00022*night))**2)))
   assert.ok(Math.abs(through[0]-through[4])<.008)
   if(wet>=.6)assert.ok(through.every(v=>v<.0001))
   if(!wet&&!night){
     assert.ok(through[0]>.066&&through[0]<.072)
     assert.ok(through[4]>.071&&through[4]<.077)
     console.log('Sai Van day',actual.map(({depth},i)=>[+depth.toFixed(2),+through[i].toFixed(4)]))
   }
 }
})

test('the four 1.4 km hotel silhouettes retain the near materials and a single lit palette per site',t=>{
 const district=createWestDistrict(scenery.buildings),eye=new Vector3()
 t.after(()=>district.dispose())
 const first=new Map()
 district.traverse(o=>{if(o.isMesh)first.set(o,[o.material,o.material.version])})
 for(const [x,z,night,wet] of [[845,7,0,0],[-447,-77,.98,.79],[845,7,.9,.52],[-614,-156,0,0]]){
   district.update(eye.set(x,2,z),night,wet)
   for(const [m,[material,version]] of first){
     assert.equal(m.material,material)
     assert.equal(m.material.version,version)
   }
   if(x===845){
     assert.equal(district.children.filter(o=>o.visible).length,4)
     for(const site of district.children){
       const all=meshes(site)
       assert.ok(all.length>=2&&all.length<=3)
       assert.ok(all.every(m=>m.material.fog&&m.material.depthTest&&m.material.depthWrite))
       assert.equal(new Set(all.map(m=>m.material.emissiveMap)).size,1)
       assert.ok(all[0].material.emissiveMap.image.data[4]>0)
     }
   }
 }
})

test('the near glass and distant shell reuse fixed shader variants without a rain flash or geometry gap',t=>{
 const root=createOneCentral(scenery.buildings),eye=new Vector3(),owned=new Map(),released=new Map()
 t.after(()=>root.dispose())
 const at=d=>{
   root.update(eye.set(-740.3+d,1.64,302.3),.81,.93)
   const all=meshes(root)
   for(const m of all){
     if(!owned.has(m.material)){
       const mat=m.material
       owned.set(mat,mat.version)
       mat.addEventListener('dispose',()=>released.set(mat,1+(released.get(mat)??0)))
     }
     assert.equal(owned.get(m.material),m.material.version)
   }
   return all.find(m=>m.material.name==='curtain')
 }
 const first=at(41),close=first.material,glass=first.geometry
 const far=at(1450).material
 assert.equal(close.fog,false)
 assert.equal(far.fog,true)
 assert.equal(far.emissiveMap,close.emissiveMap)
 const density=.00112+.00194*.93+.00022*.81
 for(let trip=0;trip<3;trip++){
   for(const [d,mat] of [[100,far],[94,far],[88,close],[94,close],[98,close],[100,far],[36,close],[1400,far]]){
     const mesh=at(d)
     assert.equal(mesh.geometry,glass)
     assert.equal(mesh.material,mat)
     if(d>=88&&d<=100){
       const transmission=Math.exp(-((density*d)**2))
       const gain=mat.fog?transmission:mat.color.r
       assert.ok(Math.abs(gain-transmission)<.04,'rain handoff at '+d)
       assert.ok(Math.abs(mat.roughness-.10537)<.001)
     }
   }
 }
 assert.equal(owned.size,4)
 root.dispose();root.dispose()
 assert.equal(released.size,owned.size)
 assert.ok([...released.values()].every(n=>n===1))
})
