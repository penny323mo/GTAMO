import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Scene} from 'three'
import {approaching} from '../src/life/hail.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {selectView} from '../src/world/district.ts'
import {StreetNetwork,testCircuit} from '../src/world/network.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const index=new CityIndex(city),alt=gradedRoads(city.roads),circuit=new StreetNetwork(city).routeThrough(testCircuit)
const view=(x=24,z=-10.56)=>selectView(index,alt,{x,z,id:0}),dt=1/60
await Physics.init()
function setup(t,x=31.8,z=-4.16){
  const scene=new Scene(),life=new StreetLife(scene,circuit),physics=new Physics()
  const player=new Walker(physics,x,z)
  life.updateDistrict(view())
  t.after(()=>{life.dispose();physics.dispose()})
  const step=(n=1)=>{for(let i=0;i<n;i++)life.step(dt,player)}
  const sim=life.traffic
  const camera=new PerspectiveCamera(68,1.6,.05,500)
  function lookAt(p){
    camera.position.set(p.x-8,p.y+3.8,p.z-7)
    camera.lookAt(p.x,p.y+.89,p.z)
    camera.updateMatrixWorld(true)
    life.draw(camera,1,.86)
  }
  return {scene,life,physics,player,sim,step,lookAt}
}
const frame=c=>[c.id,c.slot,c.x,c.y,c.z,c.yaw,c.speed,c.distance,c.steer,c.stoppedFor]
const snap=sim=>sim.cars.map(frame)
function request(f){
  const {life,sim,player,physics,step}=f
  for(let i=0;i<60*23;i++){
    step()
    if(!life.canHail(player,physics))continue
    const target=life.hail(player,physics)
    assert.ok(target)
    const car=sim.cars.find(c=>c.id===target.id)
    assert.ok(car&&car.speed>.3)
    return car
  }
  assert.fail('no incoming Rua de Roma vehicle in first 23 s')
}
function stop(f){
  const car=request(f)
  for(let i=0;i<60*10&&f.life.hailing?.phase==='braking';i++)f.step()
  assert.equal(f.life.hailing?.phase,'waiting')
  assert.equal(car.speed,0)
  return car
}

test('HUD reads do not change the live traffic or signal timing, a bus alone cannot be summoned',t=>{
  const f=setup(t),{sim,player,life,physics,step}=f
  step(83)
  assert.equal(life.canHail(player,physics),false)
  assert.equal(life.hail(player,physics),undefined)
  step(12*60)
  assert.equal(life.canHail(player,physics),true)
  const before=snap(sim)
  for(let i=0;i<150;i++)assert.ok(life.canHail(player,physics))
  assert.equal(life.hailing,undefined)
  assert.deepEqual(snap(sim),before)
  assert.equal(life.canTake(player,physics),false)
  assert.equal(life.takeHail(player,physics),undefined)
})

test('encounters hold one resident, keep the rig through culling and refreshes, then resume walking',t=>{
  const {life,sim,step,lookAt}=setup(t)
  step(23)
  const p=sim.people.find(r=>r.activity==='walk'&&r.speed>1)
  const other=sim.people.find(r=>r!==p&&r.speed>1)
  assert.ok(p&&other)
  const initial=[p.x,p.y,p.z,p.yaw],nearby=[other.x,other.z]
  life.encounters={holds:id=>id===p.id}
  lookAt(p)
  const person=life.residentModel(p.id)
  assert.ok(person&&person.root.parent===life.root)
  step(180)
  assert.deepEqual([p.x,p.y,p.z,p.yaw],initial)
  assert.equal(p.speed,0)
  assert.equal(p.action,'idle')
  assert.notDeepEqual([other.x,other.z],nearby)
  life.updateDistrict(view(128,-5))
  lookAt({x:830,y:2,z:1160})
  assert.ok(sim.people.includes(p))
  assert.equal(life.residentModel(p.id),person)
  assert.equal(person.root.parent,life.root)
  assert.equal(sim.people.filter(r=>r.id===p.id).length,1)
  assert.ok(sim.people.length<=20)
  step(45)
  assert.deepEqual([p.x,p.y,p.z,p.yaw],initial)
  life.encounters=undefined
  step(45)
  assert.ok(Math.hypot(p.x-initial[0],p.z-initial[2])>.1)
  lookAt({x:830,y:2,z:1160})
  assert.equal(person.root.parent,null)
})

