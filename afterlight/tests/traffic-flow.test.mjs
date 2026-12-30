import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Traffic} from '../src/life/traffic.ts'

// Product rule: a street the player is standing in keeps moving. The rule
// covers what a driver would meet, so it never excuses a car at a road split.
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(city),altitude=gradedRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const dt=1/30,minutes=10,limit=45
const places={roma:[24,-10.6],garden:[-185,145],star:[-479,-288],wynn:[-713,-270],ferreira:[-859,-360],mgm:[-460,381]}
for(const [name,[x,z]] of Object.entries(places)){
  test(`traffic near ${name} never stands for more than ${limit} s in ${minutes} minutes`,()=>{
    const sim=new Traffic(index.select(x,z,220),circuit,altitude,[],{x,z})
    const player={x,y:0,z,yaw:0,speed:0,driving:false}
    const still=new Map(),seen=new Map();let worst={t:0},sum=0,moving=0,near=0
    for(let i=0;i<minutes*60*30;i++){
      sim.step(dt,player)
      sum+=sim.cars.length
      for(const c of sim.cars){
        const t=c.speed<.05?(still.get(c.id)??0)+dt:0
        still.set(c.id,t)
        if(t>worst.t)worst={t,id:c.id,kind:c.kind,road:c.roadId,why:c.stoppedFor,x:c.x,z:c.z}
        if(c.speed>1)moving++
        // Continuity: no teleport for a car that keeps its identity.
        const p=seen.get(c.id)
        if(p)assert.ok(Math.hypot(c.x-p.x,c.z-p.z)<.6,`${c.id} jumped at ${i*dt}s`)
        else if(i>30)assert.ok(Math.hypot(c.x-x,c.z-z)>100,`arrival in view at ${Math.hypot(c.x-x,c.z-z)}`)
        seen.set(c.id,{x:c.x,z:c.z})
        if(Math.hypot(c.x-x,c.z-z)<70)near++
      }
      if(i%300===0){const live=new Set(sim.cars.map(c=>c.id));for(const id of still.keys())if(!live.has(id)){still.delete(id);seen.delete(id)}}
    }
    const n=minutes*60*30
    console.log(name,'cars',(sum/n).toFixed(1),'moving',(moving/n).toFixed(1),'within70m',(near/n).toFixed(1),'identities',seen.size,'worst',JSON.stringify(worst))
    assert.ok(worst.t<=limit,JSON.stringify(worst))
    assert.ok(moving/n>=3,'the district is alive')
  })
}
