import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {StreetNetwork} from '../src/world/network.ts'
import {sunWestbound} from '../src/roma/sun-traffic.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const heights=gradedRoads(city.roads)
const focus={id:1,x:-445.5,z:255}
const view=selectView(new CityIndex(city),heights,focus)
const route=v=>sunWestbound(v.district,v.altitude)
const ids=[488299000,708078919,708079739,562893034,753794122]
const roads=view.district.roads
const mutate=(id,patch)=>({...view,district:{...view.district,roads:roads.map(r=>r.id===id?{...r,...patch}:r)}})

test('the westbound run preserves every actual edge and turn in the complete graph',()=>{
  const path=route(view),network=new StreetNetwork(city)
  assert.ok(path?.length)
  assert.deepEqual([...new Set(path.map(e=>e.road.id))],ids)
  assert.ok(path.reduce((n,e)=>n+e.length,0)>435)
  for(const [i,e] of path.entries()){
    assert.equal(e.road.oneway,true)
    if(i){
      assert.equal(e.from,path[i-1].to)
      assert.deepEqual(e.a,path[i-1].b)
    }
    assert.ok(network.edgesFrom(e.from,path[i-1]).some(f=>f.road.id===e.road.id&&f.to===e.to))
  }
})

test('the worker view carries restrictions even when an only-turn target lies outside it',()=>{
  const rule={id:9000000,rule:'only_left_turn',except:'',members:[
    ['from','w',708078919],['via','n',2917006396],['to','w',9000001]]}
  const local=restriction=>selectView(new CityIndex({...city,restrictions:[...city.restrictions,restriction]}),heights,focus)
  const blocked=local(rule)
  assert.ok(blocked.district.restrictions.some(r=>r.id===rule.id))
  assert.equal(route(blocked),undefined)
  assert.ok(route(local({...rule,except:'motorcar'})))
  assert.equal(route(local({...rule,rule:'no_straight_on',members:[...rule.members.slice(0,2),['to','w',708079739]]})),undefined)
})

test('never join a missing, restricted, reversed, raised or physically disconnected end',()=>{
  for(const id of ids){
    for(const patch of [{access:'private'},{bridge:true},{oneway:false},{kind:'construction'},{layer:1}]){
      assert.equal(route(mutate(id,patch)),undefined)
    }
    assert.equal(route({...view,district:{...view.district,roads:roads.filter(r=>r.id!==id)}}),undefined)
  }
  const first=roads.find(r=>r.id===488299000)
  assert.equal(route(mutate(first.id,{nodes:[...first.nodes.slice(0,-1),9000001]})),undefined)
  assert.equal(route(mutate(first.id,{points:[...first.points.slice(0,-1),[-406,243]]})),undefined)
  assert.equal(route({...view,altitude:new Map(view.altitude).set(first.nodes[0],4)}),undefined)
  assert.equal(route({...view,district:{...view.district,restrictions:undefined}}),undefined)
})
