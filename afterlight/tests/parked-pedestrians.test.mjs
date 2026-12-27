import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createPerson} from '../src/actors/index.ts'
import {StreetPlay} from '../src/life/street-play.ts'
import {StreetFleet} from '../src/life/player-fleet.ts'
import {Group} from 'three'
import {Resident,TrafficCar} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {createParked} from '../src/roma/parked.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {walkFloor} from '../src/world/walks.ts'
import {setup} from './hail-world.mjs'

const dt=1/60
const away={x:29,y:0,z:18,yaw:0,driving:false,speed:0}
const crossing=()=>new Resident({id:835,kind:'cross',x:0,z:-4.63,ux:0,uz:1,length:9.26,min:0,max:0,score:0,crossingId:1})
const frames=(p,n,parked,cars=[])=>{for(let i=0;i<n;i++)p.advance(dt,i*dt,away,cars,[p],parked)}

test('Roma 6509 parks across the mapped zebra and the same pedestrian waits until the scooter leaves',t=>{
  const q=setup(),{view,zone,scene,player,physics,life}=q
  const hero=createPerson({variant:0}),support=new VehicleSupport()
  const play=new StreetPlay(physics,player,life,hero,scene,()=>false,msg=>assert.fail(msg))
  t.after(()=>{play.dispose();hero.dispose();q.close()})
  const fleet=play.fleet=new StreetFleet(physics,player,hero.root,scene,[],zone.roma.parked,()=>physics.replace(zone.obstacles))
  fleet.onParking=(seed,motor)=>life.parkCurb(seed,motor)
  fleet.exitFloor=(motor,p)=>{
    const y=support.exitHeight(motor,view,p)
    if(y!==undefined&&life.doorFree(p.x,y,p.z,motor))return y
  }
  life.updateDistrict(view,[...zone.street.obstacles,...zone.roma.colliders])
  const person=life.traffic.people.find(p=>p.plan.kind==='cross'&&Math.abs(p.x-9.17)<.02)
  assert.ok(person)
  const keys={yaw:Math.PI/2,pitch:.087,down:()=>false,take:()=>false,reset:()=>{}}
  function interact(motor){
    let tap=true
    return play.input({...keys,take:key=>{
      if(key!=='KeyE'||!tap)return false
      tap=false;return true
    }},motor)
  }
  function walk(forward=0,right=0){
    const {x,z}=player
    play.input(keys)
    player.step({yaw:keys.yaw,forward,right},dt)
    player.followGround(walkFloor(player.x,player.z))
    life.step(dt,player,undefined,{x,z})
    play.advance(dt)
  }
  for(let i=0;i<180&&player.x<24.42;i++)walk(1)
  for(let i=0;i<10;i++)walk()
  for(let i=0;i<160&&player.z< -7.91;i++)walk(0,1)
  for(let i=0;i<10;i++)walk()
  assert.equal(play.state().near,'bay-6509')
  const m=interact()
  assert.equal(m.kind,'bike')
  function drive(cmd,motor=m){
    const {x,z}=motor
    motor.step(cmd,dt)
    motor.y=walkFloor(motor.x,motor.z)??0
    life.step(dt,player,motor,{x,z})
    support.update(motor,view,dt,fleet.curb.model.root)
    play.advance(dt,motor)
  }
  drive({})
  for(let i=0;i<460&&m.x-m.speed**2/24>9.17;i++){
    const right=m.z< -5&&m.yaw>-.03?0:m.yaw>=-1.35?1:Math.max(-1,Math.min(1,(m.yaw+Math.PI/2)*1.6+.95*m.steer))
    drive({forward:m.speed>3.75?0:1,right})
  }
  for(let i=0;i<60;i++)drive({brake:true})
  assert.ok(Math.abs(m.x-9.17)<.15&&Math.abs(m.z)<2)
  assert.equal(m.damage,0)
  assert.equal(interact(m),undefined)
  assert.equal(person.activity,'wait')
  const from=person.z
  let closest=Infinity
  for(let i=0;i<60*40;i++){
    walk()
    const dx=person.x-m.x,dz=person.z-m.z,s=Math.sin(m.yaw),c=Math.cos(m.yaw)
    const u=Math.abs(dx*c-dz*s)-m.width*.5,v=Math.abs(dx*s+dz*c)-m.length*.5
    closest=Math.min(closest,Math.max(u,v))
  }
  assert.ok(closest>.31,'pedestrian clearance '+closest)
  assert.equal(person.z,from)
  assert.ok(life.traffic.people.includes(person))
  const bike=interact()
  assert.equal(bike?.kind,'bike')
  // An oncoming bike is yielding in front. Reverse clear of its approach.
  for(let i=0;i<240&&bike.x<15;i++)drive({forward:-1},bike)
  for(let i=0;i<48;i++)drive({brake:true},bike)
  assert.ok(bike.x>15&&bike.speed===0)
  for(let i=0;i<60*70&&person.z<=4.62;i++)drive({brake:true},bike)
  assert.equal(life.stats.contacts,0)
  assert.ok(life.traffic.people.includes(person)&&person.z>4.62,'stale zebra after reboarding')
  t.diagnostic(JSON.stringify({closest,parked:[m.x,m.z],cleared:[bike.x,bike.z],person:person.id}))
})

