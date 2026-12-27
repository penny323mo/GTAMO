import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {Avenue} from '../src/render/avenue.ts'
import {surface,makeKernel} from '../src/world/street.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {clipNamVanBank} from '../src/world/nam-van-bank.ts'

const bytes=readFileSync('public/macao.json.gz')
const base=JSON.parse(gunzipSync(bytes))
const park=d=>d.parks.find(p=>p.id===960068373)
const host=d=>d.land.find(p=>p.id===1)
const fixture=()=>structuredClone({meta:base.meta,land:base.land,parks:base.parks})
const area=ring=>Math.abs(ring.reduce((sum,[x,z],i)=>{
 const [a,b]=ring[(i+1)%ring.length]
 return sum+x*b-z*a
},0)/2)

test('only the 4.565 m² wet tip of 960068373 is removed along the surveyed bank',async()=>{
 const d=fixture()
 await attachNamVan(d)
 const before=structuredClone(d),original=park(d).points
 await clipNamVanBank(d)
 const result=park(d).points
 assert.ok(Math.abs(area(original)-area(result)-4.565344239)<1e-7)
 assert.deepEqual(result.slice(0,15),original.slice(0,15))
 assert.deepEqual(result.slice(20),original.slice(15))
 assert.deepEqual(result.slice(16,19),[[-893.6,-115.29],[-895.37,-112.01],[-897.85,-106.31]])
 for(const [i,x,z] of [[15,-892.6656856267753,-116.78887880300319],[19,-901.4307762788824,-98.07772512355]]){
   assert.ok(Math.hypot(result[i][0]-x,result[i][1]-z)<1e-8)
 }
 park(before).points=structuredClone(result)
 await clipNamVanBank(d)
 assert.deepEqual(d,before)
 result[17][0]+=1
 assert.deepEqual(d.land,before.land)
})

test('the bank requires a single, exact source pair and a successfully joined lake',async()=>{
 const d=fixture()
 await clipNamVanBank(d)
 assert.deepEqual(d,fixture())
 await attachNamVan(d)
 for(const alter of [
   c=>c.meta.sha256='different',c=>c.meta.asOf='different',
   c=>park(c).points[1][0]+=.01,c=>host(c).points[1023][0]+=.01,
   c=>c.parks.push(structuredClone(park(c))),c=>c.land.push(structuredClone(host(c))),
   c=>c.parks=[],c=>c.land=[],
 ]){
   const copy=structuredClone(d)
   alter(copy)
   const original=structuredClone(copy)
   await clipNamVanBank(copy)
   assert.deepEqual(copy,original)
 }
})

test('worker view and Avenue no longer draw lawn over sea on either side of the bend',async t=>{
 const old=globalThis.self,messages=[]
 globalThis.self={postMessage:m=>messages.push(structuredClone(m))}
 t.after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old})
 t.mock.method(globalThis,'fetch',async()=>new Response(bytes))
 await import('../src/world/worker.ts?bank')
 const ask=async data=>{
   await self.onmessage({data})
   assert.equal(messages.length,1)
   const msg=messages.pop()
   assert.notEqual(msg.event,'failure',msg.message)
   return msg
 }
 const k=await makeKernel(readFileSync('public/ribbon.wasm')),tex=new Texture()
 tex.userData.sharedSurface=true
 t.after(()=>tex.dispose())
 const m={color:tex,arm:tex,normal:tex}
 for(const preloadStreet of [true,false]){
   await ask({event:'start',url:'map',preloadStreet})
   const view=await ask({event:'view',id:1,x:-897,z:-109})
   const avenue=new Avenue(view,k,{road:m,slab:m,walk:m})
   t.after(()=>avenue.dispose())
   avenue.updateMatrixWorld(true)
   const ground=avenue.children.filter(m=>m.isMesh&&!m.isInstancedMesh)
   for(const [x,z,kind] of [[-895.4,-111.11,'sea'],[-893.98,-114.5,'sea'],[-896.4247,-109.16,'sea'],[-896.7,-115.3,'land']]){
     assert.equal(surface(view.district,view.altitude,x,z,0).kind,kind)
     const hits=new Raycaster(new Vector3(x,.001,z),new Vector3(0,-1,0),0,2.1).intersectObjects(ground,false)
     assert.ok(hits.length)
     assert.equal(hits.some(r=>r.object.name==='NAPE · planted ground'),kind==='land',String([x,z]))
   }
 }
})
