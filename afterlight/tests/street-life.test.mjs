import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Group, PerspectiveCamera, Scene } from 'three'
import { StreetNetwork,testCircuit } from '../src/world/network.ts'
import { CityIndex } from '../src/world/index.ts'
import { gradedRoads } from '../src/world/street.ts'
import { createPerson } from '../src/actors/index.ts'
import { StreetLife } from '../src/life/street-life.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const map=new CityIndex(city), altitude=gradedRoads(city.roads)
const circuit=new StreetNetwork(city).routeThrough(testCircuit)
const view=(x=24,z=-5.65)=>({district:map.select(x,z,220),altitude,x,z})
const player={x:24,y:0,z:-5.65,yaw:Math.PI/2,speed:0}
const dt=1/60
function look(x,y,z,tx,ty,tz) {
  const cam=new PerspectiveCamera(66,1.6,.05,500)
  cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.updateMatrixWorld(true)
  return cam
}
function start(parked=[]) {
  const scene=new Scene()
  const life=new StreetLife(scene,circuit,parked)
  life.updateDistrict(view(),[])
  return {life,scene,traffic:life.traffic}
}
function gather(root,check) {
  const found=[]
  root.traverseVisible(o=>{if(check(o))found.push(o)})
  return found
}

test('draw attaches one rig per visible road user and never clones the controlled fleet',()=>{
  const motor={...player,kind:'car',seated:true,damage:0,impact:0,distance:0}
  const {life,traffic,scene}=start([motor])
  const cam=look(10,5,-13,43,1,0)
  life.step(dt,player,motor,player)
  life.draw(cam,0,0)
  assert.ok(traffic.cars.length && traffic.people.length)
  assert.ok(life.stats.people>0 && life.stats.vehicles>0)
  assert.ok(life.stats.people<=traffic.people.length && life.stats.vehicles<=traffic.cars.length)
  const vehicles=gather(scene,o=>o.userData.role==='traffic-vehicle')
  for(const v of vehicles){
    const car=traffic.cars.find(c=>c.id===v.userData.id)
    assert.ok(car && Math.hypot(v.position.x-car.x,v.position.z-car.z)<1e-6)
    assert.equal(v.rotation.y,car.yaw)
    const seat=v.getObjectByName('driver-seat')
    assert.ok(seat.children.some(p=>p.userData.role==='driver'))
    if(car.kind==='bike')assert.ok(seat.getObjectByName('helmet'))
  }
  assert.ok(vehicles.some(v=>v.userData.id===1),'the nearby moving shuttle has a driver')
  assert.equal(vehicles.length,life.stats.vehicles)
  assert.equal(motor.damage,0)
  life.dispose()
})

test('camera switches pedestrian LOD, culls a distant street, then restores the running simulation',()=>{
  const {life,scene,traffic}=start()
  const p=traffic.people.find(w=>w.activity==='walk')
  const camera=d=>look(p.x,1.1,p.z+d,p.x,.95,p.z)
  const actor=()=>gather(scene,o=>o.userData.role==='resident' && o.userData.id===p.id)[0]
  life.draw(camera(4),1,0)
  const high=actor()
  assert.ok(high && high.children[0].isSkinnedMesh)
  const vertices=high.children[0].geometry.attributes.position.count
  life.draw(camera(34),2,0)
  const low=actor()
  assert.ok(low && low.children[0].geometry.attributes.position.count<vertices*.65)
  const bus=traffic.cars[0],before=bus.distance
  for(let j=0;j<120;j++)life.step(dt,player)
  life.draw(look(1500,3,1500,1550,1,1550),4,1)
  assert.equal(life.stats.people+life.stats.vehicles+life.stats.signals+life.stats.stops,0)
  assert.equal(gather(scene,o=>o.isMesh).length,0)
  assert.ok(bus.distance>before)
  life.draw(camera(4),4.1,1)
  assert.ok(actor())
  life.dispose()
})