test('allow a clear deck, ignore seated proxies and check the full rotated coach even at a crossing end',()=>{
  const bus={kind:'bus',x:4.74,y:0,z:3.47,yaw:Math.PI/2,seated:false}
  const p=crossing()
  frames(p,400,[bus])
  assert.equal(p.activity,'wait')
  assert.equal(p.z,-4.63)
  for(const patch of [{x:5.18},{y:3.4},{seated:true},{yaw:0}]){
    const q=crossing()
    frames(q,400,[{...bus,...patch}])
    assert.ok(q.z>4.62,JSON.stringify(patch))
  }
  frames(p,400,[])
  assert.ok(p.z>4.62)
})

test('a vehicle parked mid-crossing permits a retreat to the same kerb and a later fresh crossing',()=>{
  const p=crossing(),car={kind:'car',x:0,y:0,z:2.35,yaw:Math.PI/2}
  frames(p,73,[])
  const at=p.z
  assert.ok(p.z> -3&&p.activity==='cross')
  frames(p,120,[car])
  assert.ok(p.z<at&&p.z<=-4.62&&p.activity==='wait')
  frames(p,1200,[])
  assert.ok(p.z> -4.62)
})

test('back away safely when an obstruction appears inside the padded margin',()=>{
  const p=crossing()
  frames(p,82,[])
  const at=p.z
  const car={kind:'car',x:0,y:0,z:at+.935+.35,yaw:Math.PI/2}
  frames(p,120,[car])
  assert.ok(p.z<=-4.62&&p.activity==='wait')
})

test('a blocked shuttle door and queue cannot absorb or spawn a passenger through a parked vehicle',()=>{
  const p=new Resident({id:2,kind:'platform',x:0,z:0,ux:1,uz:0,length:1.56,min:0,max:0,score:0,stopId:27})
  const bus={x:1.52,y:0,z:-3.74,yaw:0,stopId:27,kind:'bus',door:1,boardings:0}
  const scooter={kind:'bike',x:1.47,y:0,z:0,yaw:0}
  frames(p,180,[scooter],[bus])
  assert.equal(bus.boardings,0)
  assert.equal(p.x,0)
  frames(p,150,[],[bus])
  assert.equal(bus.boardings,1)
  assert.equal(p.visible,false)
  frames(p,1500,[{...scooter,x:0}])
  assert.equal(p.visible,false)
  frames(p,2,[])
  assert.equal(p.visible,true)
  assert.equal(p.activity,'queue')
})

test('boarding interrupted midway returns on foot to the queue without passing through the backstop',()=>{
  for(const blockReturn of [false,true]){
    const p=new Resident({id:2,kind:'platform',x:0,z:0,ux:1,uz:0,length:1.56,min:0,max:0,score:0,stopId:27})
    const bus={x:1.52,y:0,z:-3.74,yaw:0,stopId:27,kind:'bus',door:1,boardings:0}
    const scooter={kind:'bike',x:2,y:0,z:0,yaw:0}
    const back={...scooter,x:-.02}
    frames(p,45,[],[bus])
    const at=p.x
    assert.ok(at>1&&at<1.1);assert.equal(p.activity,'board')
    const blocked=blockReturn?[scooter,back]:[scooter]
    function step(obstacles){
      const before=p.x
      frames(p,1,obstacles,[bus])
      assert.ok(p.visible&&p.x<=before&&p.x>=0)
      assert.ok(before-p.x<=1.42*dt+.000001,'return must be a walk')
      assert.equal(bus.boardings,0)
    }
    for(let i=0;i<260;i++)step(blocked)
    bus.door=0;bus.stopId=null
    for(let i=0;i<120;i++)step(blocked)
    if(blockReturn)assert.equal(p.x,at)
    for(let i=0;i<120;i++)step([])
    assert.equal(p.x,0)
    assert.equal(p.z,0)
    assert.equal(p.activity,'queue')
    bus.door=1;bus.stopId=27
    frames(p,150,[],[bus])
    assert.equal(bus.boardings,1)
    assert.equal(p.visible,false)
  }
})
test('a late platform passenger returns if a door closes without a parked car',()=>{
  const p=new Resident({id:9,kind:'platform',x:0,z:0,ux:1,uz:0,length:1.56,min:0,max:0,score:0,stopId:31})
  const bus={x:1.52,y:0,z:-3.74,yaw:0,stopId:31,kind:'bus',door:1,boardings:0}
  frames(p,42,[],[bus])
  assert.ok(p.x>.95)
  bus.door=0
  frames(p,130,[],[bus])
  assert.deepEqual([p.x,p.z,p.activity,p.visible,bus.boardings],[0,0,'queue',true,0])
})

