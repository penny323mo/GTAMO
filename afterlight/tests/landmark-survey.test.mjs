import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const aux=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
test('the hotel, park, museums and tower retain relation-level evidence independent of their outer ways',()=>{
 const expected={13857747:['hotel','27.8'],6279959:['yes','23.1'],10366309:['commercial','39'],2590433:['civic'],10677169:['yes'],21176879:['yes']}
 for(const [id,[type,height]] of Object.entries(expected)){
   const {members,tags}=aux.relations[id]
   assert.equal(tags.building,type)
   assert.equal(tags.height,height)
   for(const [member] of members)assert.ok(aux.ways[member].points.length>1)
 }
 assert.equal(aux.relations[11551012].tags.leisure,'park')
 assert.equal(aux.relations[7588101].tags.water,'lake')
 for(const id of [676039937,676039938]){
   const w=aux.ways[id]
   assert.equal(w.tags.covered,'yes')
   assert.deepEqual(w.points,city.roads.find(r=>r.id===id).points)
 }
 assert.equal(aux.approaches[4063022887].tags.highway,'crossing')
 assert.equal(aux.pedestrianCrossings[4063022887],undefined,'no inferred marking')
 for(const id of [3761479450,7029028733])assert.equal(aux.approaches[id].tags.amenity,'parking_entrance')
})
test('the four platform outlines and 14 lettered bays belong to the same snapshot',()=>{
 assert.equal(aux.meta.asOf,city.meta.asOf)
 assert.ok(aux.ways[751920612].closed)
 for(const id of [792954599,792954600,792954601,792954602]){
   const w=aux.ways[id]
   assert.ok(w.closed&&w.points.length>9&&!w.partial)
   assert.equal(w.tags.public_transport,'platform')
 }
 const marks=Object.values(aux.busBays)
 assert.equal(marks.length,14)
 assert.deepEqual(marks.map(n=>n.tags.local_ref).sort(),'A1 A2 A3 B1 B2 B3 C1 C2 D1 D2 D3 E1 E2 E3'.split(' '))
 for(const [key,m] of Object.entries(aux.busBays)){
   assert.ok(m.ll[0]>113&&m.ll[1]>22&&m.version>0&&m.editTime)
   assert.match(m.tags.asset_ref,/^M172(\/\d+)?$/)
   assert.deepEqual(city.stops.find(n=>n.id===Number(key))?.p,m.point)
 }
})
