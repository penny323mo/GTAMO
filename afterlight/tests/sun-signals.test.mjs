import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Frustum,Group,Matrix4,PerspectiveCamera,Texture,Vector3} from 'three'
import {arrivalFixtures} from '../src/life/arrival.ts'
import {Traffic,vehicleFootprint} from '../src/life/traffic.ts'
import {Wayfinding} from '../src/life/wayfinding.ts'
import {Avenue} from '../src/render/avenue.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {selectView} from '../src/world/district.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {refineMarineRoads} from '../src/world/marine-roads.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {entryPoint} from '../src/world/walks.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
city.roads=refineMarineRoads(city.roads)
const graph=new StreetNetwork(city),circuit=graph.routeThrough(testCircuit)
const stop=entryPoint('sun-yat-sen'),[x,z]=stop.point
const player={x,y:0,z,ground:0,yaw:stop.yaw,speed:0,driving:false}
const view=selectView(new CityIndex(city),gradedRoads(city.roads),{x,z,id:1})
const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const approach=708078919,link=708079739,exit=562893034,marker=2917006396,zebra=8676744419
const box=[[-473.288,242.814],[-449.288,236.859],[-449.208,252.675],[-473.223,258.225]]
const westbound=s=>s.markerId===marker&&s.source==='osm'&&Math.sin(s.yaw)<-.7

function trial(t,district=view.district){
  const texture=new Texture()
  texture.userData.sharedSurface=true
  const mat={color:texture,arm:texture,normal:texture}
  const street=new Avenue({...view,district},kernel,{road:mat,slab:mat,walk:mat})
  t.after(()=>{street.dispose();texture.dispose()})
  const obstacles=street.obstacles.filter(o=>o.height!==0)
  const traffic=new Traffic(district,circuit,view.altitude,arrivalFixtures(stop,obstacles),{...view,district})
  return {traffic,obstacles}
}

for(const [w,h,fov] of [[382,580,69],[594,368,59]]){
  test('the Sun trial faces a live westbound light at '+w+'x'+h,t=>{
    const {traffic,obstacles}=trial(t)
    const root=new Group(),furniture=new Wayfinding(root,circuit)
    t.after(()=>furniture.dispose())
    furniture.update(traffic)
    const camera=new PerspectiveCamera(fov,w/h,.055,6200)
    new ChaseCamera().update(camera,new Vector3(),player,stop,1,obstacles,0)
    camera.updateMatrixWorld(true)
    const clip=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const frustum=new Frustum().setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    furniture.draw(frustum,camera.matrixWorld.elements,0,{signals:0,stops:0})
    const visible=[]
    root.traverseVisible(o=>{
      if(o.userData.role!=='signal')return
      const s=traffic.signals.find(s=>s.id===o.userData.id&&westbound(s))
      if(s&&frustum.intersectsBox(new Box3().setFromObject(o))){
        assert.equal(o.userData.state,s.state)
        visible.push(s.id)
      }
    })
    assert.ok(visible.length,'no visible westbound signal for OSM '+marker+' at '+w+'x'+h)
  })
}

// Project the whole vehicle onto the normal of the 2.74 m zebra, including
// the outer bumper corner when the car and the crossing are slightly skewed.
function crossingGap(){
  const road=view.district.roads.find(r=>r.id===approach)
  const i=road.nodes.indexOf(zebra)
  assert.ok(i>=0&&i+1<road.nodes.length)
  const [x,z]=view.district.crossings.find(m=>m.id===zebra).p
  const [a,b]=road.points[i+1],length=Math.hypot(x-a,z-b),u=(x-a)/length,v=(z-b)/length
  return car=>{
    const {half,side}=vehicleFootprint(car),sin=Math.sin(car.yaw),cos=Math.cos(car.yaw)
    return (car.x-x)*u+(car.z-z)*v-half*Math.abs(sin*u+cos*v)-side*Math.abs(cos*u-sin*v)-2.74/2
  }
}

test('one westbound driver waits clear of 8676744419 on red and clears the yellow box after green',t=>{
  const route=graph.route(1846260831,1846260857)
  assert.deepEqual([...new Set(route.map(e=>e.road.id))],[approach,link,exit])
  const {traffic}=trial(t),gap=crossingGap()
  assert.equal(traffic.cars.length,9)
  assert.equal(traffic.people.length,20)
  const waiting=new Map()
  let approached=false,cleared=false
  for(let tick=0;tick<72*30;tick++){
    traffic.step(1/30,player)
    assert.ok(traffic.cars.length<=9&&traffic.people.length<=20,'extra road users')
    const light=traffic.signals.find(westbound)
    for(const car of traffic.cars){
      if(car.roadId===approach)approached=true
      if(car.roadId===approach&&light?.state==='red'&&car.stoppedFor==='signal'&&car.speed<.01){
        assert.ok(gap(car)>=-.01,'front corner overlaps the east zebra by '+(-gap(car))+' m')
        if(!waiting.has(car.id))waiting.set(car.id,{x:car.x,z:car.z,green:false,inside:false})
      }
      const record=waiting.get(car.id)
      if(!record||record.cleared)continue
      assert.ok(Math.hypot(car.x-record.x,car.z-record.z)<1,'driver jumped across the junction')
      record.x=car.x;record.z=car.z
      if(!record.green&&gap(car)<-.01){
        assert.equal(light?.state,'green','entered the zebra before release')
        record.green=true
      }
      if(car.roadId===link&&contains(car.x,car.z,box))record.inside=true
      if(record.green&&record.inside&&car.roadId===exit&&car.x< -473.288&&!contains(car.x,car.z,box)){
        record.cleared=true
        cleared=true
      }
    }
  }
  assert.ok(approached,'no westbound driver used 708078919')
  assert.ok(waiting.size,'no driver stopped at the red signal')
  assert.ok(cleared,'the same driver must pass 708079739 and leave the box on 562893034')
})

for(const [reason,patch] of [
  ['disconnected',r=>({...r,nodes:[-1,r.nodes[1]]})],
  ['closed to traffic',r=>({...r,access:'no'})]
]){
  test('no westbound shortcut when the junction link is '+reason,t=>{
    const roads=view.district.roads.map(r=>r.id===link?patch(r):r)
    const graph=new StreetNetwork({roads,restrictions:city.restrictions})
    assert.ok(!graph.edgesFrom(marker).some(e=>e.road.id===link))
    const {traffic}=trial(t,{...view.district,roads})
    const approaching=new Set()
    let moved=false
    for(let tick=0;tick<72*30;tick++){
      traffic.step(1/30,player)
      for(const car of traffic.cars){
        if(car.speed>.5)moved=true
        if(car.roadId===approach)approaching.add(car.id)
        assert.notEqual(car.roadId,link,'used an unavailable connector')
        if(approaching.has(car.id))assert.ok(!contains(car.x,car.z,box),'crossed the missing link')
      }
    }
    assert.ok(moved,'the fallback must keep ordinary traffic running')
  })
}
