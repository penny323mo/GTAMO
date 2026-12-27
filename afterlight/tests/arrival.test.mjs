import {arrivalFixtures,resolveArrival} from '../src/life/arrival.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Scene,Texture} from 'three'
import {baseLook,proportions} from '../src/actors/appearance.ts'
import {createPerson} from '../src/actors/index.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetSession} from '../src/life/street-session.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {DepotFleet} from '../src/life/depot-fleet.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Walker} from '../src/sim/walk.ts'
import {CityIndex} from '../src/world/index.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {walks,walkFloor,entryPoint} from '../src/world/walks.ts'
import {refineMarineRoads,isMarineRoad} from '../src/world/marine-roads.ts'
import {gradedRoads,surface,makeKernel} from '../src/world/street.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {serviceBay,ownerSeed} from '../src/life/garage.ts'

async function fixture(t,{cash=0,damage=1}={}){
  await Physics.init()
  const asset=name=>readFileSync(new URL('../public/'+name,import.meta.url))
  const data=JSON.parse(gunzipSync(asset('macao.json.gz')))
  data.roads=refineMarineRoads(data.roads)
  const index=new CityIndex(data),heights=gradedRoads(data.roads),texture=new Texture()
  texture.userData.sharedSurface=true
  const kernel=await makeKernel(asset('ribbon.wasm'))
  const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
  const {resident,scenery}=napePreload(index,heights,data.roads.filter(isMarineRoad))
  const scene=new Scene(),hero=createPerson({variant:0}),physics=new Physics(),support=new VehicleSupport()
  const player=new Walker(physics,24,-10.56),life=new StreetLife(scene,new StreetNetwork(data).routeThrough(testCircuit))
  const writes=[],store={enabled:true,status:'loaded',async save(p){writes.push(p)}}
  const session=new StreetSession(store,{cash,damage,stop:'roma'})
  const messages=[]
  let zone,drive,id=0,steps=0
  life.support=support
  const play=new StreetPlay(physics,player,life,hero,scene,(x,z,y)=>surface(zone.data.district,zone.data.altitude,x,z,y).kind==='sea',m=>messages.push(m))
  const city=new Waterfront(scenery,kernel,mats,new Set(play.props.items.map(p=>p.id)))
  const parked=city.roma.parked,rides=[]
  session.restoreOwner(parked)
  const sync=()=>{zone.obstacles=zone.obstacles.slice();physics.replace(zone.obstacles)}
  const fleet=play.fleet=new StreetFleet(physics,player,hero.root,scene,rides,parked,sync)
  fleet.depot=new DepotFleet(city.yards.buses,physics,sync,support)
  fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
  fleet.exitFloor=(m,p)=>{
    const y=support.exitHeight(m,zone.data,p)
    if(y!==undefined&&life.doorFree(p.x,y,p.z,m))return y
  }
  fleet.beforePark=(m,model)=>{model.sync(m);support.apply(m,model.root);model.root.updateMatrix()}
  scene.add(hero.root)
  const seed=()=>fleet.curb?.model.target.seed
  const taps=new Set(),keys={yaw:Math.PI/2,pitch:.087,down:()=>false,take:key=>taps.delete(key),reset:()=>taps.clear()}
  const dt=1/60
  t.after(()=>{play.dispose();life.dispose();hero.dispose();zone?.dispose();city.dispose();physics.dispose();texture.dispose()})
  function viewAt(x,z,w){
    const v=selectView(index,heights,{id:++id,x,z})
    if(!zone?.retain(v)){
      const old=zone
      zone=new Zone(v,kernel,mats,true,resident,city)
      physics.replace(zone.obstacles)
      old?.dispose();scene.add(zone)
    }
    const {street,roma}=zone
    const other=roma?.colliders??city.roma.parked.colliders
    const fixed=[...street.obstacles,...other,...city.yards.colliders,...city.gates.colliders]
    life.updateDistrict(v,arrivalFixtures(w,fixed.filter(o=>Math.abs(o.x-v.x)<235&&Math.abs(o.z-v.z)<235&&o.height!==0)))
  }
  function travel(w=walks[0]){
    play.leave(drive);drive=undefined;keys.reset();session.cancel()
    const [x,z]=w.point
    viewAt(x,z,w)
    const v=zone.data
    const vehicles=[...parked.colliders,...city.yards.buses.map(b=>b.solid)]
    const at=resolveArrival(w,v,physics,(x,y,z)=>life.doorFree(x,y,z),vehicles)
    assert.ok(at,w.id+' no safe arrival')
    player.place(at.x,at.z,at.y)
    session.arrive(w.id)
    player.yaw=keys.yaw=w.yaw;keys.pitch=w.pitch
  }
  function tick(count=1,{forward=0,right=0,brake=false,run=false,use=false}={}){
    if(use)taps.add('KeyE')
    for(let i=0;i<count;i++){
      steps++
      const prior=drive
      drive=play.input(keys,prior)
      if(prior!==drive){
        if(drive)session.board(drive,seed())
        else session.cancel()
      }
      const a=drive??player,{x,z}=a,v=zone.data
      if(!drive)player.step({yaw:keys.yaw,forward,right,run},dt)
      for(const {motor} of rides)motor.step({forward,right,brake},dt)
      fleet.curb?.motor.step({forward,right,brake},dt)
      const ground=surface(v.district,v.altitude,a.x,a.z,drive?a.y:player.ground)
      const h=city.motion.settle(a,x,z,ground)??ground
      if(h.kind==='sea'){a.x=x;a.z=z;if(drive)drive.speed=0}
      else if(drive)drive.y=walkFloor(a.x,a.z)??h.y
      else player.followGround(walkFloor(a.x,a.z)??h.y)
      life.step(dt,player,drive,{x,z})
      if(drive)support.update(drive,v,dt,fleet.curb?.model.root??rides.find(c=>c.motor===drive).model.root)
      play.advance(dt,drive)
      session.tick(dt,drive,seed())
    }
  }
  function board(bike=false){
    for(let i=0;i<460&&player.x<(bike?24.42:33.55);i++)tick(1,{forward:1})
    tick(10)
    for(let i=0;i<220&&player.z<(bike?-7.91:-6.7);i++)tick(1,{right:1})
    tick(10)
    assert.equal(play.state().action,'board')
    tick(1,{use:true})
    assert.equal(seed(),bike?6509:ownerSeed)
    return drive
  }
  function service(){
    return session.press(drive,seed(),(x,y,z,r,m)=>!!zone.roma&&physics.isClear(x,y,z,r)&&life.doorFree(x,y,z,m))
  }
  const clear=()=>physics.isClear(player.x,player.y,player.z)
  const state=()=>session.state(drive,seed())
  travel()
  return {scene,play,session,life,player,hero,physics,keys,messages,parked,support,writes,travel,tick,board,viewAt,service,state,clear,
    get age(){return steps/60},get zone(){return zone},get drive(){return drive}}
}

