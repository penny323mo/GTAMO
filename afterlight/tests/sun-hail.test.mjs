import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Scene} from 'three'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Traffic,vehicleFootprint} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {approaching,Hail} from '../src/life/hail.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {entryPoint} from '../src/world/walks.ts'

await Physics.init()
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
const entry=entryPoint('sun-yat-sen'),[x,z]=entry.point
const v=selectView(new CityIndex(city),gradedRoads(city.roads),{x,z,id:1})
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const hero={x,z,y:0,yaw:entry.yaw,speed:0,driving:false}
const light=s=>s.markerId===2917006396

test('hail a car at the red bar, reach the door and take the same car without removing the post',t=>{
  const scene=new Scene(),life=new StreetLife(scene,circuit),physics=new Physics()
  const actor=new Walker(physics,x,z)
  t.after(()=>{life.dispose();physics.dispose()})
  life.updateDistrict(v)
  const sim=life.traffic
  for(let i=0;i<7*60;i++)life.step(1/60,actor)
  const car=sim.cars.find(c=>c.roadId===708078919&&c.stoppedFor==='signal')
  assert.ok(car&&car.speed===0)
  assert.equal(sim.signals.find(light).state,'red')
  const first=[car.x,car.z,car.id]
  const request=life.hail(actor,physics)
  assert.equal(request?.id,car.id)
  assert.equal(request.phase,'waiting')
  assert.equal(life.canTake(actor,physics),false)
  assert.ok(Number.isFinite(car.pickup.rate)&&car.pickup.rate>0)
  for(let i=0;i<4*60;i++)life.step(1/60,actor)
  assert.equal(sim.signals.find(light).state,'green')
  assert.deepEqual([car.x,car.z,car.id],first)
  actor.x=car.x+Math.cos(car.yaw)*2.1
  actor.z=car.z-Math.sin(car.yaw)*2.1
  assert.equal(life.canTake(actor,physics),true)
  const result=life.takeHail(actor,physics)
  assert.equal(result?.id,first[2])
  assert.ok(!sim.cars.includes(car))
  assert.equal(result.motor.kind,'car')
  sim.updateDistrict(v.district,v.altitude,[],v)
  assert.ok(!sim.cars.some(c=>c.slot===car.slot))
  assert.equal(sim.signals.filter(light).length,1)
  result.model.dispose()
})

test('an offered moving pickup can brake fully before the line or after the box, never on the crossing',()=>{
  const sim=new Traffic(v.district,circuit,v.altitude,[],v)
  const offers=new Set(),states=new Set()
  for(let tick=0;tick<24*60;tick++){
    sim.step(1/60,hero)
    const candidate=approaching(hero,{sight:()=>Infinity},sim,[])
    if(!candidate||!candidate.lane.box||candidate.speed<=.4)continue
    const {box}=candidate.lane
    const h=new Hail(candidate,hero)
    const advance=candidate.pickup.at-candidate.distance
    const at=candidate.offset+advance,half=vehicleFootprint(candidate).half
    assert.ok(advance+.001>=candidate.speed**2/6.7,'insufficient braking room')
    assert.ok(at+half<=box.bar||at-half>=box.exit,'unsafe pickup at '+at)
    assert.ok(advance<=4.3*candidate.speed)
    offers.add(candidate.kind)
    states.add(sim.signals.find(light).state)
    h.cancel()
  }
  assert.deepEqual([...offers].sort(),['bike','car'])
  assert.deepEqual([...states].sort(),['green','red'])
})