test('a stopped pickup stays parked if a pedestrian walks around its nose, and only transfers once',t=>{
  const f=setup(t),{life,sim,player,physics,scene,lookAt,step}=f
  const c=stop(f),slot=c.slot
  lookAt(c)
  const model=life.root.children.find(o=>o.userData.role==='traffic-vehicle'&&o.userData.id===c.id)
  const driver=model.getObjectByName('driver-seat').children.find(o=>o.userData.role==='driver')
  const lights=model.getObjectByName('lights').material
  let disposed=0
  lights.addEventListener('dispose',()=>disposed++)
  const paint=model.getObjectByName('body').geometry.attributes.color
  const before=frame(c)
  player.place(c.x+3.21,c.z)
  step(3)
  assert.deepEqual(frame(c),before)
  player.place(c.x+.25,c.z-2)
  assert.ok(life.canTake(player,physics))
  const owned=life.takeHail(player,physics)
  assert.equal(owned?.id,c.id)
  const {motor}=owned
  t.after(()=>owned.model.dispose())
  assert.equal(owned.model.root,model)
  assert.equal(model.getObjectByName('body').geometry.attributes.color,paint)
  assert.equal(driver.parent,null)
  assert.equal(model.parent,scene)
  assert.equal(model.userData.role,'player-vehicle')
  assert.deepEqual([motor.x,motor.y,motor.z,motor.yaw,motor.distance,motor.steer],
    [c.x,c.y,c.z,c.yaw,c.distance,c.steer])
  assert.equal(motor.seated,true)
  assert.equal(life.hailing,undefined)
  assert.equal(life.takeHail(player,physics),undefined)
  assert.equal(life.canHail(player,physics),false)
  assert.ok(!sim.cars.includes(c))
  life.updateDistrict(view(920,550))
  step(240)
  life.updateDistrict(view())
  step(240)
  assert.ok(!sim.cars.some(v=>v.slot===slot||v.id===c.id))
  assert.ok(sim.cars.some(v=>v.id===1&&v.kind==='bus'))
  lookAt(c)
  assert.equal(scene.children.filter(obj=>obj===model).length,1)
  assert.equal(model.getObjectByName('driver-seat').children.length,0)
  life.dispose()
  assert.equal(disposed,0)
  assert.equal(model.parent,scene)
  owned.model.dispose()
  assert.equal(disposed,1)
})

test('a clear sight line and a planted player are required at both handshakes',t=>{
  const f=setup(t),{player,physics,life,sim,step}=f
  step(13*60)
  const car=sim.cars.find(c=>c.id===5)
  const wall=()=>physics.replace([{x:(car.x+player.x)/2,z:(car.z+player.z)/2,yaw:0,width:10,depth:.1,height:2.3}])
  wall()
  assert.equal(life.canHail(player,physics),false)
  assert.equal(life.hail(player,physics),undefined)
  physics.replace([])
  assert.equal(life.canHail(player,physics),true)
  for(const action of ['jump','vault']){
    player.action=action
    assert.equal(life.canHail(player,physics),false)
  }
  player.action='idle'
  player.y=6
  assert.equal(life.canHail(player,physics),false)
  player.y=0
  assert.equal(stop(f),car)
  assert.ok(life.canTake(player,physics))
  wall()
  assert.equal(life.canTake(player,physics),false)
  assert.equal(life.takeHail(player,physics),undefined)
  assert.equal(life.hailing.id,car.id)
  assert.ok(sim.cars.includes(car))
  physics.replace([])
  for(const action of ['jump','vault']){
    player.action=action
    assert.equal(life.canTake(player,physics),false)
  }
  player.action='idle'
  player.z-=2
  assert.equal(life.canTake(player,physics),false)
  player.z+=2
  assert.ok(life.canTake(player,physics))
})
test('dismissing a request, leaving its radius, driving or changing district releases the original vehicle',t=>{
  for(const reason of ['dismiss','walk','district','drive','timeout']){
    const f=setup(t),{life,player,step,sim}=f
    const car=reason==='timeout'?stop(f):request(f)
    assert.equal(life.hail(player,f.physics),undefined)
    if(reason==='dismiss'){life.cancelHail();life.cancelHail()}
    if(reason==='walk'){player.x+=44;step()}
    if(reason==='district')life.updateDistrict(view(36,-6))
    if(reason==='drive')life.step(dt,player,{...player,kind:'bike',damage:0,impact:0,distance:12})
    if(reason==='timeout'){
      step(11*60)
      assert.equal(life.hailing.phase,'waiting')
      step(62)
    }
    assert.equal(life.hailing,undefined,reason)
    assert.equal(car.pickup,undefined)
    const before=car.distance
    step(90)
    assert.ok(sim.cars.includes(car))
    assert.ok(car.distance>before+.4,reason)
    assert.notEqual(car.stoppedFor,'hail')
  }
})

test('a real vehicle impact survives the transfer and an exit and re-entry',t=>{
  const f=setup(t),{life,player,step,sim,physics}=f
  step(12*60)
  const incoming=sim.cars.find(c=>c.id===5)
  const drive={x:incoming.x,z:incoming.z+4,y:incoming.y,yaw:0,kind:'car',speed:12,distance:9,impact:0,damage:0}
  life.step(dt,player,drive,{x:incoming.x,z:incoming.z-5})
  assert.ok(drive.damage>0)
  assert.equal(life.stats.impacts,1)
  const car=stop(f)
  assert.equal(car,incoming)
  const {motor,model}=life.takeHail(player,physics)
  t.after(()=>model.dispose())
  assert.equal(motor.damage,drive.damage*.78)
  const initial=motor.damage
  assert.ok(motor.exit(player))
  step(2)
  assert.ok(motor.enter(player))
  assert.equal(motor.damage,initial)
})

