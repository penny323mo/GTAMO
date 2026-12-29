import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createParked} from '../src/roma/parked.ts'
import {contacts} from '../src/life/contacts.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {separation} from '../src/sim/parking-impact.ts'
import {wrap} from '../src/sim/walk.ts'

await Physics.init()
const dt=1/60,deg=180/Math.PI
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}

// Run the actual curb car and its fitted hubs, suspension, four deck queries,
// two pedals, Rapier sweep and wheel animation. No speed servo or pose resets.
function run(mode,kph,ticks,command,{wet=0,boxes=[],traffic=[],damage=0}={}){
  const physics=new Physics(),support=new VehicleSupport(),drive=new StreetDrive(support,mode),pedals=new Pedals()
  const fleet=createParked([{kind:'car',x:600,y:2,z:230,seed:6601,yaw:0}])
  const model=fleet.take(6601),m=new Motor(physics,'car',600,230,0,model.target)
  try{
    drive.wet=wet
    physics.replace(boxes)
    m.seated=true;m.speed=kph/3.6;m.y=2;m.damage=damage
    support.update(m,deck,dt,model.root)
    const rows=[]
    let heading=0
    for(let i=0;i<ticks;i++){
      const {right=0,key=''}=command(i),yaw=m.yaw
      const cmd=pedals.command({right,forward:0,down:(...keys)=>keys.includes(key)},m.speed,dt)
      const {x,z}=m
      m.step(cmd,dt,deck,undefined,drive)
      if(traffic.length)contacts({cars:traffic,people:[]},[],{},m,{x,z})
      support.update(m,deck,dt,model.root);model.sync(m,cmd.brake);support.apply(m,model.root)
      const b=m.ride
      heading+=wrap(yaw-m.yaw)*deg
      assert.ok(b.cage&&b.sprung&&b.sampleCount===4&&b.wheelCount===4)
      assert.ok(b.gripUse<=1+1e-10&&b.loads.every(n=>n>0))
      const gap=Math.min(...boxes.map(box=>separation({x:m.x,z:m.z,yaw:m.yaw,width:m.width,depth:m.length},box)))
      rows.push({heading,x:600-m.x,z:m.z-230,speed:m.speed,rate:-b.r*deg,side:-b.v,steer:-m.steer*deg,
        ay:-b.ay,grip:b.gripUse,angles:[...b.angles],travel:[...b.travel],loads:[...b.loads],damage:m.damage,
        stroke:b.cage.stroke,gap,reverse:cmd.forward===-1})
    }
    return rows
  }finally{fleet.dispose();physics.dispose()}
}

const peak=(rows,f)=>Math.max(...rows.map(r=>Math.abs(f(r))))
for(const kph of [10,30,50])test('6601 '+kph+' km/h, 250 ms correction preserves speed and reduces the steering kick',t=>{
  const pulse=i=>({right:i<15?.2:0})
  const measure=mode=>{
    const a=run(mode,kph,60,pulse),end=a[32]
    assert.ok(a.at(-1).steer===0)
    return {held:a[14].heading,heading:end.heading,x:end.x,speed:end.speed,peakAy:peak(a,r=>r.ay),side:peak(a,r=>r.side)}
  }
  const cage=measure('cage'),rack=measure('rack')
  t.diagnostic(JSON.stringify({kph,cage,rack}))
  assert.ok(rack.heading>=.29&&rack.heading<cage.heading*.82)
  assert.ok(rack.held>.12&&rack.x>0&&rack.x<cage.x*.82)
  assert.ok(rack.peakAy<cage.peakAy*.86&&rack.speed>=cage.speed-.005)
})

for(const kph of [30,50])test('6601 '+kph+' km/h countersteer changes yaw sooner with less overshoot in both directions',t=>{
  const measure=(mode,sign)=>{
    const a=run(mode,kph,96,i=>({right:i<30?sign:i<60?-sign:0})),start=a[29],tail=a.slice(30)
    assert.ok(sign*start.heading>7&&sign*a[59].rate< -16)
    return {angle:sign*start.heading,overshoot:Math.max(...tail.map(r=>sign*(r.heading-start.heading))),
      cross:tail.findIndex(r=>sign*r.rate<=0),peak:peak(a,r=>r.rate),x:sign*a.at(-1).x,
      end:a.at(-1).heading,rate:a.at(-1).rate,speed:a.at(-1).speed}
  }
  const cage=measure('cage',1),rack=measure('rack',1),other=measure('rack',-1)
  t.diagnostic(JSON.stringify({kph,cage,rack,other}))
  assert.ok(rack.cross>0&&rack.cross<cage.cross&&rack.overshoot<cage.overshoot*.72)
  assert.ok(Math.abs(rack.end)<Math.abs(cage.end)&&Math.abs(rack.rate)<.1&&rack.speed>=cage.speed-.03)
  assert.ok(Math.abs(rack.end+other.end)<1e-7&&Math.abs(rack.x-other.x)<.0001)
})