for(const kind of ['car','van'])test('reparking a curb '+kind+' preserves bumper clearance for a crossing and a door',t=>{
  const world=new Physics(),lead=new Group(),scene=new Group()
  const x=2.64,player=new Walker(world,x+.1,1.45),life=new StreetLife(scene,[])
  const parked=createParked([{kind,x,z:0,seed:812,yaw:Math.PI/2}])
  scene.add(lead,parked)
  t.after(()=>{life.dispose();parked.dispose();world.dispose()})
  const sync=()=>world.replace(parked.colliders)
  const fleet=new StreetFleet(world,player,lead,scene,[],parked,sync)
  const district={roads:[],paths:[],buildings:[],water:[],parks:[],land:[],coast:[],stops:[],lights:[],crossings:[]}
  life.updateDistrict({x:0,z:0,district,altitude:new Map()});sync()
  fleet.onParking=(seed,car)=>life.parkCurb(seed,car)
  const motor=fleet.board(fleet.nearest())
  assert.ok(motor?.seated&&fleet.exit(motor))
  assert.equal(parked.colliders[0].depth,motor.length)
  assert.equal(world.isClear(0,0,0,.315),false)
  const p=crossing()
  for(let i=0;i<400;i++){
    frames(p,1,life.traffic.parked)
    assert.ok(world.isClear(p.x,p.y,p.z,.315),'crossing clipped a parked '+kind+' at '+p.z)
  }
  assert.equal(p.z,-4.63)
  assert.equal(life.doorFree(0,0,0),false)
  assert.ok(fleet.board(fleet.nearest())?.seated)
  assert.equal(life.doorFree(0,0,0),true)
  frames(p,400,life.traffic.parked)
  assert.ok(p.z>4.62)
})

for(const id of [1,9])test('sidewalk walker '+id+' allows for the full curb van length',()=>{
  const p=new Resident({id,kind:'walk',x:0,z:-10,ux:0,uz:1,length:20,min:0,max:0,score:0})
  const van={kind:'car',x:2.67,y:0,z:p.z+3*Math.sign(Math.cos(p.yaw)),yaw:Math.PI/2,width:1.768,length:4.81}
  for(let i=0;i<300;i++){
    frames(p,1,[van])
    const dx=Math.max(0,Math.abs(van.x-p.x)-van.length/2),dz=Math.max(0,Math.abs(van.z-p.z)-van.width/2)
    assert.ok(Math.hypot(dx,dz)>.315,'sidewalk clipped the van bumper')
  }
})

test('walking parallel to a parked bumper is not a retreat from the safety margin',()=>{
  for(const yaw of [Math.PI/2,-Math.PI/2]){
    const p=crossing()
    const van={kind:'car',x:2.74,y:0,z:0,yaw,width:1.768,length:4.81}
    frames(p,400,[van])
    assert.equal(p.z,-4.63)
    frames(p,400,[{...van,x:2.8}])
    assert.ok(p.z>4.62)
  }
})

test('passing traffic allows for a transverse curb van and keeps the ordinary car fallback',()=>{
  const lane={stops:[],place(){},index:()=>0,samples:[{edge:{road:{oneway:true,width:4}}}]}
  const parked={kind:'car',x:3.315,y:0,z:3,yaw:Math.PI/2}
  const van={...parked,width:1.768,length:4.81}
  const a=new TrafficCar(1,'car',lane,0),b=new TrafficCar(2,'car',lane,0)
  a.parkClearance([parked],1)
  b.parkClearance([van],1)
  assert.equal(a.x,0)
  assert.ok(van.x-van.length/2-b.x-.935>.11,'passing car clipped the van')
})