test('Home after reversing the real 6509 scooter over the start must not place the hero in its hull',async t=>{
  const f=await fixture(t)
  const m=f.board(true)
  for(let i=0;i<170&&m.z-m.speed**2/24> -10.56;i++)f.tick(1,{forward:-1})
  f.tick(35,{brake:true})
  assert.equal(m.speed,0)
  assert.ok(Math.hypot(m.x-24,m.z+10.56)<.13)
  f.travel()
  const p=f.player
  assert.equal(m.seated,false)
  assert.ok(f.hero.root.parent===f.scene)
  assert.ok(!f.physics.isClear(24,.105,-10.56),'the parked scooter must still occupy the start')
  assert.ok(f.clear(),'avatar overlaps the parked scooter')
  assert.ok(f.life.doorFree(p.x,p.y,p.z))
  assert.ok(Math.hypot(p.x-24,p.z+10.56)<1.5)
  assert.equal(p.y,walkFloor(p.x,p.z))
  const x=p.x
  f.tick(60,{forward:1,run:true})
  assert.ok(p.x-x>4&&f.clear())
})

test('all twelve unoccupied guide destinations retain their exact position, including repeat travel',async t=>{
  const f=await fixture(t)
  const {height,radius}=proportions({...baseLook,height:198,build:100,shoulders:100,muscle:100})
  f.physics.sizePerson(height,radius)
  for(const w of [...walks,...walks.toReversed()]){
    f.travel(w)
    const [x,z]=w.point,v=f.zone.data
    assert.deepEqual([f.player.x,f.player.y,f.player.z],[x,walkFloor(x,z)??surface(v.district,v.altitude,x,z,0).y,z],w.id)
    assert.ok(f.clear())
    assert.equal(f.state().stop,w.id)
    f.tick()
  }
})

