import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {createParked} from '../src/roma/parked.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {contacts} from '../src/life/contacts.ts'

const dt=1/60,deg=180/Math.PI
const view={district:{roads:[{id:-90,nodes:[1,2],points:[[600,0],[600,1000]],width:340,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}
await Physics.init()
function track(t,mode,kind='stock',solids=[]){
  const physics=new Physics(),support=new VehicleSupport(),drive=new StreetDrive(support,mode)
  physics.replace(solids)
  const fleet=kind==='stock'?undefined:createParked([{kind,x:600,y:2,z:230,yaw:0,seed:76,style:0}])
  const model=fleet?fleet.take(76):createVehicle('car'),root=model.root
  const m=new Motor(physics,'car',600,230,0,model.target)
  m.seated=true;m.y=2
  const wheels=[]
  root.traverse(h=>{
    if(h.name.startsWith('steer.')||h.name.endsWith('-knuckle'))wheels.push({h,rest:h.position.clone()})
  })
  assert.equal(wheels.length,4)
  const foot=new Vector3(),tip=new Vector3(),before=new Vector3()
  const traffic={cars:[],people:[]}
  t.after(()=>{if(fleet)fleet.dispose();else model.dispose();physics.dispose()})
  function step(cmd={},active=true){
    before.set(m.x,m.y,m.z)
    m.step(cmd,dt,view,undefined,active?drive:undefined)
    const hit=contacts(traffic,[],{},m,before)
    support.update(m,view,dt,root)
    if(fleet)model.sync(m);else model.pose(m)
    support.apply(m,root)
    root.updateMatrixWorld(true)
    let gap=0,compression=0,droop=0
    for(const {h,rest} of wheels){
      foot.set(0,-rest.y,0).applyMatrix4(h.matrixWorld)
      gap=Math.max(gap,Math.abs(foot.y-m.y))
      compression=Math.max(compression,h.position.y-rest.y)
      droop=Math.max(droop,rest.y-h.position.y)
    }
    const bumper=tip.set(0,.18,m.length*.47).applyMatrix4(root.matrixWorld).y-m.y
    return {hit,bumper,gap,compression,droop,pitch:root.rotation.x*deg,roll:root.rotation.z*deg,
      impulse:drive.body.normalImpulse,travel:drive.body.travel[0],speed:m.speed,yaw:m.yaw,yawRate:drive.body.r*deg}
  }
  return {drive,m,step,root,wheels,traffic,support}
}
function summary(frames,key='pitch'){
  const angles=frames.map(f=>f[key]),peak=Math.max(...angles),frame=angles.indexOf(peak)
  const tail=angles.slice(frame).filter(v=>Math.abs(v)>.12)
  return {peak,time:frame*dt,settled:(angles.findLastIndex(v=>Math.abs(v)>.15)+1)*dt,
    crossings:tail.filter((v,i)=>i&&v*tail[i-1]<0).length,
    maxStep:Math.max(...angles.slice(1).map((v,i)=>Math.abs(v-angles[i]))),
    drop:.18-Math.min(...frames.map(f=>f.bumper)),gap:Math.max(...frames.map(f=>f.gap)),
    compression:Math.max(...frames.map(f=>f.compression)),droop:Math.max(...frames.map(f=>f.droop))}
}
function hitBus(t,mode,kind,speed=50){
  const {m,traffic,step,drive}=track(t,mode,kind)
  m.speed=speed/3.6
  traffic.cars.push({kind:'bus',x:600,y:2,z:239.13,yaw:0,speed:0})
  let hit
  for(let i=0;i<100;i++){
    const f=step({})
    if(f.hit){hit=f;break}
  }
  assert.ok(hit)
  const frames=[hit,...Array.from({length:90},()=>step({brake:true}))]
  return {...summary(frames),pulse:hit.impulse,wheelError:Math.abs(hit.travel-m.distance),
    base:drive.body.base,stopped:frames.every(f=>f.speed===0)}
}
for(const kind of ['stock','car','van'])test(kind+' transmits the street bus impact to the sprung body, with rolling contact and a damped return',t=>{
  const D=hitBus(t,undefined,kind),E=hitBus(t,'sprung',kind)
  t.diagnostic(JSON.stringify({kind,D,E}))
  assert.ok(E.pulse>10000&&E.peak>D.peak+2&&E.peak>2.35&&E.peak<4.1)
  assert.ok(E.drop>.066&&E.drop<.14&&E.time>.06&&E.time<.24)
  assert.ok(E.maxStep<1.3&&E.settled<1.05&&E.crossings<=2)
  assert.ok(E.stopped&&E.wheelError<1e-7&&E.gap<1e-6)
  assert.ok(E.compression<.05&&E.droop<.13)
})
for(const kmh of [10,30,50])test('matched '+kmh+' km/h dry and wet braking with the same thrust and stopping distance',t=>{
  for(const wet of [0,1]){
    const pair=[]
    for(const mode of [undefined,'sprung']){
      const {m,step,drive}=track(t,mode)
      drive.wet=wet
      let throttle=0
      while(m.speed<kmh/3.6&&throttle<480){step({forward:1});throttle++}
      assert.ok(throttle<480)
      m.speed=kmh/3.6
      const entry=m.distance,frames=[]
      while(m.speed&&frames.length<360)frames.push(step({brake:true}))
      assert.equal(m.speed,0)
      pair.push({...summary(frames),throttle,braking:frames.length,distance:m.distance-entry})
    }
    const [D,E]=pair
    t.diagnostic(JSON.stringify({kmh,wet,D,E}))
    assert.equal(D.throttle,E.throttle)
    assert.equal(D.braking,E.braking)
    assert.equal(D.distance,E.distance)
    assert.ok(E.gap<1e-6&&E.compression<.05&&E.droop<.13)
    if(!wet&&kmh===50)assert.ok(E.peak>D.peak+.6&&E.drop>.06)
  }
})
test('left and right traction feed roll, released steer recentres and the hubs restore for a new owner',t=>{
  for(const sign of [-1,1]){
    const {step,m,wheels,drive,support}=track(t,'sprung')
    m.speed=50/3.6
    const frames=Array.from({length:61},()=>step({right:-sign*.82,forward:.16}))
    const peak=Math.max(...frames.map(f=>sign*f.roll))
    const gap=Math.max(...frames.map(f=>f.gap))
    t.diagnostic(JSON.stringify({sign,peak,gap,lat:drive.body.ay}))
    assert.ok(sign*drive.body.ay>2&&peak>2.1&&peak<6&&gap<1e-6)
    const last=Array.from({length:100},()=>step({brake:true})).at(-1)
    assert.ok(Math.abs(last.roll)<.15)
    step({forward:1,right:sign})
    support.reset(m)
    for(const {h,rest} of wheels){
      assert.ok(h.position.distanceTo(rest)<1e-9)
      assert.ok(Math.abs(h.rotation.x)+Math.abs(h.rotation.z)<1e-9)
    }
  }
})
test('progressive handbrake maintains rear lateral resistance, bounded yaw, wheel lock and release',t=>{
  const pair=[]
  for(const mode of [undefined,'sprung']){
    const {m,step,drive}=track(t,mode)
    m.speed=50/3.6
    let peak=0,usage=0
    const wheel=[]
    for(let i=0;i<170;i++){
      const f=step({right:i<85?-.84:0,handbrake:i>=25&&i<77})
      peak=Math.max(peak,Math.abs(f.yawRate));usage=Math.max(usage,drive.body.gripUse)
      wheel.push(drive.body.travel[2])
    }
    pair.push({peak,usage,lock:wheel[72]-wheel[46],release:Math.abs(wheel[112]-wheel[84]),tail:Math.abs(drive.body.r)})
  }
  const [D,E]=pair
  t.diagnostic(JSON.stringify({D,E}))
  assert.ok(E.peak<D.peak*.80&&E.peak<150&&E.peak>25)
  assert.ok(E.usage<=1+1e-10&&E.lock===0&&E.release>.08&&E.tail<.15)
})
for(const target of ['bus','wall'])test('the '+target+' rejects drive without pumping or holding the nose up; a blocked throttle still lets go into reverse',t=>{
  const solids=target==='wall'?[{x:600,z:235.03,width:60,depth:.4,height:6,yaw:0}]:[]
  const {m,step,traffic}=track(t,'sprung','stock',solids)
  if(target==='bus')traffic.cars.push({kind:'bus',x:600,y:2,z:239.13,yaw:0,speed:0})
  m.speed=22
  let hit
  for(let i=0;i<50;i++){
    const f=step({forward:1})
    if(m.damage>0){hit=f;break}
  }
  assert.ok(hit&&m.limping)
  const lip=m.z
  const held=Array.from({length:150},()=>step({forward:1}))
  assert.ok(m.z-lip<.02)
  const rest=Math.max(...held.slice(-45).map(f=>Math.abs(f.pitch)))
  const drift=Math.abs(held.at(-1).travel-held.at(-45).travel)
  const peak=Math.max(...held.map(f=>f.pitch))
  t.diagnostic(JSON.stringify({target,peak,rest,drift}))
  assert.ok(peak>2&&peak<4.1&&rest<.12&&drift<.002)
  for(let i=0;i<90;i++)step({forward:-1})
  assert.ok(lip-m.z>1.5)
})
for(const kmh of [10,30,50,85])test('dry and wet handbrake slide at '+kmh+' km/h respects tyre loads and regains heading under opposite locks',t=>{
  for(const wet of [0,1]){
    const turns=[]
    for(const sign of [1,-1]){
      const {m,step,drive}=track(t,'sprung')
      drive.wet=wet
      m.speed=kmh/3.6
      let peak=0,slip=0,turn=0,maxRise=0,energy=Infinity
      for(let i=0;i<250;i++){
        const f=step({right:i<85?-.84*sign:0,handbrake:i>=25&&i<77})
        const b=drive.body
        assert.ok(b.gripUse<=1+1e-9)
        assert.ok(f.gap<1e-6&&f.compression<.05&&f.droop<.13)
        const kinetic=.5*1350*(b.u*b.u+b.v*b.v)+.5*2440*b.r*b.r
        maxRise=Math.max(maxRise,kinetic-energy);energy=kinetic
        peak=Math.max(peak,Math.abs(f.yawRate))
        slip=Math.max(slip,Math.abs(b.v))
        if(i>=25)turn+=sign*f.yawRate*dt
      }
      turns.push(turn)
      t.diagnostic(JSON.stringify({wet,kmh,sign,turn,slip,peak,maxRise,tail:drive.body.r*deg}))
      assert.ok(peak<100&&turn>0&&turn<100&&maxRise<1)
      assert.ok(Math.abs(drive.body.r*deg)<6)
    }
    assert.ok(Math.abs(turns[0]-turns[1])<.01)
  }
})