for(const right of [-1,1])test('full lock after a front impact beside a wall clears the bay on BrakeReverse, sign '+right,t=>{
  const boxes=[{x:601.415,z:230,width:1,depth:7,height:5,yaw:0},
    {x:600,z:233.55,width:4,depth:1,height:5,yaw:0}]
  const measure=mode=>{
    const rows=run(mode,50,170,i=>i<10?{key:'ShiftLeft'}:{right,key:'BrakeReverse'},{boxes})
    const stop=rows.findIndex(r=>r.damage&&r.speed===0),back=rows.findIndex(r=>r.reverse),end=rows.at(-1)
    assert.ok(stop>0&&back>=stop+16&&rows[stop].damage>.5&&rows[stop].stroke>.1)
    assert.equal(end.damage,rows[stop].damage)
    assert.ok(rows.every(r=>r.gap>=-.0001))
    if(mode==='rack'){
      assert.ok(rows.every(r=>r.gap>.01))
      assert.ok(Math.abs(rows[back-1].steer)>30)
      for(let i=back;i<back+8;i++)assert.ok(Math.abs(rows[i].steer-rows[i-1].steer)<6)
      assert.ok(Math.abs(rows[back+6].steer)<1)
    }
    return {back,damage:end.damage,z:rows[back].z-end.z,speed:end.speed,minGap:Math.min(...rows.map(r=>r.gap))}
  }
  const cage=measure('cage'),rack=measure('rack')
  t.diagnostic(JSON.stringify({right,cage,rack}))
  assert.equal(rack.back,cage.back);assert.equal(rack.damage,cage.damage)
  assert.ok(rack.z>3&&rack.z>cage.z*3&&rack.speed< -2)
})

test('50.4 km/h thumb corrections, half lock and a full bend remain distinct with real four-wheel support',t=>{
  const angles=[]
  for(const right of [.05,.2,.5,1]){
    const a=run('rack',50.4,60,i=>({right:i<15?right:0}))
    angles.push(a[32].heading)
    assert.ok(a[32].steer===0&&Math.abs(a.at(-1).rate)<.05)
    if(right===.05){
      assert.ok(a.every(r=>r.heading===0&&r.x===0))
      continue
    }
    // Independently integrate the measured moment response and lateral
    // force in the rotating vehicle frame. There is no steering yaw warp.
    for(let i=1;i<a.length;i++){
      const r=a[i],last=a[i-1]
      assert.ok(Math.abs(r.heading-last.heading-r.rate*dt)<1e-8)
      assert.ok(Math.abs(r.side-last.side-(r.ay-last.rate*last.speed/deg)*dt)<1e-8)
    }
    assert.ok(a[14].angles[0]<a[14].angles[1]&&a[14].angles[1]<0)
    assert.ok(a[14].travel[0]<a[14].travel[1]&&a[14].travel[2]<a[14].travel[3])
    assert.ok(a[14].loads[0]<a[14].loads[1]&&a[14].loads[2]<a[14].loads[3])
  }
  t.diagnostic(JSON.stringify({angles}))
  assert.ok(angles[1]>=.3&&angles[1]<=2&&angles[2]>2&&angles[2]<5&&angles[3]>5&&angles[3]<10)
})

test('a quick digital flick at street speed has less yaw and lateral displacement without slowing down',t=>{
  for(const kph of [30,50,80]){
    const pulse=i=>({right:i<6?1:0,key:i<6?'KeyD':''})
    const cage=run('cage',kph,51,pulse),rack=run('rack',kph,51,pulse)
    const end=rack.at(-1),old=cage.at(-1)
    t.diagnostic(JSON.stringify({kph,old:old.heading,heading:end.heading,x:end.x,speed:end.speed}))
    assert.ok(end.heading>.25&&end.heading<old.heading&&end.x>0&&end.x<old.x)
    assert.ok(end.speed>=old.speed-.005&&Math.abs(end.rate)<.05&&end.steer===0)
  }
})

