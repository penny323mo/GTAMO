import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as coast from '../src/roma/coast-survey.ts'
import {plazaWays} from '../src/roma/plaza-data.ts'
import {artRing} from '../src/roma/east-art.ts'
import {theatreRing} from '../src/roma/east-theatre.ts'
import {wynnPodium,wynnCourt,westFootprints} from '../src/roma/west-anchors.ts'
const txt=readFileSync('public/GEODATA.txt','utf-8')
const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const aux=()=>{
 const marker='--- ODbL supplement / JSON ---\n'
 assert.ok(txt.includes(marker),'missing public data offer')
 const d=JSON.parse(txt.slice(txt.indexOf(marker)+marker.length))
 assert.equal(d.meta.sha256,map.meta.sha256)
 assert.equal(d.meta.asOf,map.meta.asOf)
 assert.equal(d.meta.crs,map.meta.crs)
 assert.deepEqual(d.meta.rotation,map.meta.rotation)
 return d
}
test('all park and coast metre rings are downloadable in the offline public data offer',()=>{
 const {ways}=aux()
 for(const [k,p] of Object.entries({...plazaWays,...coast.envelopes}))assert.deepEqual(ways[k].points,p,k)
 const ids={bridge:968963802,apron:192179912,island:9762043,play:1024726895,smallPlay:1024726909,gateball:1024726910,
  roller:1024726899,court:1024726898,park:192180025,walk:770557470,starWalk:708558323,shore:543902198}
 for(const [key,id] of Object.entries(ids))assert.deepEqual(ways[id].points,coast[key],key)
 assert.equal(ways[543902198].partial,true)
 for(const way of Object.values(ways)){
   assert.ok(way.version>0&&way.editTime.length>15&&way.points.length>=2)
   assert.ok(way.points.flat().every(Number.isFinite))
 }
})
test('theatre, museum, hotel podium and inner court retain their provenance',()=>{
 const {ways,relations}=aux()
 for(const [k,p] of Object.entries(westFootprints))assert.deepEqual(ways[k].points,p.points,k)
 assert.deepEqual(ways[192179917].points,theatreRing)
 assert.deepEqual(relations[10677169].members,[[192179918,'outer'],[770372402,'outer']])
 assert.deepEqual(ways[192179918].points,artRing)
 assert.deepEqual(ways[770372402].points,[artRing.at(-1),artRing[0]])
 assert.deepEqual(relations[6279959].members,[[422413308,'outer'],[422413309,'inner']])
 assert.deepEqual(ways[422413308].points,wynnPodium)
 assert.deepEqual(ways[422413309].points,wynnCourt)
})
test('the adapted height model has separate provenance, rights, and an exact source file ID',()=>{
 assert.match(txt,/produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014/)
 assert.ok(txt.includes('074e13244e6da6745bcf76150fdc6e06f774140a7aac796785922fce962eacbb'))
 assert.ok(txt.includes('© OpenStreetMap contributors')&&txt.includes('macao.json.gz'))
})
