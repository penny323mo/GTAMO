import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {gradedRoads,sealedTunnel,surface} from '../src/world/street.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const alt=gradedRoads(city.roads)
test('walking across Jardim das Artes never sinks into the closed service ramp',()=>{
  const near=city.roads.filter(r=>r.points.some(([x,z])=>Math.abs(x+510)<90&&Math.abs(z+260)<90))
  assert.ok(near.some(r=>r.id===1031306883&&sealedTunnel(r,alt)))
  let y=0
  for(let x=-497;x<-487;x+=.1){const g=surface({roads:near,water:[],land:city.land},alt,x,-262+(x+497)*.9,y);y=g.y;assert.ok(y>-.05,`${x} ${y}`)}
  y=0
  for(let x=-490;x>-530;x-=.1){const g=surface({roads:near,water:[],land:city.land},alt,x,-259.4+(x+490)*-.033,y);y=g.y;assert.ok(y>-.05,`${x} ${y}`)}
})
test('ramps people may use stay open',()=>{
  const r=city.roads.find(r=>r.id===1031306883)
  assert.ok(!sealedTunnel({...r,foot:'yes'},alt));assert.ok(!sealedTunnel({...r,access:''},alt));assert.ok(!sealedTunnel({...r,kind:'primary'},alt))
})