test('parking lock, time to lock and the reverse turning circle match cage in open space',t=>{
  for(const key of ['BrakeReverse','ShiftLeft']){
    const pulse=i=>({right:1,key:i<20?'Space':key})
    const ticks=key==='ShiftLeft'?53:104
    const cage=run('cage',0,ticks,pulse),rack=run('rack',0,ticks,pulse)
    t.diagnostic(JSON.stringify({key,heading:rack.at(-1).heading,speed:rack.at(-1).speed}))
    assert.ok(rack[18].steer>33&&rack[18].heading===0)
    assert.deepEqual(rack,cage)
    assert.ok(Math.abs(rack.at(-1).heading)>8)
  }
})

for(const wet of [0,1])test('powered S bend and release remain controllable, wet='+wet,t=>{
  const cmd=i=>i<180?{right:.85*Math.sin(i*Math.PI/45),key:'ShiftLeft'}:{}
  const cage=run('cage',50,240,cmd,{wet}),rack=run('rack',50,240,cmd,{wet})
  const settle=a=>Math.abs(a.at(-1).heading-a[179].heading)
  t.diagnostic(JSON.stringify({wet,cage:settle(cage),rack:settle(rack),peakRate:peak(rack,r=>r.rate),
    peakAy:peak(rack,r=>r.ay),speed:rack.at(-1).speed}))
  assert.ok(Math.max(...rack.map(r=>r.rate))>5&&Math.min(...rack.map(r=>r.rate))< -5)
  assert.ok(settle(rack)<settle(cage)*.5&&Math.abs(rack.at(-1).rate)<.15)
  assert.ok(peak(rack,r=>r.side)<=peak(cage,r=>r.side)+.005)
  assert.ok(rack.at(-1).speed>=cage.at(-1).speed-.005)
})

test('straight launch, dry/wet stops and stopped hold before reverse leave the powertrain untouched',t=>{
  const gas=()=>({key:'ShiftLeft'})
  const stock=run('cage',0,185,gas),rack=run('rack',0,185,gas)
  assert.deepEqual(rack,stock);assert.ok(rack.at(-1).speed>17)
  const distances=[]
  for(const wet of [0,1]){
    const back=()=>({key:'BrakeReverse'})
    const a=run('rack',50,230,back,{wet})
    assert.deepEqual(a,run('cage',50,230,back,{wet}))
    const stop=a.findIndex(r=>r.speed===0),reverse=a.findIndex(r=>r.reverse)
    distances.push(a[stop].z)
    assert.ok(stop>0&&reverse-stop>=16&&a[reverse].speed<0)
  }
  t.diagnostic(JSON.stringify({distances}))
  assert.ok(distances[0]>9&&distances[0]<11&&distances[1]>17&&distances[1]<19)
})

test('the constrained reverse arc still hits a rear wall and does not bypass write-off or damage limits',t=>{
  const boxes=[{x:601.415,z:230,width:1,depth:20,height:5,yaw:0},
    {x:600,z:233.55,width:4,depth:1,height:5,yaw:0},{x:600,z:225,width:6,depth:1,height:5,yaw:0}]
  const a=run('rack',80,260,i=>i<8?{key:'ShiftLeft'}:{right:1,key:'BrakeReverse'},{boxes})
  const reverse=a.findIndex(r=>r.reverse),tail=a.slice(reverse),end=a.at(-1)
  t.diagnostic(JSON.stringify({reverse,z:end.z,speed:end.speed,minimum:Math.min(...a.map(r=>r.gap))}))
  assert.ok(reverse>16&&a[reverse].damage===1&&tail.every(r=>r.damage===1&&r.speed>=-2.5))
  assert.ok(a.every(r=>r.gap>=0)&&end.z< -2&&end.z>=-2.14&&Math.abs(end.speed)<.1)
})

