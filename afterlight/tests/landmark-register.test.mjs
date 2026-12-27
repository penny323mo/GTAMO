import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {walks,landmarks,entryPoint} from '../src/world/walks.ts'
import {crossings} from '../src/world/marine-roads.ts'

const read=p=>readFileSync(p)
const register=()=>JSON.parse(read('design/roma/landmark-register.json'))
const data=JSON.parse(gunzipSync(read('public/macao.json.gz')))
const aux=JSON.parse(read('public/GEODATA.txt').toString().split('--- ODbL supplement / JSON ---\n')[1])
const hash=b=>createHash('sha256').update(b).digest('hex')
test('the site register covers the actual mounted replacements and their distinct physics owners',async()=>{
 const r=register()
 const {manifest}=await import('../tools/gis/landmarks.mjs')
 assert.deepEqual(r.scene,manifest)
 assert.equal(r.source.sha256,data.meta.sha256)
 assert.equal(r.source.asOf,aux.meta.asOf)
 assert.equal(r.source.streetsAccepted,0)
 assert.equal(r.source.required,200)
 assert.equal(r.scene.inventory.buildings,1353)
 assert.equal(r.scene.inventory.roads,1450)
 assert.ok(r.scene.owned.length>=68)
 assert.ok(r.scene.fronts.length>=4)
 const direct=[...r.scene.owned,...r.scene.fronts]
 assert.equal(new Set(direct).size,direct.length)
 assert.deepEqual(r.sites.map(s=>s.id).sort((a,b)=>a-b),direct.sort((a,b)=>a-b))
 for(const s of r.sites){
   const b=data.buildings.find(b=>b.id===s.id)
   assert.equal(s.points,b.points.length)
   assert.ok(s.version>0&&Date.parse(s.edited)<=Date.parse(r.source.asOf))
   assert.ok(s.lon>113&&s.lon<114&&s.lat>22&&s.lat<23&&s.gap.length>4)
   assert.equal(s.visualApproval,false)
   assert.ok(s.bearing>=0&&s.bearing<360&&entryPoint(s.from))
   assert.equal(typeof r.references[s.ref].file,'string')
 }
})
test('all relations, approach controls, marine links, walks and caveats are accounted for',()=>{
 const r=register()
 assert.equal(r.relations.length,8)
 for(const {id,version,members} of r.relations){
   assert.equal(version,aux.relations[id].version)
   assert.deepEqual(members,aux.relations[id].members)
 }
 assert.deepEqual(r.relations.map(v=>String(v.id)).sort(),Object.keys(aux.relations).sort())
 for(const key of ['ways','marks','landmarks','busBays','approaches','pedestrianCrossings']){
   assert.equal(r.supplement[key],Object.keys(aux[key]).length)
 }
 const grouped=Object.entries(crossings).flatMap(([name,g])=>Object.values(g).flat().map(id=>name+'-'+id))
 assert.deepEqual(r.bridges.map(b=>b.bridge+'-'+b.id).sort(),grouped.sort())
 const stops=[...walks,...['zone-b','sun-yat-sen'].map(entryPoint),...landmarks]
 assert.equal(stops.length,22)
 for(const [i,s] of stops.entries()){
   const o=r.visits[i]
   assert.deepEqual([o.id,o.zh,o.pt,o.x,o.z],[s.id,s.zh,s.pt,...s.point])
   assert.ok(o.azimuth>=0&&o.azimuth<360)
   assert.equal(o.writesStop,walks.includes(s))
 }
 assert.equal(r.visits.length,stops.length)
 assert.equal(r.source.supplementSha256,hash(read('public/GEODATA.txt')))
 assert.equal(r.source.citySha256,hash(read('public/macao.json.gz')))
 for(const v of Object.values(r.references)){
   assert.ok(read('design/'+v.file).length>100)
   assert.ok(v.gap&&v.works&&v.reviewed==='2026-12-27')
   for(const p of v.photos){
     assert.match(p.captured,/^20\d\d-\d\d-\d\d/)
     assert.ok(p.uploadedUTC===null||p.uploadedUTC.endsWith('Z'))
     assert.ok(p.published===null&&p.licence&&p.url.startsWith('https://'))
     assert.equal(p.inGame,false)
   }
 }
})
