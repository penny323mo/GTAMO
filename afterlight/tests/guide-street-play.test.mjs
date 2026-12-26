import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Scene,Texture,Vector3} from 'three'
import {createPerson} from '../src/actors/index.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {ChaseCamera} from '../src/render/chase.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {CityIndex} from '../src/world/index.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {walks,walkFloor} from '../src/world/walks.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {gradedRoads,surface,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'

test('guide transitions release the held object at the old stop and preserve a single actor and traffic fleet',async t=>{
  await Physics.init()
  const asset=name=>readFileSync(new URL('../public/'+name,import.meta.url))
  const data=JSON.parse(gunzipSync(asset('macao.json.gz')))
  data.roads=refineMarineRoads(data.roads)
  const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
  texture.userData.sharedSurface=true
  const kernel=await makeKernel(asset('ribbon.wasm'))
  const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
  const {resident,scenery}=napePreload(index,heights,data.roads.filter(isMarineRoad))
  const physics=new Physics(),hero=createPerson({variant:0}),scene=new Scene()
  const player=new Walker(physics,24,-10.56),life=new StreetLife(scene,new StreetNetwork(data).routeThrough(testCircuit))
  let zone,id=0,age=0,drive
  const play=new StreetPlay(physics,player,life,hero,scene,(x,z,y)=>surface(zone.data.district,zone.data.altitude,x,z,y).kind==='sea',m=>assert.fail(m))
  const city=new Waterfront(scenery,kernel,mats,new Set(play.props.items.map(p=>p.id)))
  const parked=city.roma.parked,rides=[]
  play.fleet=new StreetFleet(physics,player,hero.root,scene,rides,parked,()=>{
    zone.obstacles=zone.obstacles.slice()
    physics.replace(zone.obstacles)
  })
  play.fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
  scene.add(hero.root)
  const camera=new PerspectiveCamera(56,.52,.05,6200),dt=1/60
  const taps=new Set(),keys={yaw:0,pitch:0,down:()=>false,take:key=>taps.delete(key),reset:()=>taps.clear()}
  t.after(()=>{play.dispose();life.dispose();hero.dispose();zone?.dispose();city.dispose();physics.dispose();texture.dispose()})
  function tick(n=1,key){
    if(key)taps.add(key)
    for(let i=0;i<n;i++){
      drive=play.input(keys,drive)
      const {x,z}=drive??player
      life.step(dt,player,drive,{x,z})
      play.advance(dt,drive)
      age+=dt
    }
  }
  function travel(w){
    play.leave(drive);drive=undefined;keys.reset()
    const [x,z]=w.point,v=selectView(index,heights,{id:++id,x,z})
    if(!zone?.retain(v)){
      const old=zone
      zone=new Zone(v,kernel,mats,true,resident,city)
      physics.replace(zone.obstacles)
      old?.dispose();scene.add(zone)
    }
    const {street,roma}=zone
    life.updateDistrict(v,roma?[...street.obstacles,...roma.colliders]:street.obstacles)
    player.place(x,z,walkFloor(x,z)??surface(v.district,v.altitude,x,z,0).y)
    player.yaw=keys.yaw=w.yaw;keys.pitch=w.pitch
    tick()
    new ChaseCamera().update(camera,new Vector3(),player,w,1,zone.obstacles,0)
    life.draw(camera,age,0)
    assert.ok(hero.root.parent===scene,w.id+' left the actor in a vehicle')
    assert.ok(!play.props.held,w.id+' carried an item across the guide')
    assert.equal(play.state().pose,null)
    assert.ok(!life.hailing)
    const {people,cars}=life.traffic
    for(const group of [people,cars]){
      assert.ok(group.length,w.id+' lost traffic')
      assert.equal(new Set(group.map(o=>o.id)).size,group.length,w.id+' duplicated traffic')
    }
    const visible=new Set()
    life.root.traverseVisible(o=>{
      const {role,id}=o.userData
      if(!['resident','driver','traffic-vehicle'].includes(role))return
      assert.ok((role==='resident'?people:cars).some(p=>p.id===id),w.id+' stale '+role)
      const key=role+'-'+id
      assert.ok(!visible.has(key),w.id+' duplicate '+key)
      visible.add(key)
    })
    assert.equal(life.stats.drivers,life.stats.vehicles,w.id+' driver count')
  }
  const used=new Map(),all=play.props.items.slice()
  assert.ok(walks.length>=12)
  for(const w of walks){
    travel(w)
    const item=play.props.nearest(player)
    assert.ok(item?.mesh.visible,w.id+' inaccessible prop')
    assert.equal(item.id,w.id==='roma'?'N-can-24.48':'walk-'+w.id+'-'+item.kind)
    assert.equal(play.state().action,'pick',w.id+' E action')
    assert.equal(play.state().near,item.id)
    tick(32,'KeyE')
    assert.ok(play.props.held===item,w.id+' held the wrong prop')
    assert.equal(play.props.items.filter(p=>p.state==='held').length,1)
    used.set(w.id,item)
  }
  // Revisit each stop after inactive Rapier bodies have been suspended.
  for(const w of walks){
    travel(w)
    const item=used.get(w.id)
    tick(360)
    assert.ok(item.mesh.visible,w.id+' invisible after travel')
    assert.equal(item.state,'rest',w.id+' did not settle')
    assert.ok(play.props.nearest(player)===item,w.id+' cannot reach original dropped prop')
    assert.equal(play.state().near,item.id)
    assert.equal(play.props.items.length,all.length)
    assert.ok(all.every((p,i)=>play.props.items[i]===p&&p.mesh.parent===play.props))
  }
  // The guide requires leaving the bike first. The home command can also
  // interrupt a ride, which must return its seat and collision to the bay.
  function board(){
    const x=24.51,z=-7.77
    player.place(x,z,walkFloor(x,z))
    player.yaw=keys.yaw=Math.atan2(.21,1.34)
    tick()
    assert.equal(play.state().near,'bay-6509')
    tick(2,'KeyE')
    assert.equal(drive?.kind,'bike')
    assert.ok(hero.root.parent===play.fleet.curb.model.seat)
    assert.equal(play.fleet.curb.model.target.seed,6509)
    assert.equal(rides.length,0)
  }
  travel(walks[0])
  board()
  const prior=drive
  travel(walks[0])
  assert.equal(prior.seated,false)
  assert.ok(!parked.active)
  assert.ok(!play.fleet.curb)
  travel(walks.at(-1))
  travel(walks[0])
  board()
  play.leave(drive)
})
