import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const text=readFileSync('public/GEODATA.txt','utf8')
const offer=JSON.parse(text.split('--- ODbL supplement / JSON ---\n')[1])
const fresh=()=>({...city,meta:{...city.meta},crossings:structuredClone(city.crossings)})
// Node edit times from the PBF are independent of the replication time.
const records=[
  [1942291743,10,'2026-02-10T16:01:18Z',113.5491557,22.1858197,'traffic_signals'],
  [8676728116,3,'2026-02-10T16:01:18Z',113.549323,22.18585,'traffic_signals'],
  [8676744418,3,'2025-04-24T03:08:02Z',113.5493807,22.1859376,'marked'],
  [8676744419,2,'2022-02-15T11:58:56Z',113.5494463,22.185734,'traffic_signals'],
  [8676744420,2,'2022-02-15T11:58:56Z',113.5493965,22.185811,'traffic_signals']
]

test('the ODbL offer records the original five crossing nodes, tags and edit dates',()=>{
  assert.equal(city.meta.sha256,'6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175')
  assert.equal(city.meta.asOf,'2026-12-25T21:21:35Z')
  for(const key of ['sha256','asOf','crs','rotation','licence','attribution'])
    assert.deepEqual(offer.meta[key],city.meta[key],key)
  const expected={}
  for(const [id,version,editTime,lon,lat,crossing] of records){
    const tags={highway:'crossing',crossing}
    if(crossing==='marked')tags['crossing:markings']='yes'
    expected[id]={version,editTime,ll:[lon,lat],point:city.crossings.find(m=>m.id===id).p,tags}
  }
  assert.deepEqual(offer.pedestrianCrossings,expected)
})

test('the city keeps its marker objects and only the five matching crossings acquire a tag',()=>{
  const map=fresh(),before=map.crossings.slice()
  const tags=new Map(records.map(([id,,,,,tag])=>[id,tag]))
  attachCrossingTags(map)
  assert.equal(map.crossings.length,city.crossings.length)
  assert.equal(map.crossings.filter(m=>m.crossing).length,5)
  for(const [i,m] of map.crossings.entries()){
    assert.equal(m,before[i])
    const original=city.crossings[i]
    assert.deepEqual(m,tags.has(original.id)?{...original,crossing:tags.get(original.id)}:original)
  }
  for(const m of map.crossings)Object.freeze(m)
  attachCrossingTags(map)
})

test('a stale or unidentified map cannot acquire crossing tags from another extract',()=>{
  for(const patch of [{asOf:'2026-12-24T21:21:35Z'},{sha256:'0'.repeat(64)},{asOf:undefined},{sha256:undefined}]){
    const map=fresh()
    Object.assign(map.meta,patch)
    attachCrossingTags(map)
    assert.deepEqual(map.crossings,city.crossings)
  }
})

test('a displaced, renumbered or already classified crossing keeps its own data',()=>{
  const map=fresh(),[x,z,other,existing,valid]=records.map(([id])=>map.crossings.find(m=>m.id===id))
  x.p[0]+=.01
  z.p[1]-=.01
  other.id=-1
  existing.crossing='marked'
  const before=structuredClone([x,z,other,existing])
  attachCrossingTags(map)
  assert.deepEqual([x,z,other,existing],before)
  assert.equal(valid.crossing,'traffic_signals')
})
