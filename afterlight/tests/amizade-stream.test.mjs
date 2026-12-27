import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {createPublicWalks} from '../src/roma/public-walks.ts'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(map),alt=gradedRoads(map.roads)
const {resident,scenery}=napePreload(index,alt)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))

test('Amizade keeps one forecourt across zones and releases each streamed M159',t=>{
 const texture=new Texture()
 texture.userData.sharedSurface=true
 const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
 const city=new Waterfront(scenery,kernel,mats)
 let zone,id=0
 t.after(()=>{zone?.dispose();city.dispose();texture.dispose()})
 const visit=(x,z,night=0,wet=0)=>{
  const old=zone,view=selectView(index,alt,{x,z,id:++id})
  zone=new Zone(view,kernel,mats,true,resident,city)
  old?.dispose()
  zone.update(new Vector3(x,1.6,z),night,wet)
 }
 const count=name=>zone.getObjectsByProperty('name',name).length
 const releases=new Map()
 function track(item){
  if(releases.has(item))return
  releases.set(item,0)
  item.addEventListener('dispose',()=>releases.set(item,releases.get(item)+1))
 }
 const posts=()=>zone.obstacles.filter(o=>o.x===-489.89&&o.z===-306.25)
 visit(-493,-307)
 assert.equal(count('M159 · 總統酒店'),1)
 assert.equal(posts().length,3)
 const printed=zone.getObjectByName('M159 · signs').material.map
 const details=zone.getObjectByName('M159 · details')
 track(printed);track(details.geometry)
 assert.ok(details.visible)
 const court=city.gardens.getObjectByName('友誼大馬路 · 置地前地')
 assert.ok(court)
 assert.equal(court.colliders.length,9)
 const paving=court.getObjectByName('Orient · calçada'),stone=city.gardens.getObjectByName('NAPE · limestone wave')
 assert.ok(stone.material.map)
 assert.equal(paving.material.map,stone.material.map)
 assert.equal(paving.material.bumpMap,stone.material.map)
 const dry=paving.material.roughness
 track(stone.material.map);track(paving.geometry);track(paving.material)
 zone.update(new Vector3(-292,1.6,-310),1,1)
 assert.ok(!details.visible&&paving.visible&&paving.material.roughness<dry)
 // The navigation window around Roma excludes M159, but the wider resident
 // render batch still contains its source. Keep that copy while it is cached.
 visit(110,0)
 assert.equal(count('M159 · 總統酒店'),1)
 assert.equal(posts().length,3)
 const cached=zone.getObjectByName('M159 · signs').material.map
 assert.notEqual(cached,printed)
 track(cached)
 assert.ok(!zone.getObjectByName('M159 · details').visible)
 visit(405,2)
 assert.equal(releases.get(cached),0)
 assert.equal(count('M159 · 總統酒店'),0)
 assert.equal(posts().length,0)
 assert.equal(releases.get(printed),1)
 assert.equal(releases.get(details.geometry),1)
 assert.ok(!paving.visible)
 assert.equal(releases.get(stone.material.map),0)
 visit(110,0)
 assert.equal(zone.getObjectByName('M159 · signs').material.map,cached)
 visit(-293,-311)
 assert.equal(count(court.name),1)
 assert.equal(zone.getObjectByName(court.name),court)
 assert.ok(paving.visible)
 assert.equal(paving.material.roughness,dry)
 for(const item of court.colliders)assert.equal(zone.obstacles.filter(o=>o===item).length,1)
 visit(-493,-307)
 assert.equal(count('M159 · 總統酒店'),1)
 assert.equal(posts().length,3)
 assert.ok(zone.getObjectByName('M159 · details').visible)
 track(zone.getObjectByName('M159 · signs').material.map)
 zone.dispose();zone=undefined
 city.dispose()
 for(const [item,n] of releases)assert.equal(n,1,item.name||item.uuid)
})

test('public walks never project the forecourt without its hotel claims',()=>{
 const walks=createPublicWalks(scenery,kernel,new Set([205784373]))
 try{
  assert.equal(walks.getObjectByName('Orient · calçada'),undefined)
 }finally{walks.dispose()}
})
