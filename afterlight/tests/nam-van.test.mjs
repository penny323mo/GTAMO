import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {makeKernel,surface} from '../src/world/street.ts'
import {contains} from '../src/world/index.ts'

import {attachNamVan} from '../src/world/nam-van.ts'
import {lakeRings,lakeSource} from '../src/world/nam-van-data.ts'

const bytes=readFileSync('public/macao.json.gz')
const doc=()=>JSON.parse(gunzipSync(bytes))
const markers=[[-1050,290],[-1020,263],[-1070,210],[-850,280],[-1270,190]]
const islands=[[-1212.69,-210.61],[-1296.64,-336.49],[-1221.7,-444.75],[-1097.15,8.53]]
const solid=(d,x,z)=>d.land.some(p=>contains(x,z,p.points))
const inside=(x,z)=>p=>contains(x,z,p.points)
const rawArea=p=>Math.abs(p.reduce((s,[x,z],i)=>{
 const [a,b]=p[(i+1)%p.length]
 return s+x*b-z*a
},0)/2)
const area=land=>land.reduce((s,p)=>s+rawArea(p.points),0)

test('the four islands and shared lake coast reproduce the downloadable ODbL survey without a new fetch',()=>{
 const supplement=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
 const relation=supplement.relations[7588101]
 assert.equal(relation.version,6)
 assert.equal(supplement.meta.sha256,lakeSource)
 assert.deepEqual(relation.members,lakeRings.map(({id},i)=>[id,i?'inner':'outer']))
 for(const {id,points} of lakeRings){
   const way=supplement.ways[id]
   assert.ok(way.closed&&!way.partial&&way.version>0)
   assert.deepEqual(way.points,points)
 }
 const [outer,...islets]=lakeRings.map(w=>rawArea(w.points))
 assert.ok(Math.abs(outer-islets.reduce((a,b)=>a+b)-407208.9537)<.001)
})

test('changed PBF, stale coastline, partial or repeated island packets all fail closed',async()=>{
 for(const alter of [
   c=>c.meta.sha256='changed',c=>c.meta.asOf='updated',
   c=>c.land.find(l=>l.id===1).points[240][0]+=.01,
   c=>c.land.find(l=>l.id===1).points.splice(731,1),
   c=>c.land.push(structuredClone(lakeRings[2])),
   c=>c.land.push(structuredClone(c.land.find(l=>l.id===1))),
 ]){
   const city=doc()
   alter(city)
   const saved=structuredClone(city.land)
   await attachNamVan(city)
   assert.deepEqual(city.land,saved)
 }
 const city=doc()
 await attachNamVan(city)
 const original=structuredClone(city.land)
 await attachNamVan(city)
 assert.deepEqual(city.land,original)
 const first=city.land.find(l=>l.id===1)
 first.points[800][0]+=20
 city.land.find(i=>i.id===655139192).points[1][0]+=20
 const fresh=doc()
 await attachNamVan(fresh)
 assert.deepEqual(fresh.land,original)
})

let serial=0
async function worker(t){
 const old=globalThis.self,messages=[]
 globalThis.self={postMessage:m=>messages.push(structuredClone(m))}
 t.after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old})
 t.mock.method(globalThis,'fetch',async url=>{
   assert.equal(url,'map')
   return new Response(bytes)
 })
 await import('../src/world/worker.ts?case='+ ++serial)
 return async data=>{
   await self.onmessage({data})
   assert.equal(messages.length,1)
   const msg=messages.pop()
   assert.notEqual(msg.event,'failure',msg.message)
   return msg
 }
}

test('Nam Van map and collision remove the full lake, retain the four islands and both live carriageways',async t=>{
 const ask=await worker(t),d=doc()
 for(const preloadStreet of [true,false]){
   const ready=await ask({event:'start',url:'map',preloadStreet})
   for(const [x,z] of markers){
     assert.ok(!solid(ready,x,z),'dry lake on chart at '+x+','+z)
     const v=await ask({event:'view',x,z,id:1})
     assert.equal(surface(v.district,v.altitude,x,z,0).kind,'sea')
   }
   assert.ok(Math.abs(area(d.land)-area(ready.land)-407208.9537)<.001)
   for(const [x,z] of islands){
     const v=await ask({event:'view',x,z,id:2})
     assert.equal(v.district.land.filter(inside(x,z)).length,1)
     assert.ok(solid(ready,x,z))
     assert.equal(surface({...v.district,roads:[]},v.altitude,x,z,0).kind,'land')
   }
   const v=await ask({event:'view',x:-1020,z:341,id:3})
   for(const id of [138279930,138279927]){
     const road=v.district.roads.find(r=>r.id===id)
     assert.ok(road?.bridge)
     const [[x,z],[u,w]]=road.points
     for(let i=1;i<200;i++){
       const g=surface(v.district,v.altitude,x+(u-x)*i/200,z+(w-z)*i/200,0)
       assert.equal(g.road?.id,id)
     }
   }
 }
})

test('water remains visible through streamed approaches and the far islets stay above the surface',async t=>{
 const ask=await worker(t)
 const {scenery,resident}=await ask({event:'start',url:'map',preloadStreet:true})
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm')),tex=new Texture()
 tex.userData.sharedSurface=true
 const mat={color:tex,arm:tex,normal:tex},mats={road:mat,slab:mat,walk:mat}
 const waterfront=new Waterfront(scenery,kernel,mats)
 let zone
 try{
   for(const [x,z] of [[-445.5,255],[-757,360],[-919,360],[-1020,342],[-1150,315],[-1560,281],[-1050,60]]){
     const v=await ask({event:'view',x,z,id:12})
     const old=zone
     zone=new Zone(v,kernel,mats,true,resident,waterfront)
     old?.dispose()
     zone.updateMatrixWorld(true)
     const ray=(x,z)=>new Raycaster(new Vector3(x,.001,z),new Vector3(0,-1,0),0,2.1)
       .intersectObjects(zone.street.children.filter(m=>m.isMesh&&!m.isInstancedMesh),false)[0]
     const sea=zone.street.children.find(m=>m.material?.name==='外港 · wind and cross swell')
     assert.ok(sea)
     for(const [a,b] of markers){
       const hit=ray(a,b)
       assert.ok(hit?.object===sea&&hit.point.y<-.5,'rendered mainland over Nam Van '+[x,z,a,b,hit?.point.y])
     }
     for(const [a,b] of islands)assert.ok(ray(a,b)?.point.y>-.1,'lost islet '+[a,b,x,z])
   }
 }finally{zone?.dispose();waterfront.dispose();tex.dispose()}
})
