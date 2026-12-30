import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex,contains} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Traffic,vehicleFootprint} from '../src/life/traffic.ts'
import {sunApproach} from '../src/roma/sun-traffic.ts'
import {entryPoint} from '../src/world/walks.ts'
import {arrivalFixtures} from '../src/life/arrival.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),heights=gradedRoads(city.roads)
const entry=entryPoint('sun-yat-sen'),[x,z]=entry.point
const hero={x,z,y:0,yaw:entry.yaw,speed:0,driving:false}
const v=selectView(index,heights,{x,z,id:1})
const {stop}=sunApproach(v.district,v.altitude)
const box=[[-473.288,242.814],[-449.288,236.859],[-449.208,252.675],[-473.223,258.225]]
const marker=s=>s.markerId===2917006396
const fixtures=arrivalFixtures(entry,[])
const trial=()=>new Traffic(v.district,[],v.altitude,fixtures,v)
function gap(car){
  const {half,side}=vehicleFootprint(car),a=Math.sin(car.yaw),b=Math.cos(car.yaw)
  return (stop.x-car.x)*stop.ux+(stop.z-car.z)*stop.uz-half*Math.abs(stop.ux*a+stop.uz*b)
    -side*Math.abs(stop.ux*b-stop.uz*a)-stop.depth/2
}

test('do not change a safe amber stop into a last-moment dash for the line',()=>{
  // Meet the drivers near the junction at every phase of the light.
  const stops=new Set(),passed=new Set()
  let amber=0,green=0,close=0
  for(let k=0;k<30;k++){
  const sim=trial(),previous=new Map(),brake=new Set(),standing=new Map()
  sim.time=k*1.7
  for(let tick=0;tick<70*30;tick++){
    sim.step(1/30,hero)
    const {state}=sim.signals.find(marker)
    for(const car of sim.cars){
      // Easing off behind a leader who is pulling away is not a stall.
      const rest=contains(car.x,car.z,box)&&car.speed<=.1?(standing.get(car.id)??0)+1/30:0
      standing.set(car.id,rest)
      assert.ok(rest<1.5,'stalled in the box')
      if(car.roadId!==708078919)continue
      const {speed}=car,id=k+'/'+car.id,current=gap(car),prev=previous.get(id)
      if(state==='green')brake.delete(id)
      if(state==='amber'&&prev?.state==='green'&&prev.gap>0){
        if(prev.gap>prev.speed**2/6.7+.9)brake.add(id)
        else if(prev.gap<prev.speed**2/8.4)close++
      }
      if(state==='red'&&speed===0&&car.stoppedFor==='signal'){
        assert.ok(current>.44&&current<.68,'bumper to line '+current)
        stops.add(id)
      }
      if(prev?.gap>0&&current<=0){
        assert.ok(!brake.has(id),'crossed after a safe amber decision at '+tick/30)
        assert.notEqual(state,'red')
        if(state==='green')green++
        else amber++
        passed.add(id)
      }
      previous.set(id,{gap:current,state,speed})
    }
  }
  }
  assert.ok(stops.size>=5&&green>=10&&close>0&&amber>0)
  assert.ok([...stops].filter(id=>passed.has(id)).length>=5,'queue must clear across repeated cycles')
})
