import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../src/actors/lead.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {surface} from '../src/world/street.ts'
import {setup} from './hail-world.mjs'

const dt=1/60
const position=o=>o.getWorldPosition(new Vector3())
const relative=(car,o)=>car.worldToLocal(position(o))
const visible=(scene,o)=>{
  for(let n=o;n;n=n.parent){
    if(!n.visible)return false
    if(n===scene)return true
  }
  return false
}

// Load the shipped lead and cuts. Only image decoding requires a browser.
const loader=new GLTFLoader()
loader.register(()=>({name:'untexturedPull',loadTexture:()=>Promise.resolve(new Texture())}))
function load(name){
  const b=readFileSync(new URL('../public/assets/'+name+'.glb',import.meta.url))
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
async function fixture(t,kind='car'){
  const [model,cuts]=await Promise.all([load('long'),load('cuts')])
  const hero=fitLead(model.scene,cuts.scenes),w=setup()
  const {view,zone,waterfront,physics,scene,life,player}=w
  const cars=[],messages=[]
  const play=new StreetPlay(physics,player,life,hero,scene,
    (x,z,y)=>surface(view.district,view.altitude,x,z,y).kind==='sea',text=>messages.push(text))
  const refresh=()=>physics.replace(zone.obstacles)
  play.fleet=new StreetFleet(physics,player,hero.root,scene,cars,waterfront.roma.parked,refresh)
  play.fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
  scene.add(hero.root)
  t.after(()=>{
    play.dispose()
    hero.root.removeFromParent()
    hero.dispose()
    for(const {model} of cars)model.dispose()
    w.close()
  })

  // Enter Rua de Roma from the public footway. No teleport, traffic injection
  // or direct call to hail/takeHail. Keep the route and clock of hail-roma.
  let i=0
  const after=kind==='car'?13:28
  assert.deepEqual([player.x,player.z],[24,-10.56])
  while(player.x<31.65&&i++<420)w.walk(Math.PI/2,1)
  while(player.z< -4.21&&i++<610)w.walk(0,1)
  assert.ok(player.x>=31.65&&player.z>=-4.21)
  while(i++<60*(after+6)){
    w.walk()
    if(i>=60*after&&life.canHail(player,physics))break
  }
  assert.equal(play.state().canHail,true)
  const keysDown=new Set(),pressed=new Set()
  const keys={yaw:player.yaw,pitch:.08,down:(...ks)=>ks.some(k=>keysDown.has(k)),
    take:k=>pressed.delete(k),reset(){pressed.clear();keysDown.clear()}}
  const camera=new PerspectiveCamera(63,1.6,.05,55)
  let drive,car
  function tick(...codes){
    for(const code of codes)pressed.add(code)
    const prior=drive
    drive=play.input(keys,drive)
    if(prior!==drive)hero.reset()
    if(drive)w.drive(drive,{forward:keys.down('KeyW')?1:0})
    else w.walk()
    play.advance(dt,drive)
    const time=++i*dt
    if(drive)hero.pose({time,speed:drive.speed,action:'drive',vehicle:drive.kind,steer:drive.steer})
    else{
      hero.root.position.set(player.x,player.y,player.z)
      hero.root.rotation.y=player.yaw
      hero.pose({time,speed:player.speed,action:player.action,ground:zone.street.footGround})
      play.pose(dt,hero.root)
    }
    for(const {motor:v,model:m} of cars){
      m.root.position.set(v.x,v.y,v.z)
      m.root.rotation.y=v.yaw
      m.pose({distance:v.distance,steer:v.steer,door:v.door,damage:v.damage})
    }
    if(!car)car=life.traffic.cars.find(c=>c.id===life.hailing?.id)
    assert.ok(car,'H did not select live traffic')
    const a=drive??car
    camera.position.set(a.x+4.5,a.y+3.8,a.z+5.6)
    camera.lookAt(a.x,a.y+.65,a.z)
    camera.updateMatrixWorld()
    life.draw(camera,time,0)
    return play.state(drive)
  }

  const first=tick('KeyH')
  assert.equal(first.hail?.kind,kind)
  assert.equal(first.hail.phase,'braking')
  assert.ok(car.speed>1)
  const live=life.root.children.find(o=>o.userData.id===car.id&&o.userData.role==='traffic-vehicle')
  assert.equal(live?.name,kind)
  const seat=live.getObjectByName('driver-seat')
  const driver=seat.children.find(o=>o.userData.role==='driver')
  assert.ok(driver&&visible(scene,driver))
  function wait(){
    let elapsed=0
    while(life.hailing?.phase==='braking'&&elapsed++<600)tick()
    assert.equal(life.hailing?.phase,'waiting')
    assert.equal(car.speed,0)
    assert.ok(life.canTake(player,physics))
    assert.equal(driver.parent,seat)
    return play.state()
  }
  return {...w,play,hero,cars,car,live,seat,driver,keysDown,messages,tick,wait,get drive(){return drive}}
}

function seated(f){
  assert.ok(f.driver.parent===f.seat&&f.seat.children.length===1,'original driver must occupy the single seat')
  assert.ok(f.life.traffic.cars.includes(f.car)&&f.live.parent===f.life.root,'traffic must retain its model')
  assert.ok(visible(f.scene,f.driver)&&visible(f.scene,f.hero.root))
  assert.equal(f.cars.length,0)
  assert.equal(f.drive,undefined)
}
function begin(f){
  const before=f.wait()
  assert.equal(before.canPull,true)
  assert.equal(before.takeover,null)
  assert.ok(relative(f.live,f.hero.root).x>1,'must begin on the passenger side')
  const first=f.tick('KeyJ')
  assert.equal(first.takeover?.phase,'approach')
  assert.equal(first.takeover.id,f.car.id)
  assert.ok(f.play.locked)
  return first
}

test('Rua de Roma J walks round the live car, opens the right door and pulls the same driver out before E can board',async t=>{
  const f=await fixture(t)
  const {live,driver,seat,car,hero,play,life,scene,player,cars}=f
  const door=live.getObjectByName('door')
  const right=hero.root.getObjectByName('RightHandMiddle1'),left=hero.root.getObjectByName('LeftHandMiddle1')
  const shoulder=driver.getObjectByName('shoulder.R'),elbow=driver.getObjectByName('elbow.R')
  const ready=f.wait()
  assert.equal(ready.canPull,true)
  assert.equal(ready.takeover,null)
  seated(f)
  const initial=position(live)
  let playerAt=position(hero.root),driverAt=position(driver)
  assert.ok(relative(live,hero.root).x>1,'public route must arrive on the passenger side')
  let approach=0,pull=0,contacts=0,open=0,maxStep=0,driverStep=0,rounded=false,hold
  for(let i=0;i<600;i++){
    const taps=i===0?['KeyJ']:i===9||pull===12?['KeyE']:i===18||pull===35?['KeyJ']:[]
    const state=f.tick(...taps),action=state.takeover
    const next=position(hero.root),person=position(driver)
    maxStep=Math.max(maxStep,next.distanceTo(playerAt))
    driverStep=Math.max(driverStep,person.distanceTo(driverAt))
    assert.ok(maxStep<=.10&&driverStep<=.10,'teleport at tick '+[i,maxStep,driverStep])
    assert.ok(next.distanceTo(new Vector3(player.x,player.y,player.z))<.002,'visible lead left the Walker')
    assert.ok(visible(scene,live)&&visible(scene,driver)&&visible(scene,hero.root),'actor vanished at '+i)
    assert.ok(position(live).distanceTo(initial)<.003,'stopped car drifted during the action')
    assert.ok(!f.drive&&hero.root.parent===scene,'J or a repeated key bypassed boarding')
    playerAt=next;driverAt=person
    const local=relative(live,hero.root)
    assert.ok(Math.abs(local.x)>.91||Math.abs(local.z)>2.24,'walked through the saloon '+local.toArray())
    if(!action){
      assert.ok(pull>0,'no approach or cancelled on a repeated key')
      break
    }
    assert.equal(action.id,car.id)
    assert.ok(play.locked&&Number.isFinite(action.progress)&&action.progress>=0&&action.progress<=1)
    if(hold?.phase===action.phase)assert.ok(action.progress>=hold.progress,'action clock restarted')
    hold={...action}
    if(action.phase==='approach'){
      assert.equal(pull,0)
      approach++
      if(Math.abs(local.x)<.2&&Math.abs(local.z)>2.24)rounded=true
      assert.ok(driver.parent===seat,'driver left before the player reached the door')
      continue
    }
    assert.equal(action.phase,'pull')
    assert.ok(approach>0&&rounded&&local.x< -1,'right door was never approached around the bumper')
    pull++
    open=Math.max(open,door.rotation.y)
    if(pull>=29&&pull<=53){
      assert.ok(door.rotation.y>1,'door shut during the grip')
      const a=position(right).distanceTo(position(shoulder)),b=position(left).distanceTo(position(elbow))
      assert.ok(Math.max(a,b)<.12,'hands missed driver during pull '+[pull,a,b])
      contacts++
    }
    if(pull===55)assert.ok(relative(live,driver).x< -1.15,'driver did not clear door')
  }
  assert.equal(play.state().takeover,null)
  assert.ok(Math.abs(pull*dt-1.65)<=dt+.00001,'pull duration '+pull+' ticks')
  assert.equal(contacts,25)
  assert.ok(open>=1.1)
  assert.equal(cars.length,1)
  const [{motor,model}]=cars
  assert.ok(model.root===live&&model.seat===seat&&live.parent===scene,'vehicle or seat was replaced')
  assert.ok(!life.traffic.cars.includes(car)&&!life.traffic.cars.some(c=>c.id===car.id))
  assert.ok(!motor.seated&&motor.speed===0)
  assert.equal(seat.children.length,0)
  assert.ok(driver.parent===life.root&&relative(live,driver).z< -1,'driver must remain on foot beside the car')
  assert.equal(play.state().prompt,'搶車')
  assert.equal(play.state().canPull,false)
  f.tick()
  assert.ok(!f.drive&&seat.children.length===0,'stale E from the animation boarded the car')
  f.tick('KeyE')
  assert.ok(f.drive===motor&&motor.seated&&hero.root.parent===seat)
  assert.ok(driver.parent===life.root&&visible(scene,driver))
  f.keysDown.add('KeyW')
  for(let n=0;n<36;n++)f.tick()
  assert.ok(motor.speed>1&&position(live).distanceTo(initial)>.25,'original car did not drive away')
  t.diagnostic(JSON.stringify({id:car.id,approach,pull,contacts,open,maxStep,driverStep,speed:motor.speed,messages:f.messages}))
})

for(const phase of ['approach','pull'])test('cancelling during '+phase+' restores the original Roma driver and traffic seat',async t=>{
  const f=await fixture(t)
  let state=begin(f),i=0
  if(phase==='pull'){
    while(state.takeover?.phase==='approach'&&i++<480)state=f.tick()
  }
  for(let n=0;n<(phase==='pull'?31:13);n++)state=f.tick()
  assert.equal(state.takeover?.phase,phase)
  if(phase==='pull'){
    assert.ok(f.live.getObjectByName('door').rotation.y>1)
    assert.ok(relative(f.live,f.driver).x< -.5,'cancel must exercise a partially unseated driver')
  }
  f.play.cancelActions()
  assert.equal(f.play.state().takeover,null)
  assert.ok(!f.play.locked)
  f.tick()
  seated(f)
  assert.ok(position(f.driver).distanceTo(position(f.seat))<.002,'seat transform was not restored')
  assert.equal(f.car.pickup,undefined)
  for(let n=0;n<15;n++)f.tick()
  seated(f)
  assert.ok(f.live.getObjectByName('door').rotation.y<.01,'cancel left front door open')
})

test('J cannot pull from a moving saloon or through a barrier erected after the HUD sampled a clear door',async t=>{
  const f=await fixture(t)
  const moving=f.tick('KeyJ')
  assert.ok(f.car.speed>0)
  assert.equal(moving.canPull,false)
  assert.equal(moving.takeover,null)
  seated(f)
  assert.ok(f.wait().canPull)
  const {player:p,car:c,physics,zone}=f
  const fence={x:(p.x+c.x)/2,z:(p.z+c.z)/2,base:-.15,width:4,height:2,depth:.12,yaw:Math.atan2(c.x-p.x,c.z-p.z)}
  physics.replace([...zone.obstacles,fence])
  assert.ok(physics.isClear(p.x,p.y,p.z)&&!f.life.canTake(p,physics))
  const blocked=f.tick('KeyJ')
  assert.equal(blocked.canPull,false)
  assert.equal(blocked.takeover,null)
  seated(f)
})

test('J leaves an eligible stopped Roma motorcycle and rider under traffic control',async t=>{
  const f=await fixture(t,'bike')
  const ready=f.wait()
  assert.equal(ready.canPull,false)
  assert.equal(f.tick('KeyJ').takeover,null)
  seated(f)
})
