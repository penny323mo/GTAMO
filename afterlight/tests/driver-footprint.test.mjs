import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {Resident} from '../src/life/traffic.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {curbTarget} from '../src/roma/curb-access.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'

await Physics.init()
const dt=1/60
const hero={x:35,y:0,z:30,yaw:0,speed:0}
const walk={id:701,nodes:[801,802],points:[[0,-15],[0,15]],width:2,kind:'footway',layer:0,foot:'',access:''}
const walls=[-1.05,1.05].map(x=>({x,z:0,width:.12,depth:31,yaw:0}))

function start(t,patch={},obstacles=[],parked=[]){
  const physics=new Physics(),life=new StreetLife(new Group(),[],parked)
  t.after(()=>{life.dispose();physics.dispose()})
  const district={roads:[],paths:[],buildings:[],water:[],parks:[],land:[],coast:[],stops:[],lights:[],crossings:[],...patch}
  life.updateDistrict({x:0,z:0,district,altitude:new Map()},obstacles)
  const board=(kind,x,z,yaw=Math.PI/2)=>{
    const target=curbTarget({vehicle:{kind,x,z,seed:812,yaw},color:0,damage:0})
    const car=new Motor(physics,target.motorKind,x,z,yaw,target)
    assert.ok(car.enter({x:x+Math.cos(yaw)*1.3,y:0,z:z-Math.sin(yaw)*1.3}))
    return car
  }
  return {life,board,physics}
}

for(const [kind,length] of [['van',4.81],['car',4.72]])test('a walking resident leaves room for the controlled '+kind+' bumper',t=>{
  const {life,board}=start(t,{paths:[walk]},walls)
  const p=life.traffic.people[0]
  assert.ok(p&&p.plan.kind==='walk')
  const m=board(kind,2.67,p.z+3*Math.sign(Math.cos(p.yaw)))
  assert.equal(m.length,length)
  let nearest=Infinity
  for(let i=0;i<300;i++){
    life.step(dt,hero,m,m)
    const dx=Math.max(0,Math.abs(m.x-p.x)-length/2),dz=Math.max(0,Math.abs(m.z-p.z)-m.width/2)
    nearest=Math.min(nearest,Math.hypot(dx,dz))
  }
  t.diagnostic('nearest pedestrian centre to rendered bumper: '+nearest)
  assert.ok(nearest>=.315,'inside the pedestrian radius at '+nearest)
})

const zebra={roads:[{...walk,kind:'residential',points:[[-8,0],[0,0],[8,0]],nodes:[811,812,813],width:6.2,oneway:true,lanes:1}],
  crossings:[{id:812,p:[0,0]}]}
for(const kind of ['van','car'])test('both ends of a controlled '+kind+' keep the zebra reserved until the full body clears',t=>{
  const {life,board}=start(t,zebra)
  const p=life.traffic.people.find(p=>p.crossingId===812)
  assert.ok(p)
  const m=board(kind,-3.57,0)
  const origin=p.z
  for(const x of [-3.57,3.82]){
    m.x=x
    for(let i=0;i<45;i++)life.step(dt,hero,m,m)
    assert.equal(p.activity,'wait','stopped too close at x = '+x)
    assert.equal(p.z,origin)
  }
  m.x=4.02
  for(let i=0;i<360;i++)life.step(dt,hero,m,m)
  assert.equal(origin,4.63)
  assert.equal(p.z,-4.63)
  assert.equal(p.activity,'wait')
})

for(const kind of ['van','car'])test('a moving '+kind+' stops clear of residents and of another full-size parked vehicle',t=>{
  const {life,board}=start(t,{paths:[walk]},walls)
  const p=life.traffic.people[0]
  const m=board(kind,2,p.z)
  m.speed=12;m.distance=16
  life.step(dt,hero,m,{x:-10,z:m.z})
  assert.equal(m.speed,0)
  assert.equal(m.damage,0)
  assert.ok(Math.abs(p.x-m.x-(m.length/2+.315+.032))<1e-6,'short pedestrian sweep '+(p.x-m.x))

  const parked=board(kind,0,30)
  parked.seated=false
  life.parkCurb(812,parked)
  m.x=2;m.z=30;m.speed=12;m.distance=16
  life.step(dt,hero,m,{x:-10,z:30})
  assert.equal(m.speed,0)
  assert.ok(Math.abs(-m.x-m.length-.032)<1e-6,'did not account for both bumpers')
  assert.ok(m.damage>0&&life.stats.impacts===1)
  const from={x:m.x,z:m.z}
  m.x-=1;m.speed=-3
  life.step(dt,hero,m,from)
  assert.equal(m.x,from.x-1)
  assert.equal(m.speed,-3)
})

