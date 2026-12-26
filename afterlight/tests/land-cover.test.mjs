import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {landUse} from '../src/world/greens.ts'
import {isLawn,isGardenPath} from '../src/world/ground-cover.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const offer=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
test('all 83 park, lawn and recreation classes come from the separately downloadable conversion',()=>{
  assert.deepEqual(offer.landUse,landUse)
  assert.equal(Object.keys(landUse).length,83)
  for(const k in landUse)assert.ok(city.parks.some(p=>p.id===Number(k)))
  for(const id of [1012327622,307049831,1024726895,1024726909,192180025])assert.equal(isLawn(id),false,String(id))
  for(const id of [805212877,805212878,192180024,192180018,1350302366])assert.equal(isLawn(id),true,String(id))
  assert.equal(isGardenPath(542097315),true)
  for(const id of [819061603,206824223,753347549,1031306888])assert.equal(isGardenPath(id),false)
})
test('six groups of 22 channel markers have the same provenance and metric coordinates as the city',()=>{
  const {marks,channels}=offer
  assert.equal(Object.keys(channels).length,6)
  assert.equal(Object.keys(marks).length,22)
  assert.equal(new Set(Object.values(channels).flat()).size,22)
  for(const id of Object.values(channels).flat()){
    const n=marks[id]
    assert.ok(n.version>0&&n.editTime.length>15)
    assert.ok(n.point.length===2&&n.point.every(Number.isFinite))
    assert.ok(n.tags['seamark:name']&&n.tags['seamark:type'])
  }
  assert.deepEqual(marks[10886802297].point,[703.52,1320.13])
})
