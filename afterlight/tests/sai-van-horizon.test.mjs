import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Horizon} from '../src/render/horizon.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {CityIndex} from '../src/world/index.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
data.roads=refineMarineRoads(data.roads)
const index=new CityIndex(data),grades=gradedRoads(data.roads),marine=data.roads.filter(isMarineRoad)
const {resident,scenery}=napePreload(index,grades,marine)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))

test('Sun Yat-Sen to the Sai Van turn keeps both banks in view without expanding simulation or duplicating bridge legs',()=>{
 const roads=new Map(scenery.roads.map(r=>[r.id,r])),buildings=new Set(scenery.buildings.map(b=>b.id))
 assert.equal(roads.size,scenery.roads.length)
 assert.equal(buildings.size,scenery.buildings.length)
 assert.deepEqual(resident.coverage,{west:-271,east:337,north:-164,south:385})
 for(const r of marine)assert.equal(roads.get(r.id),r)
 for(const r of scenery.roads)for(const n of r.nodes)assert.equal(scenery.altitude.get(n),grades.get(n)??0)
 // Include the outer turn past x=-2100 where a short extension would still pop.
 for(const id of [138279932,377881820,321628336,544692477,173871490,241886457,372591223]){
   for(const [x,z] of data.roads.find(r=>r.id===id).points){
     const ahead=index.select(x,z,400)
     for(const r of ahead.roads)assert.equal(roads.get(r.id),r,'road '+r.id+' from '+[x,z])
     for(const b of ahead.buildings)assert.ok(buildings.has(b.id),'building '+b.id+' from '+[x,z])
   }
 }
 const at={x:-1322.123,z:289.184,id:12}
 assert.deepEqual(selectView(index,grades,at).district,index.select(at.x,at.z,220))
})

test('the asphalt and roofs exist before, during and after the measured 82 m handoffs',()=>{
 function material(){
   const t=new Texture()
   t.userData.sharedSurface=true
   return {color:t,arm:t,normal:t}
 }
 const mats={road:material(),slab:material(),walk:material()}
 const city=new Waterfront(scenery,kernel,mats)
 let zone,step=0
 try{
   for(const [kind,id,x,z,before,after] of [
     ['road',321628337,-1467,268.375,[-1241.364,303.719],[-1322.123,289.184]],
     ['building',960062015,-1707.23,288.69,[-1403.620,279.834],[-1485.617,277.180]],
     ['building',1324661890,-2264.484,254.375,[-2036.164,332.003],[-2116.443,315.187]]
   ]){
     const heights=[]
     for(const focus of [before,after,before]){
       const view=selectView(index,grades,{x:focus[0],z:focus[1],id:++step})
       const next=new Zone(view,kernel,mats,true,resident,city)
       zone?.dispose();zone=next
       zone.update(new Vector3(after[0],1.6,after[1]),0,0)
       zone.updateMatrixWorld(true)
       const road=kind==='road',meshes=[]
       const collect=o=>{if(o.isMesh)meshes.push(o)}
       city.horizon.traverseVisible(o=>{if((o.name==='NAPE road continuations')===road)collect(o)})
       if(road)zone.street.children.filter(o=>o.isMesh&&o.material.map===mats.road.color).forEach(collect)
       else zone.block.traverseVisible(collect)
       const hit=new Raycaster(new Vector3(x,500,z),new Vector3(0,-1,0),0,550).intersectObjects(meshes,false)[0]
       assert.ok(hit,'absent '+kind+' '+id+' from '+focus)
       heights.push(hit.point.y)
       const near=view.district[road?'roads':'buildings'].some(o=>o.id===id)
       assert.equal(near,focus===after)
       assert.equal(road?city.horizon.visibleRoad(id):city.horizon.visibleBuilding(id),!near)
     }
     assert.ok(kind==='road'?Math.abs(heights[0]+.008)<.001:heights[0]>2)
     assert.ok(Math.max(...heights)-Math.min(...heights)<.05,'height jump '+id+' '+heights)
   }
   // Count the actual resident buffers including hidden indices, without a GPU or texture uploads.
   const original=index.select(-188,0,1230,930)
   const roads=[...new Map([...original.roads,...marine].map(r=>[r.id,r])).values()]
   const old=new Horizon({...scenery,roads,buildings:original.buildings},kernel,city.claimed)
   try{
     function size(h){
       const geos=h.children.map(m=>m.geometry)
       return {draws:geos.length,triangles:geos.reduce((n,g)=>n+g.index.count/3,0),
         bytes:geos.flatMap(g=>[g.index,...Object.values(g.attributes)]).reduce((n,a)=>n+a.array.byteLength,0)}
     }
     const a=size(old),b=size(city.horizon)
     assert.equal(b.draws,a.draws)
     assert.ok(b.triangles-a.triangles<=8000)
     assert.ok(b.bytes-a.bytes<=600*1024)
   }finally{old.dispose()}
 }finally{
   zone?.dispose();city.dispose()
   for(const m of Object.values(mats))m.color.dispose()
 }
})
