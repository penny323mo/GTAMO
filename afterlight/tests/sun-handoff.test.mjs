import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Traffic} from '../src/life/traffic.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),h=gradedRoads(city.roads),circuit=new StreetNetwork(city).routeThrough(testCircuit)
const view=(x,z)=>selectView(index,h,{x,z,id:1})
const watch=c=>c.lane.controls.some(k=>k.signal.markerId===2917006396)
const hero={x:-445.5,z:255,y:0,yaw:0,speed:0,driving:false}
const start=v=>new Traffic(v.district,circuit,v.altitude,[],v)

for(const [from,to,z,secs,kind] of [[-378,-296,247,0,'bike'],[-543,-625,300,28,'car']]){
  test('handoff preserves the nearby '+kind+' when only the far end of the corridor leaves the tile',()=>{
    const full=view(from,z),partial=view(to,z),sim=start(full)
    const driver=sim.cars.find(c=>watch(c)&&c.kind===kind)
    const player={...hero,x:from,z:z+24}
    for(let i=0;i<secs*30;i++)sim.step(1/30,player)
    const location=[driver.x,driver.z,driver.speed,driver.id]
    const range=Math.hypot(driver.x-to,driver.z-z)
    assert.ok(range<55,'test must capture a nearby car '+range)
    for(const district of [partial,full,partial,full]){
      sim.updateDistrict(district.district,district.altitude,[],district)
      assert.ok(sim.cars.includes(driver),'dropped '+kind+' at '+range+' m')
      assert.deepEqual([driver.x,driver.z,driver.speed,driver.id],location)
      assert.equal(sim.signals.filter(s=>s.markerId===2917006396).length,1)
      assert.equal(sim.cars.length,9)
      assert.equal(new Set(sim.cars.map(c=>c.slot)).size,9)
    }
  })
}
for(const [from,to,z,secs,nearby] of [[-322.5,-240.5,245.02325,0,1],[-589,-671,300,40,2]]){
  test('a cropped '+(secs?'zebra':'far corner')+' must not reset visible traffic or a returning vehicle',()=>{
    const full=view(from,z),partial=view(to,z),sim=start(full)
    const player={...hero,x:from,z}
    for(let i=0;i<secs*30;i++)sim.step(1/30,player)
    // Every nearby driver counts, whichever way each one is heading.
    const saved=sim.cars.filter(c=>Math.hypot(c.x-to,c.z-z)<82)
    assert.ok(saved.length>=nearby)
    assert.equal(Math.abs(full.x-partial.x),82)
    const location=saved.map(c=>[c.x,c.z,c.speed,c.id])
    for(const v of [partial,full]){
      sim.updateDistrict(v.district,v.altitude,[],v)
      for(const car of saved)assert.ok(sim.cars.includes(car),'lost car at '+v.x)
      assert.deepEqual(saved.map(c=>[c.x,c.z,c.speed,c.id]),location)
      assert.equal(sim.cars.length,9)
    }
  })
}

test('a cached lane cannot mask a closure, restriction or missing link inside the next tile',()=>{
  const a=view(-378,247),b=view(-296,247)
  const restriction={id:1,rule:'no_straight_on',except:'',members:[['from','w',708078919],['via','n',2917006396],['to','w',708079739]]}
  const d=b.district
  for(const changed of [
    {roads:d.roads.map(r=>r.id===708079739?{...r,access:'no'}:r)},
    {roads:d.roads.filter(r=>r.id!==708079739)},
    {restrictions:[...d.restrictions,restriction]}
  ]){
    const sim=start(a)
    assert.ok(sim.cars.some(watch))
    sim.updateDistrict({...d,...changed},b.altitude,[],b)
    assert.ok(!sim.cars.some(watch))
  }
})
