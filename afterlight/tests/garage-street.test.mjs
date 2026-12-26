import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Texture} from 'three'
import {Garage,serviceBay,ownerSeed} from '../src/life/garage.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Walker} from '../src/sim/walk.ts'
import {CityIndex} from '../src/world/index.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {walks,walkFloor} from '../src/world/walks.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {gradedRoads,surface,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'

test('walk from Roma to B1, yield to the bus, drive through the eastern cut, service, exit, return and tow',async t=>{
  await Physics.init()
  const asset=name=>readFileSync(new URL('../public/'+name,import.meta.url))
  const data=JSON.parse(gunzipSync(asset('macao.json.gz')))
  data.roads=refineMarineRoads(data.roads)
  const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
  texture.userData.sharedSurface=true
  const kernel=await makeKernel(asset('ribbon.wasm'))
  const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
  const {resident,scenery}=napePreload(index,heights,data.roads.filter(isMarineRoad))
  const physics=new Physics(),city=new Waterfront(scenery,kernel,mats)
  const [x,z]=walks[0].point,view=selectView(index,heights,{id:1,x,z})
  const zone=new Zone(view,kernel,mats,true,resident,city)
  const scene=new Group(),actor=new Group(),player=new Walker(physics,x,z)
  const support=new VehicleSupport(),garage=new Garage(),dt=1/60
  const life=new StreetLife(scene,new StreetNetwork(data).routeThrough(testCircuit))
  const sync=()=>physics.replace(zone.obstacles)
  const fleet=new StreetFleet(physics,player,actor,scene,[],city.roma.parked,sync)
  t.after(()=>{life.dispose();zone.dispose();city.dispose();physics.dispose();texture.dispose()})
  scene.add(actor);sync()
  life.updateDistrict(view,[...zone.street.obstacles,...zone.roma.colliders])
  fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
  fleet.exitFloor=(m,point)=>{
    const y=support.exitHeight(m,view,point)
    if(y!==undefined&&life.doorFree(point.x,y,point.z,m))return y
  }
  player.place(x,z,walkFloor(x,z))
  function walkTo(u,w){
    for(let i=0;i<600;i++){
      const dx=u-player.x,dz=w-player.z
      if(Math.hypot(dx,dz)<.12)return
      const before={x:player.x,z:player.z}
      player.step({yaw:Math.atan2(dx,dz),forward:1},dt)
      player.followGround(walkFloor(player.x,player.z))
      life.step(dt,player,undefined,before)
    }
    assert.fail('footway to the driver door is blocked')
  }
  walkTo(33.38,-10.56);walkTo(33.38,-6.61)
  const door=fleet.nearest()
  assert.equal(door?.target?.seed,ownerSeed)
  const v=fleet.board(door)
  assert.equal(v.kind,'car')
  let roadway=0,apron=0
  function move(m,cmd){
    const prior={x:m.x,z:m.z}
    m.step(cmd,dt)
    const h=walkFloor(m.x,m.z)
    assert.ok(Number.isFinite(h))
    const g=surface(view.district,view.altitude,m.x,m.z,m.y)
    if(g.kind==='road'){assert.equal(g.road.id,170528195);roadway++}
    else{assert.equal(g.kind,'land');apron++}
    m.y=h
    life.step(dt,player,m,prior)
    return support.update(m,view,dt,fleet.curb.model.root)
  }
  // The passenger service stops ahead of B1. Wait for its rear to clear.
  for(let i=0;i<600&&life.traffic.cars.some(c=>c.kind==='bus'&&c.x<=56);i++)move(v,{brake:true})
  v.damage=.25
  assert.equal(garage.repair(v,ownerSeed).paid,0)
  let supported
  for(let i=0;i<1400;i++){
    const turn=v.x>=73.55
    const yaw=turn?Math.PI:Math.PI/2+Math.atan2(v.z+1.78,5)
    const error=Math.atan2(Math.sin(yaw-v.yaw),Math.cos(yaw-v.yaw))
    const brake=turn&&v.z<=serviceBay.z+v.speed**2/24
    const right=-Math.max(-1,Math.min(1,error*7))*(turn?1:.79)
    supported=move(v,{forward:v.speed<3.12?1:0,right,brake})
    if(brake&&v.speed===0)break
  }
  assert.ok(v.distance>47&&v.distance<51)
  assert.ok(supported.grounded&&Math.abs(supported.y-v.y)<.026)
  assert.ok(Math.hypot(v.x-serviceBay.x,v.z-serviceBay.z)<.3)
  assert.equal(surface(view.district,view.altitude,v.x,v.z,v.y).kind,'land')
  assert.equal(v.speed,0)
  assert.equal(v.damage,.25)
  assert.equal(garage.repair(v,ownerSeed).paid,42)
  assert.equal(fleet.exit(v),true)
  assert.equal(player.y,walkFloor(player.x,player.z))
  const again=fleet.nearest()
  assert.equal(again?.target?.seed,ownerSeed)
  const back=fleet.board(again)
  assert.equal(garage.state(back,ownerSeed).id,'curb:6601')
  assert.equal(back.damage,0)
  // Check both directions before reversing out into the traffic stream.
  for(let i=0;i<420&&life.traffic.cars.some(c=>c.x>53&&c.x<89&&Math.abs(c.z)<4.5);i++)move(back,{brake:true})
  for(let i=0;i<140;i++)move(back,{forward:-1,brake:back.z+back.speed**2/24>=-1.87})
  assert.ok(back.z>-2&&back.z<-1.7)
  assert.equal(life.stats.contacts,0)
  assert.equal(back.damage,0)
  back.damage=1
  const clear=(x,y,z,r,m)=>!!zone.roma&&physics.isClear(x,y,z,r)&&life.doorFree(x,y,z,m)
  const obstruction={...serviceBay,z:serviceBay.z-2,width:.3,depth:.3,height:1}
  physics.replace([...zone.obstacles,obstruction])
  assert.equal(garage.tow(back,ownerSeed,clear).blocked,true)
  assert.equal(garage.cash,258)
  sync()
  assert.equal(garage.tow(back,ownerSeed,clear).paid,35)
  assert.equal(back.damage,1)
  support.reset(back)
  assert.ok(move(back,{forward:1}).grounded)
  assert.equal(back.speed,0)
  assert.equal(garage.repair(back,ownerSeed).cash,103)
  assert.equal(fleet.exit(back),true)
  assert.ok(roadway>700&&apron>200)
})