test('direct bus trial keeps its door-side point, can board, and never replaces a saved guide stop',async t=>{
  const f=await fixture(t)
  const w=entryPoint('zone-b')
  f.travel(w)
  assert.deepEqual([f.player.x,f.player.z],w.point)
  assert.ok(f.clear())
  assert.equal(f.state().stop,'roma')
  f.tick(1,{use:true})
  assert.equal(f.drive?.kind,'bus')
  assert.equal(f.play.fleet.depot.seed,220050)
  f.travel()
  assert.ok(f.clear())
  assert.deepEqual([f.player.x,f.player.z],walks[0].point)
  assert.equal(f.writes.length,0)
})

test('the Sun Yat-Sen link starts on the south kerb, can run and preserves guide progress',async t=>{
  const f=await fixture(t)
  const w=entryPoint('sun-yat-sen')
  assert.ok(w)
  const [x,z]=w.point
  assert.ok(Math.hypot(x+460.2,z-247.4)<20)
  assert.equal(w.zh,'孫逸仙大馬路')
  assert.equal(w.pt,'Avenida Dr. Sun Yat-Sen')
  f.travel(w)
  const {district,altitude}=f.zone.data
  assert.deepEqual([f.player.x,f.player.z],[x,z])
  assert.equal(surface(district,altitude,x,z,0).kind,'land')
  assert.ok(f.clear())
  assert.equal(f.state().stop,'roma')
  f.tick(60,{run:true,forward:1})
  assert.ok(Math.hypot(f.player.x-x,f.player.z-z)>4,'The path from the kerb is blocked')
  assert.equal(f.state().stop,'roma')
  assert.equal(f.writes.length,0)
})

test('current resident, parked footprint and same-height traffic block arrival while a higher deck does not',async t=>{
  const f=await fixture(t)
  const v=f.zone.data,stop=walks[0]
  const at=point=>resolveArrival(point,v,f.physics,(x,y,z)=>f.life.doorFree(x,y,z))
  const p=f.life.traffic.people.find(n=>n.x>26&&n.x<37&&Math.abs(n.z+9.69)<.2)
  assert.ok(p)
  const away=at({point:[p.x,p.z],yaw:p.yaw})
  assert.ok(away&&Math.hypot(away.x-p.x,away.z-p.z)>=.69)
  assert.ok(f.life.doorFree(away.x,away.y,away.z))
  const [x,z]=stop.point,y=walkFloor(x,z)
  const car={x,z,y,yaw:Math.PI/2,kind:'car'}
  f.life.parkCurb(6620,car)
  const displaced=at(stop)
  assert.ok(displaced&&f.life.doorFree(displaced.x,displaced.y,displaced.z))
  assert.ok(Math.hypot(displaced.x-x,displaced.z-z)>1)
  f.life.parkCurb(6620,{...car,y:y+4})
  assert.deepEqual(at(stop),{x,y,z})
})

test('a coach over the destination allows a same-side arrival but never a crossing through a low wall',async t=>{
  await Physics.init()
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const x=5000,z=5000,stop={point:[x,z],yaw:Math.PI/2}
  const ground={points:[[x-10,z-10],[x+10,z-10],[x+10,z+10],[x-10,z+10]]}
  const view={district:{roads:[],land:[ground],water:[]},altitude:new Map()}
  const bus={x,z,width:2.42,depth:9.25,yaw:0,height:3.09}
  const wall={x:x+1.56,z,width:.1,depth:20,yaw:0,height:1.1}
  const east=u=>u>x
  physics.replace([bus])
  const arrive=()=>resolveArrival(stop,view,physics,east,[bus])
  const at=arrive()
  assert.ok(at&&at.x>x+1.6&&physics.isClear(at.x,at.y,at.z))
  physics.replace([bus,wall])
  assert.equal(arrive(),undefined)
  // An equivalent solid without a vehicle record is an occupied building.
  physics.replace([bus])
  assert.equal(resolveArrival(stop,view,physics,east),undefined)
})

test('a blocked stop never crosses water, steps through a building, or uses another deck',()=>{
  const x=5000,z=5000,stop={point:[x,z],yaw:Math.PI/2}
  const rect=(a,b)=>({points:[[x+a,z-10],[x+b,z-10],[x+b,z+10],[x+a,z+10]]})
  const district={roads:[],land:[rect(-10,10)],water:[]},altitude=new Map([[1,.46],[2,.46]])
  const view={district,altitude}
  const clear={isClear:()=>true,sight:(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)}
  const east=(u,h,w)=>u>=x+2.5
  assert.ok(resolveArrival(stop,view,clear,east))
  assert.equal(resolveArrival(stop,view,clear,()=>false),undefined)
  assert.equal(resolveArrival(stop,view,{...clear,sight:()=>1.2},east),undefined)
  district.water=[rect(.39,1.2)]
  assert.equal(resolveArrival(stop,view,clear,east),undefined)
  district.water=[]
  district.roads=[{id:1,width:4.5,nodes:[1,2],points:[[x+4,z-10],[x+4,z+10]]}]
  assert.equal(resolveArrival(stop,view,clear,east),undefined)
})

