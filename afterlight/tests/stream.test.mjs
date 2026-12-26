import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex,contains} from '../src/world/index.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(city)
test('a tile cannot omit the middle of a long segment or duplicate overlapping tower geometry',()=>{
 const spot=index.select(63,0,35)
 assert.ok(spot.roads.some(r=>r.id===170528195))
 assert.ok(spot.buildings.some(b=>b.id===328757031))
 assert.ok(spot.buildings.some(b=>b.id===328757037))
 assert.ok(spot.buildings.every((b,i)=>spot.buildings.findIndex(o=>o.id===b.id)===i))
 assert.ok(spot.buildings.length<60)
 assert.ok(spot.land.some(p=>contains(63,0,p.points)))
})
test('stream from NAPE to Taipa, Cotai, Coloane and back without losing nodes or coast',()=>{
 const near=index.select(0,0,160)
 const names=['氹仔','路氹','路環']
 for(const name of names){
  const road=city.roads.find(r=>r.zh.includes(name) && r.points[0][1]>1900)
  assert.ok(road)
  const [x,z]=road.points[0]
  const area=index.select(x,z,280)
  assert.ok(area.roads.some(r=>r.id===road.id))
  assert.ok(!area.roads.some(r=>r.id===170528195))
  assert.ok(area.buildings.length>1)
 }
 assert.deepEqual(index.select(0,0,160),near)
})
