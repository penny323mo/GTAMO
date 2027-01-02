import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Traffic,vehicleFootprint} from '../src/life/traffic.ts'
import {CityIndex} from '../src/world/index.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {gradedRoads} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')));city.roads=refineMarineRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit),dt=1/30
const index=new CityIndex(city),graded=gradedRoads(city.roads)
function street(x,z){const v=selectView(index,graded,{id:1,x,z});return new Traffic(v.district,circuit,v.altitude,[],v)}
const gapTo=(car,p)=>{const {half,side}=vehicleFootprint(car),s=Math.sin(car.yaw),c=Math.cos(car.yaw),dx=p.x-car.x,dz=p.z-car.z;return Math.hypot(Math.max(0,Math.abs(dx*s+dz*c)-half),Math.max(0,Math.abs(dx*c-dz*s)-side))}
for(const kind of ['car','bus'])test('a '+kind+' held up by somebody standing in the road creeps round without touching them',()=>{
  const sim=street(-450,60),far={x:-450,z:130,y:0,yaw:0,speed:0,driving:false}
  let car,hero
  for(let i=0;i<30*40&&!hero;i++){sim.step(dt,far)
    // Any driver will do: a bus is a longer, wider body on the same road.
    car=sim.cars.find(c=>c.kind==='car'&&!c.lane.loop&&c.speed>6&&c.lane.metres-c.offset>70&&c.lane.controls.every(k=>k.at<c.offset||k.at>c.offset+55)&&Math.hypot(c.x-far.x,c.z-far.z)<110)
    if(car){car.kind=kind;const p=car.lane.samples[car.lane.index(car.offset+24)];hero={x:p.x,z:p.z,y:p.y,yaw:0,speed:0,driving:false}}}
  assert.ok(hero,'a driver to stand in front of')
  let stopped=false,least=Infinity,passed=Infinity,turn=0,yaw=car.yaw
  for(let i=0;i<30*40;i++){sim.step(dt,hero)
    if(!sim.cars.includes(car))break
    if(car.speed<.05)stopped=true
    least=Math.min(least,gapTo(car,hero));turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(car.yaw-yaw),Math.cos(car.yaw-yaw))));yaw=car.yaw
    const ahead=(hero.x-car.x)*Math.sin(car.yaw)+(hero.z-car.z)*Math.cos(car.yaw)
    if(ahead<-4&&passed===Infinity)passed=i/30}
  assert.ok(stopped,'it stops first')
  assert.ok(passed>3&&passed<30,'then goes round: '+passed)
  assert.ok(least>.3,'room left beside the player: '+least)
  assert.ok(turn<.12,'without snapping round: '+turn)
})
