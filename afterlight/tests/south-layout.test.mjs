import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {contains} from '../src/world/index.ts'
import {roadAt} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {zoneB} from '../src/roma/zone-b-data.ts'
import {southLayout,placeAt} from '../src/roma/south-layout.ts'
import {streetPlanting} from '../src/roma/public-green.ts'
import {walks} from '../src/world/walks.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const plan=southLayout(scenery.roads)
const lots=zoneB.parking
const route=[[-460,401],[-465,414],[-480,423],[-516,432],[-590,470],[-636,480],[-795,514],[-900,528]]
const probes=(s)=>[[-1,-1],[1,-1],[1,1],[-1,1],[0,0]].map(([u,v])=>[
  s.x+u*s.width*.5*Math.cos(s.yaw)+v*s.depth*.5*Math.sin(s.yaw),
  s.z-u*s.width*.5*Math.sin(s.yaw)+v*s.depth*.5*Math.cos(s.yaw)])
const distance=(x,z)=>Math.min(...route.slice(1).map((p,i)=>projectToSegment(x,z,route[i],p).distance))

test('the six streaming views keep a real bilingual district fallback on the anonymous reclaimed lots',()=>{
  const mgm=walks.find(w=>w.id==='mgm')
  for(const [x,z] of route){
    const got=placeAt(x,z,roadAt(city,x,z))
    assert.equal(got?.zh,'新城B區')
    assert.equal(got?.pt,'Zona B dos Novos Aterros Urbanos')
  }
  assert.equal(placeAt(...mgm.point,undefined,mgm),mgm)
  const road={zh:'孫逸仙大馬路',pt:'Avenida Dr. Sun Yat-Sen',width:6}
  assert.equal(placeAt(-516,432,{distance:2,road}),road)
  assert.equal(placeAt(24,-10,undefined),undefined)
  assert.equal(placeAt(-461,672,undefined),undefined)
})
test('the five independent parking grounds have distinct use, legal approaches and repeatable footprints',()=>{
  assert.deepEqual(southLayout(scenery.roads.slice().reverse()),plan)
  assert.deepEqual(new Set(plan.bays.map(b=>b.lot)),new Set(lots.map(p=>p.id)))
  const seeds=new Set()
  for(const b of plan.bays){
    const edge=lots.find(l=>l.id===b.lot)
    for(const [x,z] of probes(b)){
      assert.ok(contains(x,z,edge.points),'outside '+b.seed)
      assert.ok(!zoneB.water.some(p=>contains(x,z,p.points)))
      for(const n of [...zoneB.gates,...zoneB.entrances])assert.ok(Math.hypot(x-n.x,z-n.z)>9.8)
    }
    if(b.lot===1265047722)assert.ok(['bus','scooter'].includes(b.kind))
    if([548115256,1265047726].includes(b.lot))assert.equal(b.kind,'bus')
    if(!b.occupied)continue
    assert.ok(!seeds.has(b.seed));seeds.add(b.seed)
    assert.ok(distance(b.x,b.z)>Math.hypot(b.width,b.depth)/2+.65)
  }
  assert.ok(plan.bays.filter(b=>b.kind==='bus'&&b.occupied&&b.lot===1265047722).length>=12)
  assert.ok(plan.bays.some(b=>b.kind==='scooter'&&b.occupied&&b.lot===1265047722))
  assert.ok(plan.lamps.length>12&&plan.lamps.length<80)
  for(const p of plan.lamps)assert.ok(distance(p.x,p.z)>1.35)
})
test('trunks, palms and shrubs never sprout through the car parks',()=>{
  const t=streetPlanting(scenery)
  for(const [x,z] of [...t.palms,...t.trees.map(t=>[t.x,t.z]),...t.leafy]){
    assert.ok(!lots.some(l=>contains(x,z,l.points)),[x,z].join(','))
  }
})