test('a walker cannot enter the end of a reparked van',t=>{
  const {life,board}=start(t)
  const m=board('van',0,0)
  m.seated=false
  life.parkCurb(812,m)
  const walker={...hero,x:1,z:0,speed:5}
  life.step(dt,walker,undefined,{x:-5,z:0})
  assert.equal(walker.speed,0)
  assert.ok(Math.abs(-walker.x-m.length/2-.315-.032)<1e-6)
})

test('short stock and fallback rigs retain the original contact margins on both axes',t=>{
  const {life,physics}=start(t)
  for(const [kind,half,side] of [['car',2.25,.935],['bike',1.04,.43],['bus',4.65,1.21]]){
    for(const yaw of [0,Math.PI/2]){
      const m=new Motor(physics,kind,0,0,yaw)
      life.parkCurb(812,m)
      const walker={...hero,x:0,z:1,speed:5}
      life.step(dt,walker,undefined,{x:0,z:-7})
      assert.ok(Math.abs(-walker.z-(yaw?side:half)-.315-.032)<1e-6,kind+' '+yaw)
    }
  }
})

test('approaching traffic leaves room for the actual bumper of a stationary driver',t=>{
  const road={...walk,id:82,kind:'residential',foot:'no',points:[[-75,0],[75,0]],width:6.2,oneway:true,lanes:1}
  const {life,board}=start(t,{roads:[road]})
  const car=life.traffic.cars[0]
  const m=board('van',car.x+14,car.z)
  for(let i=0;i<480;i++)life.step(dt,hero,m,m)
  const half=car.kind==='car'?2.25:1.04
  assert.equal(car.stoppedFor,'player')
  assert.ok(m.x-car.x-half-m.length/2>=.83,'short following gap '+(m.x-car.x-half-m.length/2))
  const stopped=car.x
  m.y=5.2
  for(let i=0;i<180;i++)life.step(dt,hero,m,m)
  assert.ok(car.x>stopped+2)
})

test('a controlled van pointing away can still cover the far kerb with its rear',t=>{
  const {life,board}=start(t,zebra)
  const p=life.traffic.people.find(p=>p.crossingId===812)
  const m=board('van',0,-5,Math.PI)
  for(let i=0;i<360;i++)life.step(dt,hero,m,m)
  assert.equal(p.z,4.63)
  m.z=-7.5
  for(let i=0;i<360;i++)life.step(dt,hero,m,m)
  assert.equal(p.z,-4.63)
})

test('a van reaching a zebra after a pedestrian starts cannot absorb the pedestrian through its bumper',t=>{
  const {life,board}=start(t,zebra)
  const p=life.traffic.people.find(p=>p.crossingId===812)
  const m=board('van',8,-1)
  for(let i=0;i<64;i++)life.step(dt,hero,m,m)
  assert.equal(p.activity,'cross')
  assert.ok(p.z>2&&p.z<3)
  m.x=2.67
  for(let i=0;i<360;i++){
    life.step(dt,hero,m,m)
    const delta=Math.max(0,Math.abs(m.z-p.z)-m.width/2)
    assert.ok(Math.hypot(m.x-m.length/2,delta)>.315,'pedestrian walked through a stopped van')
  }
  assert.equal(p.z,4.63)
  m.x=8
  for(let i=0;i<1300&&p.z> -4.63;i++)life.step(dt,hero,m,m)
  assert.equal(p.z,-4.63)
})

test('the passenger at an open door also waits for the controlled van to move',t=>{
  const {board}=start(t)
  const p=new Resident({id:9,kind:'platform',x:0,z:0,ux:1,uz:0,length:1.56,min:0,max:0,score:0,stopId:31})
  const bus={x:1.52,y:0,z:-3.74,yaw:0,stopId:31,kind:'bus',door:1,boardings:0}
  const rider=Object.assign(board('van',2.92,2.67,0),{driving:true})
  for(let i=0;i<180;i++)p.advance(dt,i*dt,rider,[bus],[p],[])
  assert.equal(p.x,0)
  assert.equal(bus.boardings,0)
  rider.z=2.9
  for(let i=0;i<180;i++)p.advance(dt,3+i*dt,rider,[bus],[p],[])
  assert.equal(bus.boardings,1)
})