test('with zero cash a broken B1 will not move but the driver can still leave on foot',async t=>{
  const f=await fixture(t,{cash:0,damage:1}),m=f.board()
  assert.equal(f.state().canTow,false)
  assert.deepEqual(f.service(),{step:'decline',paid:0})
  f.tick(120,{forward:1})
  assert.equal(m.speed,0)
  assert.equal(m.distance,0)
  f.tick(1,{use:true})
  assert.ok(!m.seated&&!f.drive&&f.clear())
  const {x,z}=f.player
  f.tick(80,{forward:-1,run:true})
  assert.ok(Math.hypot(f.player.x-x,f.player.z-z)>4)
  assert.equal(f.state().cash,0)
  assert.equal(f.writes.length,0)
})

test('an obstructed bay never debits and even four blocked doors do not prevent a safe Home',async t=>{
  const f=await fixture(t,{cash:155,damage:1}),m=f.board()
  const bayBlock={...serviceBay,width:.5,depth:.5,height:1}
  f.physics.replace([...f.zone.obstacles,bayBlock])
  assert.equal(f.service().step,'quote')
  f.tick(25)
  assert.deepEqual(f.service(),{step:'blocked',paid:0})
  assert.equal(f.state().cash,155)
  assert.equal(f.state().confirming,false)
  // These four small barriers exercise the worst case, independently of
  // whether a real vehicle or a person temporarily blocks the actual doors.
  const side=m.width/2+.62,end=m.length/2+.7
  const walls=[[-side,0],[side,0],[0,-end],[0,end]].map(([u,v])=>({
    x:m.x+Math.cos(m.yaw)*u+Math.sin(m.yaw)*v,z:m.z-Math.sin(m.yaw)*u+Math.cos(m.yaw)*v,
    width:.2,depth:.2,yaw:m.yaw,height:1.5}))
  f.physics.replace([...f.zone.obstacles,bayBlock,...walls])
  f.tick(1,{use:true})
  assert.ok(m.seated&&f.drive===m)
  f.travel()
  assert.ok(!m.seated&&!f.drive&&f.clear())
  assert.ok(f.hero.root.parent===f.scene)
  assert.equal(f.state().cash,155)
  assert.equal(f.writes.length,0)
  f.tick(60,{forward:1,run:true})
  assert.ok(f.player.x>28)
})

test('a real impact after multiple streamed view changes allows an exit even outside tow coverage',async t=>{
  const f=await fixture(t,{cash:300,damage:0}),m=f.board()
  const start=f.zone.data.id
  const angle=q=>Math.atan2(Math.sin(q),Math.cos(q))
  let view=f.zone.data,prev=m.yaw
  for(let i=0;i<60*62&&m.damage<1;i++){
    const yaw=Math.PI/2+Math.atan2(m.z+1.77,4.6)
    const error=angle(yaw-m.yaw)-angle(m.yaw-prev)*60*.115
    const right=m.z< -5.58&&m.x<39?0:Math.abs(error)>.017?Math.sign(-error):0
    const forward=m.x>82||m.speed<2.86?1:0
    prev=m.yaw
    const waiting=f.age<32.9
    f.tick(1,{forward:waiting?0:forward,right:waiting?0:right,brake:waiting})
    if(Math.hypot(m.x-view.x,m.z-view.z)>=82){f.viewAt(m.x,m.z);view=f.zone.data}
  }
  f.tick(150,{brake:true})
  assert.ok(f.zone.data.id>=start+2)
  assert.ok(m.x>142)
  assert.equal(m.damage,1)
  assert.equal(f.state().canTow,false)
  assert.equal(f.service().step,'decline')
  f.tick(1,{use:true})
  assert.ok(!m.seated&&!f.drive&&f.clear())
  assert.equal(f.state().cash,300)
  assert.equal(f.writes.at(-1).damage,1)
  const {x,z}=f.player
  f.tick(90,{forward:-1,run:true})
  assert.ok(Math.hypot(f.player.x-x,f.player.z-z)>1)
  f.travel()
  assert.ok(f.clear())
})
