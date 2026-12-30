import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Traffic} from '../src/life/traffic.ts'
import {sunWestbound} from '../src/roma/sun-traffic.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(city)
city.roads=refineMarineRoads(city.roads)
const index=new CityIndex(city),alt=gradedRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const view=(x,z)=>selectView(index,alt,{id:1,x,z})
const corridor=[488299000,708078919,708079739,562893034,753794122]
const walks=[[-240.5,-322.5,251,488299000],[-706,-624,300,138279929]]
const range=(car,p)=>Math.hypot(car.x-p.x,car.z-p.z)
const point=car=>[car.x,car.y,car.z,car.yaw,car.speed]
const approach=(from,to,z)=>{
  const initial=view(from,z),active=view(to,z)
  assert.equal(sunWestbound(initial.district,initial.altitude),undefined)
  assert.ok(sunWestbound(active.district,active.altitude))
  const sim=new Traffic(initial.district,circuit,initial.altitude,[],initial)
  const actor={x:from,z,y:0,yaw:Math.sign(to-from)*Math.PI/2,speed:5.125,driving:false}
  for(let i=0;i<480;i++){
    actor.x=from+(to-from)*(i+1)/480
    sim.step(1/30,actor)
  }
  actor.speed=0
  return {sim,active,actor}
}

const update=(sim,active,district=active.district)=>
  sim.updateDistrict(district,active.altitude,[],{...active,district})
const budget=sim=>{
  assert.ok(sim.cars.length<=9,'more than nine live vehicles')
  assert.equal(new Set(sim.cars.map(c=>c.id)).size,sim.cars.length,'duplicate live vehicle ID')
}

for(const [from,to,z,road] of walks){
  test('first full view preserves the nearby local driver on '+road,()=>{
    const {sim,active,actor}=approach(from,to,z)
    const local=sim.cars.find(c=>c.roadId===road&&c.kind==='car'&&range(c,actor)<115)
    assert.ok(local,'walk must actually end near a local vehicle')
    const id=local.id,before=point(local),gap=range(local,actor)
    update(sim,active)
    budget(sim)
    const kept=sim.cars.find(c=>c.id===id)
    assert.ok(kept,'lost ordinary car '+id+' at '+gap.toFixed(3)+' m')
    assert.equal(kept.kind,'car')
    assert.deepEqual(point(kept),before,'district activation changed a visible pose or speed')
    let prev={x:kept.x,z:kept.z}
    for(let tick=0;tick<30;tick++){
      sim.step(1/30,actor)
      budget(sim)
      const car=sim.cars.find(c=>c.id===id)
      assert.ok(car&&range(car,prev)<1,'driver disappeared or teleported on the next frame')
      prev={x:car.x,z:car.z}
    }
  })

  test('first activation from '+from+' admits no new corridor vehicle within 115 m',()=>{
    const {sim,active,actor}=approach(from,to,z)
    let last=new Set(sim.cars.map(c=>c.id))
    const entered=new Set(),pops=[]
    let through=false
    update(sim,active)
    for(let tick=0;tick<60*30;tick++){
      budget(sim)
      for(const car of sim.cars){
        if(!corridor.includes(car.roadId))continue
        if(!last.has(car.id)&&range(car,actor)<115)
          pops.push(car.kind+' on '+car.roadId+' at '+range(car,actor).toFixed(3)+' m')
        if(car.roadId===708078919)entered.add(car.id)
        if(car.roadId===708079739&&entered.has(car.id))through=true
      }
      last=new Set(sim.cars.map(c=>c.id))
      sim.step(1/30,actor)
    }
    assert.equal(pops.length,0,'new vehicles in view: '+pops.join(', '))
    assert.ok(through,'valid westbound traffic must still reach the junction')
  })
}

for(const reason of ['closure','turn ban']){
  test('a '+reason+' immediately after first activation overrides the previously valid path',()=>{
    const {sim,active,actor}=approach(...walks[1])
    update(sim,active)
    for(let i=0;i<60*30&&!sim.cars.some(c=>c.roadId===708078919);i++)sim.step(1/30,actor)
    const d=active.district
    const restriction={id:9000000,rule:'no_straight_on',except:'',members:[
      ['from','w',708078919],['via','n',2917006396],['to','w',708079739]]}
    const changed=reason==='closure'
      ?{...d,roads:d.roads.map(r=>r.id===708079739?{...r,access:'no'}:r)}
      :{...d,restrictions:[...d.restrictions,restriction]}
    assert.equal(sunWestbound(changed,active.altitude),undefined)
    const upstream=new Set(sim.cars.filter(c=>c.roadId===708078919).map(c=>c.id))
    assert.ok(upstream.size,'valid route must already be active when the rule changes')
    update(sim,active,changed)
    for(let i=0;i<60*30;i++){
      budget(sim)
      for(const car of sim.cars){
        if(car.roadId===708078919)upstream.add(car.id)
        if(reason==='closure'||upstream.has(car.id))assert.notEqual(car.roadId,708079739,'used a stale route')
      }
      sim.step(1/30,actor)
    }
  })
}