test('10 km/h partial countersteer cuts the final offset while full parking lock stays available',t=>{
  const drive=i=>({right:i<30?.5:i<60?-.5:0})
  const cage=run('cage',10,96,drive),rack=run('rack',10,96,drive)
  t.diagnostic(JSON.stringify({cage:cage.at(-1).heading,rack:rack.at(-1).heading}))
  assert.ok(rack[29].heading>3&&rack[34].rate<0)
  assert.ok(Math.abs(rack.at(-1).heading)<Math.abs(cage.at(-1).heading)*.7)
  assert.ok(rack.at(-1).speed>=cage.at(-1).speed-.005)
})

test('a 2 mm side gap on either side still permits a swept reverse after rebound',t=>{
  for(const side of [-1,1])for(const right of [-1,1]){
    const boxes=[{x:600+side*1.399,z:230,width:1,depth:7,height:5,yaw:0},
      {x:600,z:233.55,width:4,depth:1,height:5,yaw:0}]
    const a=run('rack',50,170,i=>i<9?{key:'ShiftLeft'}:{right,key:'BrakeReverse'},{boxes})
    const reverse=a.findIndex(r=>r.reverse),gap=Math.min(...a.map(r=>r.gap))
    assert.ok(gap>=0&&reverse>16&&a[reverse].z-a.at(-1).z>4)
    t.diagnostic(JSON.stringify({side,right,reverse,gap,z:a.at(-1).z}))
  }
})

test('a red-light bus remains in place while the original pedal backs a live write-off away',t=>{
  const bus={kind:'bus',x:600,z:237.85,y:2,yaw:0,speed:0,stoppedFor:'signal'}
  const a=run('rack',80,180,i=>({key:i<10?'ShiftLeft':i<145?'BrakeReverse':''}),{traffic:[bus]})
  const stop=a.findIndex(r=>r.damage===1&&r.speed===0),reverse=a.findIndex(r=>r.reverse)
  assert.ok(stop>0&&reverse>=stop+16&&a[stop].stroke>.2)
  assert.ok(a[stop].z-a.at(-1).z>2&&a.at(-1).speed===0&&a.at(-1).damage===1)
  assert.ok(a.every(r=>r.speed>=-2.5&&r.z+2.36<3.2))
  assert.ok(bus.speed===0&&bus.z===237.85)
  const wreck=run('rack',0,85,i=>({key:i<35?'ShiftLeft':'BrakeReverse'}),{damage:1})
  assert.ok(wreck.every(r=>r.speed===0&&r.z===0&&r.damage===1))
  t.diagnostic(JSON.stringify({stop,reverse,retreat:a[stop].z-a.at(-1).z}))
})

// Swipe through the centre while the other thumb stays on the gas.
// Opposite input must unload the turn, without taking away the first bend.
for(const [kph,held,free,opposed,minSpeed] of [
  [10,9.2,5.2,3.6,7.2],[30,7.2,2.4,1.45,13],[50,4.7,1.6,.95,18.5]
])test('powered release and countersteer stay inside the old bend at '+kph+' km/h',t=>{
  for(const sign of [-1,1]){
    const gas='ShiftLeft'
    const off=run('rack',kph,74,i=>({right:i<24?sign:0,key:gas}))
    const back=run('rack',kph,104,i=>({right:sign*(i<24?1:i<27?[.45,0,-.45][i-24]:i<51?-1:0),key:i<51?gas:''}))
    const extra=(rows,start)=>Math.max(...rows.slice(start).map(r=>sign*(r.heading-rows[start-1].heading)))
    const release=extra(off,24),counter=extra(back,26)
    t.diagnostic(JSON.stringify({kph,sign,release,counter,held:sign*back[23].heading,speed:back[50].speed}))
    assert.ok(sign*back[23].heading>=held&&back[50].speed>=minSpeed)
    assert.ok(sign*back[50].rate< -12&&Math.abs(off.at(-1).rate)<.1)
    assert.ok(release>0&&release<free&&counter>0&&counter<opposed)
  }
})

test('rubbing the edge of the pad dead zone cannot drop rear recovery in one tick',()=>{
 for(const speed of [10,30,50])for(const sign of [-1,1]){
  const yaw=right=>run('rack',speed,25,i=>({right:sign*(i<24?1:right),key:'ShiftLeft'})).at(-1).rate
  assert.ok(Math.abs(yaw(.059)-yaw(.061))<.05,'discontinuous rear torque at '+speed)
 }
})