test('coincident street refresh preserves the active shuttle and disposal releases only owned assets',()=>{
  const {life,traffic,scene}=start()
  const cam=look(8,4,-12,35,1,0)
  const friend=createPerson({variant:2}), other=new Group()
  scene.add(friend.root,other)
  let released=0
  friend.root.children[0].geometry.addEventListener('dispose',()=>released++)
  life.draw(cam,0,0)
  const bus=traffic.cars[0]
  const visual=gather(scene,o=>o.userData.role==='traffic-vehicle' && o.userData.id===bus.id)[0]
  assert.ok(visual)
  let gone=0
  visual.getObjectByName('lights').material.addEventListener('dispose',()=>gone++)
  life.updateDistrict(view(65,-5.5),[])
  life.draw(cam,1,0)
  assert.equal(life.traffic,traffic)
  assert.equal(traffic.cars[0],bus)
  assert.equal(gather(scene,o=>o.userData.role==='traffic-vehicle' && o.userData.id===bus.id)[0],visual)
  life.dispose();life.dispose()
  assert.equal(gone,1)
  assert.equal(released,0)
  assert.equal(scene.children.length,2)
  assert.ok(scene.children.includes(friend.root) && scene.children.includes(other))
  friend.dispose()
  assert.equal(released,1)
})

test('A2 stop, boarding, wheel travel, night lenses and signal phases stay synchronised',()=>{
  const {scene,life,traffic}=start()
  const bus=traffic.cars.find(c=>c.kind==='bus')
  const first=traffic.stops[0]
  const street=look(38,3,-13,56,1,-1.5)
  life.draw(street,0,0)
  const stops=gather(scene,o=>o.userData.role==='shuttle-stop')
  assert.ok(stops.some(o=>o.userData.id===first.id && o.userData.label.includes('羅馬街')))
  assert.ok(stops.every(o=>o.userData.source==='scenario'))
  const light=traffic.signals.find(s=>s.source==='scenario')
  const cam=look(light.x-5*Math.sin(light.yaw),2,light.z-5*Math.cos(light.yaw),light.x,2.5,light.z)
  const colors=new Map()
  let doorSeen=false,boardSeen=false,dim,bright
  for(let i=0;i<36*60;i++){
    life.step(dt,player)
    if(i%12)continue
    const driver=look(bus.x-4,2.6,bus.z-10,bus.x,1.5,bus.z)
    life.draw(driver,i/60,i<180?0:1)
    const v=gather(scene,o=>o.userData.role==='traffic-vehicle' && o.userData.id===bus.id)[0]
    const spin=v.getObjectByName('wheel.front.L').rotation.x
    assert.ok(Math.abs(spin-(bus.distance/.425%(Math.PI*2)))<1e-5)
    if(i<180)dim=v.getObjectByName('lights').material.color.r
    else bright=v.getObjectByName('lights').material.color.r
    if(bus.door>.97){
      doorSeen=true
      assert.ok(v.getObjectByName('door').position.z<2.82)
    }
    if(gather(scene,o=>o.userData.activity==='board').length)boardSeen=true
    life.draw(cam,i/60,1)
    const fixture=gather(scene,o=>o.userData.role==='signal' && o.userData.id===light.id)[0]
    assert.equal(fixture.userData.state,light.state)
    assert.equal(fixture.userData.walk,light.walk)
    const lens=fixture.getObjectByName('signal-lens')
    assert.ok(lens.geometry.attributes.position.count>=100)
    const pixels=Array.from(lens.geometry.attributes.color.array)
    colors.set(light.state,Math.max(...pixels.filter((_,j)=>j%3===1)))
  }
  assert.ok(doorSeen && boardSeen)
  assert.ok(bright>dim*3)
  assert.equal(colors.size,3)
  assert.ok(colors.get('green')>colors.get('red'))
  life.dispose()
})