test('an acquired parked car blocks a walker at its new position, and leaves no collider at the old pickup',t=>{
  const f=setup(t),{life,player,physics}=f
  const c=stop(f)
  const {motor,model}=life.takeHail(player,physics)
  t.after(()=>model.dispose())
  for(let i=0;i<120;i++){
    const prior={x:motor.x,z:motor.z}
    motor.step({forward:.77},dt)
    life.step(dt,player,motor,prior)
  }
  for(let i=0;i<60;i++){
    const prior={x:motor.x,z:motor.z}
    motor.step({brake:true},dt)
    life.step(dt,player,motor,prior)
  }
  assert.ok(motor.x>c.x+5)
  assert.ok(motor.exit(player))
  const pass=(x,z)=>{
    player.place(x,z+1.85)
    const before=life.stats.contacts
    life.step(dt,player,undefined,{x,z:z-1.85})
    return life.stats.contacts-before
  }
  assert.equal(pass(c.x,c.z),0)
  assert.equal(pass(motor.x,motor.z),1)
  assert.ok(player.z<motor.z-1.2)
  assert.ok(motor.enter(player))
})

test('a local non-service slot stays retired after the district is unloaded and reselected',t=>{
  const f=setup(t,0,-4.16),{life,player,physics,sim}=f
  const road={id:46,nodes:[460,461,462],points:[[-226,0],[0,0],[226,0]],kind:'residential',
    oneway:true,width:6.2,lanes:1,layer:0,bridge:false,tunnel:false,maxspeed:30,access:'',foot:''}
  const block={x:0,z:0,altitude:new Map(),district:{roads:[road],paths:[],buildings:[],land:[],parks:[],coast:[],
    water:[],lights:[],stops:[],crossings:[]}}
  life.updateDistrict(block)
  const car=stop(f)
  assert.ok(car.slot>=10_000_000_000)
  const {model}=life.takeHail(player,physics)
  t.after(()=>model.dispose())
  life.updateDistrict(view())
  life.updateDistrict(block)
  assert.ok(!sim.cars.some(c=>c.id===car.id||c.slot===car.slot))
})

test('waiting does not start for a vehicle still queued behind a hard obstruction',t=>{
  const f=setup(t),{life,player,step}=f
  const c=request(f)
  player.place(c.x+5,c.z)
  step(9*60)
  assert.equal(c.stoppedFor,'player')
  assert.equal(c.speed,0)
  assert.equal(life.hailing?.phase,'braking')
  assert.equal(life.canTake(player,f.physics),false)
  step(62)
  assert.equal(life.hailing,undefined)
  player.place(31.8,-4.16)
  step(60)
  assert.ok(c.speed>1)
})

test('a blocking parked vehicle prevents selection and entry, even without a static collider',t=>{
  const f=setup(t),{life,player,physics,step,sim}=f
  step(13*60)
  const c=sim.cars.find(v=>v.id===5)
  const obstacle={x:(player.x+c.x)/2,y:0,z:(player.z+c.z)/2,yaw:.37,kind:'car',seated:false}
  const other=new StreetLife(f.scene,circuit,[obstacle])
  t.after(()=>other.dispose())
  other.updateDistrict(view())
  obstacle.seated=true
  for(let j=0;j<13*60;j++)other.step(dt,player)
  assert.equal(other.canHail(player,physics),true)
  obstacle.seated=false
  assert.equal(other.canHail(player,physics),false)
  obstacle.seated=true
  assert.ok(other.hail(player,physics))
  for(let j=0;j<9*60&&other.hailing.phase==='braking';j++)other.step(dt,player)
  assert.ok(other.canTake(player,physics))
  obstacle.x=other.hailing.x;obstacle.seated=false
  assert.equal(other.canTake(player,physics),false)
  assert.equal(other.takeHail(player,physics),undefined)
  assert.equal(other.hailing.phase,'waiting')
  assert.equal(life.hailing,undefined)
})

test('pickup clearance crosses the loop seam and rejects receding traffic',()=>{
  const p={x:0,y:0,z:-2,yaw:0,speed:0},physics={sight:()=>100}
  const lane={index:()=>0,samples:[{x:0,y:0,z:0,bend:0}],crosswalks:new Map(),stops:[],loop:true,metres:50}
  const c={kind:'car',speed:5,x:-12,y:0,z:0,yaw:Math.PI/2,offset:38.8,lane}
  const read=()=>approaching(p,physics,{cars:[c]},[])
  assert.equal(read(),c)
  lane.crosswalks.set(3,49.9)
  assert.equal(read(),undefined)
  lane.crosswalks.clear()
  lane.stops.push({at:49.9})
  assert.equal(read(),undefined)
  lane.stops.length=0
  c.x=.21
  assert.equal(read(),undefined)
})
