import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {zoneB} from '../src/roma/zone-b-data.ts'
import {reclaimedContours} from '../src/roma/reclaimed-contours.ts'

const input=readFileSync('design/roma/zone-b/source.json')
const source=JSON.parse(input)
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const text=readFileSync('public/GEODATA.txt','utf8')
const offer=JSON.parse(text.split('--- ODbL supplement / JSON ---\n')[1])
const rows=v=>Array.isArray(v)?v:[v]
const tags={grass:'landuse',parking:'amenity',water:'water',buildings:'building',greenfield:'landuse',
  treeRows:'natural',paths:'highway',streams:'waterway',place:'place',gates:'barrier',entrances:'entrance',signals:'highway'}
const byId=(list,id)=>list.find(v=>v.id===id)

test('Zone B audit uses the exact city PBF, with edit dates independent of photographs',()=>{
  assert.equal(createHash('sha256').update(input).digest('hex'),'2dfed580b97cbd7c271e9008336f0338c84853f2390d97c91a538c6e135d0204')
  for(const key of ['sha256','asOf','origin','crs','rotation','licence','attribution'])
    assert.deepEqual(source.meta[key],city.meta[key],key)
  assert.equal(source.meta.coordinateOrder,'lon,lat')
  assert.equal(source.ways.length,25)
  assert.equal(source.nodes.length,5)
  for(const item of [...source.ways,...source.nodes]){
    assert.ok(item.version>=1&&Date.parse(item.edited)<=Date.parse(source.meta.asOf))
    assert.ok(item.nodes?item.nodes.length===item.ll.length:item.ll.length===2)
  }
})

test('the offline ODbL offer contains every Zone B source record and exact display coordinate',()=>{
  assert.ok(offer.zoneB,'missing Zone B in the downloadable database')
  const {ways,nodes,...meta}=offer.zoneB
  assert.deepEqual({...meta,ways:ways.map(({points,...w})=>w),nodes:nodes.map(({point,...n})=>n)},source)
  assert.deepEqual(meta.roads,zoneB.roads)
  const checked=new Set()
  for(const [key,tag] of Object.entries(tags))for(const row of rows(zoneB[key])){
    const way='points' in row, record=byId(way?ways:nodes,row.id)
    assert.ok(record,'missing '+row.id)
    const t=record.tags
    assert.equal(row.kind,t[tag]);assert.equal(row.zh,t['name:zh-Hant']??t['name:zh']??'')
    assert.equal(row.pt,t['name:pt']??'')
    if(way){
      assert.equal(row.access,t.access??'')
      assert.deepEqual(row.points,record.points)
      assert.equal(row.points.length,record.nodes.length-Number(record.nodes[0]===record.nodes.at(-1)))
    }else assert.deepEqual([row.x,row.z],record.point)
    const id=(way?'w':'n')+row.id
    assert.ok(!checked.has(id),id)
    checked.add(id)
  }
  assert.equal(checked.size,ways.length+nodes.length)
})

test('reclaimed land retains the mapped channel, culvert, structures, paths and service bridge',()=>{
  for(const [key,table] of Object.entries({grass:'parks',water:'water',buildings:'buildings',paths:'paths'}))
    for(const row of rows(zoneB[key]))assert.deepEqual(row.points,byId(city[table],row.id).points)
  assert.equal(byId(source.ways,1272213521).tags.tunnel,'culvert')
  assert.equal(byId(source.ways,1272213521).tags.layer,'-1')
  assert.equal(byId(source.ways,494853815).tags.waterway,'stream')
  assert.ok(zoneB.buildings.every(w=>w.kind==='yes'&&!w.zh&&!w.pt))
  assert.deepEqual(zoneB.roads,source.roads)
  const roads=zoneB.roads.map(id=>byId(city.roads,id))
  assert.equal(new Set(zoneB.roads).size,40)
  assert.ok(roads.every(r=>r.kind==='service'))
  assert.equal(roads.filter(r=>r.access==='private').length,22)
  assert.deepEqual(roads.filter(r=>r.bridge).map(r=>r.id),[548115258])
})

test('the public lot, two bus depots, two unnamed lots and separate gate nodes remain distinct',()=>{
  const {parking,place}=zoneB
  assert.equal(place.zh,'新城B區')
  assert.equal(place.pt,'Zona B dos Novos Aterros Urbanos')
  assert.deepEqual(parking.map(w=>w.id),[548115256,738913775,738913776,1265047722,1265047726])
  assert.equal(byId(parking,548115256).access,'private')
  assert.equal(byId(parking,1265047726).access,'')
  assert.equal(byId(parking,1265047722).zh,'新城B區停車場')
  assert.deepEqual(parking.filter(w=>!w.zh&&!w.pt).map(w=>w.id),[738913775,738913776])
  for(const [node,road] of [[12099151422,1306400401],[12099281872,1306413146],[12099448216,1306429013]]){
    const n=byId([...zoneB.gates,...zoneB.entrances],node)
    const r=byId(city.roads,road)
    assert.deepEqual([n.x,n.z],r.points[r.nodes.indexOf(node)])
    assert.equal(byId(source.ways,1265047722).nodes.includes(node),false)
  }
})

test('the ODbL download exposes each clipped reclaimed contour used for ground cover',()=>{
  assert.ok(Array.isArray(offer.reclaimedContours),'missing clipped reclaimed contours')
  assert.deepEqual(offer.reclaimedContours,reclaimedContours)
})
