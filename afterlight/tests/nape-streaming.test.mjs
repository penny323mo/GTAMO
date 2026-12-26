import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import * as districts from '../src/world/district.ts'
import * as render from '../src/render/zone.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),height=gradedRoads(city.roads)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const view=(x,z,id=1)=>districts.selectView(index,height,{x,z,id})
const walk=[[24,-10.56],[108,-10.56],[136,65],[137,150],[137,68],[138,-16],[137,-105],[0,-111],[3,24],[2,122],[-95,0],[-178,0],[245,0],[24,-10.56]]
function surfaces(){
 const t=new Texture();t.userData.sharedSurface=true
 const mat={color:t,arm:t,normal:t}
 return {road:mat,slab:mat,walk:mat}
}
test('preload covers the full active query and every graded road node after both turns',()=>{
 const {resident,scenery}=districts.napePreload(index,height)
 for(const [x,z] of walk){
  const v=view(x,z)
  for(const key of Object.keys(v.district)){
   const features=new Set(resident.district[key])
   for(const obj of v.district[key])assert.ok(features.has(obj),[x,z,key,obj.id].join(' / '))
  }
  for(const [id,y] of v.altitude)assert.equal(resident.altitude.get(id),y)
 }
 assert.ok(scenery.buildings.length>500&&scenery.roads.length>600)
 assert.ok(scenery.buildings.some(b=>b.id===192179934)&&scenery.buildings.some(b=>b.id===164195448))
})
test('turns and backtracking retain the view, street objects, GPU resources and obstacles while navigation advances',()=>{
 const art=surfaces(),{resident,scenery}=districts.napePreload(index,height)
 const harbour=new render.Waterfront(scenery,kernel,art)
 const zone=new render.Zone(view(24,-10.56),kernel,art,true,resident,harbour)
 const objects=()=>{const list=[];zone.traverse(o=>list.push(o.uuid));return list}
 try{
  const original=objects(),bodies=zone.obstacles
  let count=1,freed=0
  zone.traverse(o=>o.geometry?.addEventListener('dispose',()=>freed++))
  for(const [x,z] of walk){
    const v=view(x,z,++count)
    assert.equal(zone.retain(v),true)
    assert.equal(zone.data,v);assert.equal(zone.obstacles,bodies)
    assert.deepEqual(objects(),original)
  }
  assert.equal(freed,0)
  assert.equal(zone.retain(view(690,-49)),false)
  assert.equal(zone.getObjectsByProperty('name','roma:road').length,1)
  assert.ok(bodies.length>100)
 }finally{zone.dispose();harbour.dispose()}
})
test('far and close geometry have single ownership, persist through leave and return, and release exactly once',()=>{
 const mats=surfaces(),{resident,scenery}=districts.napePreload(index,height)
 const city=new render.Waterfront(scenery,kernel,mats)
 const visited=new Set(),released=new Map()
 city.traverse(o=>{
   if(o.geometry&&!released.has(o.geometry)){
     const g=o.geometry;released.set(g,0);g.addEventListener('dispose',()=>released.set(g,released.get(g)+1))
   }
 })
 let old
 try{
  const original=city.roma,buffer=city.horizon.children.map(mesh=>mesh.geometry.index)
  assert.ok(buffer.length>=3&&buffer.length<8)
  const target=new Set([...city.claimed])
  for(const [x,z] of [[24,-10.56],[592,-48],[-730,96],[113,-10.7]]){
   const v=view(x,z),zone=new render.Zone(v,kernel,mats,true,resident,city)
   old?.dispose();old=zone
   zone.update(new Vector3(x,2,z),.3,.8)
   assert.equal(city.roma,original)
   const source=(zone.resident??v).district
   const near=new Set(source.buildings.map(b=>b.id)),roads=new Set(source.roads.map(r=>r.id))
   const regular=new Set(zone.block.solids.map(b=>b.id))
   for(const b of scenery.buildings){
    const active=city.horizon.visibleBuilding(b.id)
    assert.equal(Number(active)+Number(target.has(b.id))+Number(regular.has(b.id)),1,'ownership '+b.id)
    if(active)visited.add(b.id)
    if(near.has(b.id))assert.equal(active,false)
   }
   for(const r of scenery.roads)assert.equal(city.horizon.visibleRoad(r.id),!roads.has(r.id)&&r.id!==170528195,'road '+r.id)
   city.horizon.children.forEach((mesh,k)=>{
     assert.equal(mesh.geometry.index,buffer[k])
     assert.ok(mesh.geometry.drawRange.count>0&&mesh.geometry.drawRange.count<=buffer[k].count)
   })
   assert.equal(zone.getObjectsByProperty('name','roma:road').length,1)
   for(const n of released.values())assert.equal(n,0)
  }
  assert.ok(visited.size>450)
 }finally{old?.dispose();city.dispose();city.dispose()}
 for(const [g,n] of released)assert.equal(n,1,g.type+' dispose count')
})
