import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Traffic,vehicleFootprint} from '../src/life/traffic.ts'
import {arrivalFixtures} from '../src/life/arrival.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {gradedRoads} from '../src/world/street.ts'
import {entryPoint} from '../src/world/walks.ts'
import {sunApproach} from '../src/roma/sun-traffic.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
city.roads=refineMarineRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const entry=entryPoint('sun-yat-sen'),[x,z]=entry.point
const v=selectView(new CityIndex(city),gradedRoads(city.roads),{id:1,x,z})
const {stop}=sunApproach(v.district,v.altitude)
const player={x,z,y:0,yaw:entry.yaw,speed:0,driving:false}
const create=()=>new Traffic(v.district,circuit,v.altitude,arrivalFixtures(entry,[]),v)
const approach=708078919,link=708079739,exit=562893034
const box=[[-473.288,242.814],[-449.288,236.859],[-449.208,252.675],[-473.223,258.225]]
const light=sim=>sim.signals.find(s=>s.markerId===2917006396&&s.roadId===approach)
const driver=sim=>sim.cars.find(c=>c.roadId===approach&&c.kind==='car')
const dt=1/30
const [[a,b],[c,d]]=v.district.roads.find(r=>r.id===exit).points
const yaw=Math.atan2(c-a,d-b),ux=Math.sin(yaw),uz=Math.cos(yaw)
const van=(along,side=0,angle=yaw)=>({
  kind:'car',x:a+ux*along+uz*side,z:b+uz*along-ux*side,y:0,yaw:angle,speed:0,width:1.768,length:4.81
})

// Separating-axis gap between the two oriented vehicle bodies.
function clearance(p,q){
  const extent=(car,angle)=>{
    const {half,side}=vehicleFootprint(car)
    return half*Math.abs(Math.cos(angle-car.yaw))+side*Math.abs(Math.sin(angle-car.yaw))
  }
  return Math.max(...[p.yaw,p.yaw+Math.PI/2,q.yaw,q.yaw+Math.PI/2].map(angle=>
    Math.abs((p.x-q.x)*Math.sin(angle)+(p.z-q.z)*Math.cos(angle))-extent(p,angle)-extent(q,angle)))
}

function barGap(car){
  const {half,side}=vehicleFootprint(car),s=Math.sin(car.yaw),c=Math.cos(car.yaw)
  return (stop.x-car.x)*stop.ux+(stop.z-car.z)*stop.uz-stop.depth/2
    -half*Math.abs(stop.ux*s+stop.uz*c)-side*Math.abs(stop.ux*c-stop.uz*s)
}

for(const [scenario,parked,along,blocked] of [
  ['a stopped player van',false,8.5,true],
  ['a broadside parked van across both lanes',true,7,true],
  ['a player van leaving a full car length beyond the box',false,16.5,false]
]){
  test('westbound green with '+scenario,()=>{
    const sim=create(),car=driver(sim)
    const obstruction=van(along,0,yaw+Math.PI/2)
    if(parked)sim.setParked([obstruction])
    let green=0,redWait=false,stalled=0,inside=false,cleared=false,through=false
    let distance=0,speed=0,minGap=Infinity,margin=Infinity
    for(let i=0;i<30*30;i++){
      const released=i>=20*30
      if(parked&&i===20*30)sim.setParked([])
      if(released){speed=Math.min(12,speed+4*dt);distance+=speed*dt}
      const actor=parked?player:{...van(along+distance,1.63),speed,driving:true}
      const {x,z}=car
      sim.step(dt,actor)
      assert.ok(sim.cars.includes(car)&&Math.hypot(car.x-x,car.z-z)<1,'lost or replaced driver')
      if(!parked||!released)margin=Math.min(margin,clearance(car,parked?obstruction:actor))
      const inBox=contains(car.x,car.z,box)
      if(car.roadId===link&&inBox)inside=true
      if(!released){
        if(light(sim).state==='red'&&car.speed<.01&&barGap(car)>=-.01)redWait=true
        if(light(sim).state==='green'){
          green++
          minGap=Math.min(minGap,barGap(car))
          if(inBox&&car.speed<.01)stalled++
          if(car.roadId===exit&&car.x< -477)cleared=true
        }
      }else if(inside&&car.roadId===exit&&car.x< -481&&car.speed>1)through=true
    }
    assert.ok(redWait&&green>180,'need an actual red wait followed by a sustained green')
    assert.ok(margin>0,'vehicle bodies overlap by '+(-margin)+' m')
    assert.ok(through,'same driver must proceed after the exit clears')
    if(blocked)assert.ok(minGap>=-.01,'passed the stop bar by '+(-minGap).toFixed(2)+' m with no exit, stationary in box for '+stalled+' green frames')
    else assert.ok(cleared,'adequate queue space must allow passage before the van moves')
    assert.equal(stalled,0,'stationary inside the box on green')
  })
}

test('a pedestrian stepping into the box after entry still triggers emergency braking',()=>{
  const sim=create(),car=driver(sim)
  let start=Infinity,margin=Infinity,wait=0,passed=false
  for(let i=0;i<28*30;i++){
    const t=i*dt
    if(car.x<=-451&&start===Infinity)start=t
    const reach=Math.min(4.77,Math.max(0,Math.min(t-start,19-t)*4.5))
    const actor={...player,x:-462,z:259.2-reach,yaw:t<17?Math.PI:0,speed:reach>0&&reach<4.77?4.5:0}
    sim.step(dt,actor)
    const {half,side}=vehicleFootprint(car),s=Math.sin(car.yaw),c=Math.cos(car.yaw)
    const dx=actor.x-car.x,dz=actor.z-car.z
    margin=Math.min(margin,Math.hypot(Math.max(0,Math.abs(dx*s+dz*c)-half),Math.max(0,Math.abs(dx*c-dz*s)-side)))
    if(contains(car.x,car.z,box)&&car.stoppedFor==='player'&&car.speed<.01)wait++
    if(t>19&&car.roadId===exit&&car.x< -481&&car.speed>1)passed=true
  }
  assert.ok(wait>30,'driver must stop for a new hazard after crossing the bar')
  assert.ok(margin>=.315,'pedestrian clearance only '+margin+' m')
  assert.ok(passed,'must resume once the pedestrian retreats')
})
