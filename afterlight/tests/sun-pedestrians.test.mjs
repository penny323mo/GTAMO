import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture} from 'three'
import {Traffic} from '../src/life/traffic.ts'
import {Avenue} from '../src/render/avenue.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),height=gradedRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const view=(x,z)=>selectView(index,height,{id:1,x,z})
const box=[[-473.288,242.814],[-449.288,236.859],[-449.208,252.675],[-473.223,258.225]]
const focus=[-450.9,251]
function fixtures(v){
  const t=new Texture()
  t.userData.sharedSurface=true
  const mat={color:t,arm:t,normal:t}
  const street=new Avenue(v,kernel,{road:mat,slab:mat,walk:mat})
  try{return [...street.obstacles]}finally{street.dispose()}
}
function sim(v){
  return new Traffic(v.district,circuit,v.altitude,fixtures(v),v)
}

test('the paved junction has no phantom median walk, without losing pedestrians or nearby crossing plans',()=>{
  const v=view(...focus)
  const old={...v,district:{...v.district,roads:v.district.roads.map(r=>r.id===708079737?{...r,layer:1}:r)}}
  const legacy=sim(old),traffic=sim(v)
  const ghost=legacy.people.find(p=>p.id===516974237)
  assert.ok(ghost&&ghost.plan.kind==='walk'&&Math.hypot(ghost.x+460.904,ghost.z-246.900)<.001)
  assert.equal(ghost.plan.length,7.5)
  assert.equal(traffic.people.length,20)
  assert.deepEqual(traffic.people.filter(p=>p.plan.kind==='cross').map(p=>p.crossingId),[8676744418,4071460738,4071460737])
  const positions=traffic.people.filter(p=>contains(p.x,p.z,box))
  assert.deepEqual(positions.map(p=>p.id),[],'a pedestrian spawned on the yellow marking')
  const preserved=new Set(traffic.people.map(p=>p.id))
  assert.ok(legacy.people.every(p=>p===ghost||preserved.has(p.id)))
})

test('rebuilding a view cannot bring back the phantom route or divert the Rua de Roma queues',()=>{
  const traffic=sim(view(-460.334,381.08))
  for(const [x,z] of [[-483,301],focus,[-401.5,244.2],[24,-10.56],[-460.2,247.4],[-460.334,381.08]]){
    const v=view(x,z)
    traffic.updateDistrict(v.district,v.altitude,fixtures(v),v)
    assert.equal(traffic.people.length,20)
    assert.equal(traffic.cars.length,9)
    if(x===24){
      assert.equal(traffic.stops.length,2)
      assert.equal(traffic.people.filter(p=>p.plan.kind==='platform').length,2)
    }
    for(const {plan:r} of traffic.people){
      if(r.kind!=='walk')continue
      // Check the complete segment and both lateral avoidance limits.
      for(let i=0;i<=80;i++)for(const d of [r.min,0,r.max]){
        const a=r.x+r.ux*r.length*i/80+r.uz*d,b=r.z+r.uz*r.length*i/80-r.ux*d
        assert.ok(!contains(a,b,box),'walk plan in moving traffic '+r.id)
      }
    }
    const player={x,y:0,z,driving:false,speed:0,yaw:0}
    for(let i=0;i<240;i++){
      traffic.step(1/30,player)
      assert.ok(!traffic.people.some(p=>p.plan.kind==='walk'&&contains(p.x,p.z,box)))
    }
  }
})
