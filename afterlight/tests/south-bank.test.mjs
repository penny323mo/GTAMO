import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))

test('the bank visible across the water uses independent Taipa footprints with tagged heights or levels',()=>{
 const distant=scenery.taipa
 assert.ok(distant?.towers.length>65)
 for(const b of distant.towers){
   assert.ok(city.buildings.includes(b))
   assert.ok(b.heightSource!=='unknown'&&b.height>=24)
   assert.ok(!scenery.buildings.includes(b))
 }
 assert.equal(new Set(distant.towers.map(b=>b.id)).size,distant.towers.length)
 assert.ok(distant.shoreline.length>52)
})
test('three ridges use measured terrestrial elevations without a fictitious wall or peaks at sea',async()=>{
 const {terrain}=await import('../src/roma/taipa-relief.ts')
 assert.equal(terrain.length,3)
 for(const [i,[x,z,low,high]] of [[0,3637,144,170],[-1643,2685,84,115],[-497,2840,42,75]].entries()){
   const p=terrain[i]
   const heights=p.rows.flat(),top=Math.max(...heights)
   assert.ok(top>=low&&top<=high,'peak '+i+' / '+top)
   const k=heights.indexOf(top),u=p.x+p.step*(k%p.rows[0].length),v=p.z+p.step*Math.floor(k/p.rows[0].length)
   assert.ok(Math.hypot(x-u,z-v)<278,'position '+i)
   assert.ok(p.z>2090&&p.step<=60&&p.step>=26)
   assert.ok(heights.every(n=>Number.isInteger(n)&&n>=0))
   assert.ok(p.rows[0].every(n=>n===0)&&p.rows.at(-1).every(n=>n===0))
   assert.ok(p.rows.every(r=>r.length===p.rows[0].length&&r[0]===0&&r.at(-1)===0))
 }
})
test('offshore view uses bounded solid geometry, weather, real coordinates and no new resources while moving',async()=>{
 const {createBank}=await import('../src/render/south-bank.ts')
 const bank=createBank(scenery.taipa)
 const mats=new Map(),geos=new Map()
 const eye=new Vector3(-185,1.65,268)
 let all=0
 try{
   bank.update(eye,0,0)
   bank.traverseVisible(o=>{
     if(!o.isMesh)return
     const geo=o.geometry
     all+=geo.index.count/3
     geo.computeBoundingBox()
     assert.ok(geo.boundingBox.min.z>1470&&geo.boundingBox.max.z<4850)
     assert.ok(geo.attributes.position.array.every(Number.isFinite))
     mats.set(o.material,o.material.color.clone())
     if(!geos.has(geo)){geos.set(geo,0);geo.addEventListener('dispose',()=>geos.set(geo,geos.get(geo)+1))}
   })
   assert.ok(all>2300&&all<45000&&geos.size<=4)
   for(let i=0;i<=60;i++)bank.update(eye.set(-180+i,1.65,283-i),i/60,i/60)
   bank.traverseVisible(o=>{if(o.isMesh)assert.ok(geos.has(o.geometry))})
   for(const [m,before] of mats)assert.ok(!m.color.equals(before))
   bank.update(eye.set(-186,3,2414),0,0)
   assert.equal(bank.visible,false)
 }finally{bank.dispose();bank.dispose()}
 for(const n of geos.values())assert.equal(n,1)
})
