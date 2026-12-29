import assert from 'node:assert/strict'
import {test} from 'node:test'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {createParked} from '../src/roma/parked.ts'
import {Motor} from '../src/sim/motor.ts'
import {separation} from '../src/sim/parking-impact.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Pedals} from '../src/ui/pedals.ts'

await Physics.init()
const dt=1/60,gas='ShiftLeft',brake='BrakeReverse'
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[-500,0],[500,0]],width:440,layer:0}]},
  altitude:new Map([[1,0],[2,0]])}
const bays=romaParking(romaCurb).filter(p=>p.seed===6601||p.seed===6602)

function drive(mode,keys,ticks,{kph=0,parked=false,wet=0,extra=[],offsetX=0}={}){
  const world=new Physics(),support=new VehicleSupport(),driver=new StreetDrive(support,mode),pedals=new Pedals()
  const flat=[...bays,...extra].map(p=>({...p,x:p.x+offsetX}))
  const fleet=createParked(parked?flat:[{...bays[0],x:250,z:0,yaw:0}])
  const model=fleet.take(6601),p=model.target,m=new Motor(world,'car',p.x,p.z,p.yaw,p)
  try{
    world.replace(fleet.colliders,new Set(fleet.colliders))
    m.seated=true;m.speed=kph/3.6;driver.wet=wet
    support.update(m,deck,dt,model.root)
    const rows=[]
    for(let i=0;i<ticks;i++){
      const {key='',right=0,forward=0,handbrake=false}=keys(i)
      const cmd=pedals.command({right,forward,down:(...codes)=>codes.includes(key)},m.speed,dt)
      if(handbrake)cmd.handbrake=true
      m.step(cmd,dt,deck,undefined,driver)
      const pose=support.update(m,deck,dt,model.root)
      model.sync(m,cmd.brake);support.apply(m,model.root)
      const b=m.ride
      assert.ok(b.cage&&b.wheelCount===4&&b.sampleCount===4&&b.gripUse<=1+1e-10,
        JSON.stringify({frame:i+1655,cage:!!b.cage,wheels:b.wheelCount,samples:b.sampleCount,grip:b.gripUse}))
      if(parked)assert.ok(separation({x:m.x,z:m.z,yaw:m.yaw,width:m.width,depth:m.length},fleet.colliders[1])>=0)
      rows.push({speed:m.speed,z:m.z,x:m.x,yaw:m.yaw,steer:m.steer,ax:b.ax,rate:b.r,pitch:pose.pitch,roll:pose.roll,
        damage:m.damage,impulse:b.normalImpulse,seed:driver.exchange.last.seed,closing:driver.exchange.last.closing,reverse:cmd.forward===-1})
    }
    return rows
  }finally{fleet.dispose();world.dispose()}
}

// roadWarm50 touch events. The thumb moves on a 128 CSS pixel pad. Event
// timestamps refer to the last rendered frame, before the next 60 Hz step.
const turns=[[1656,50.16364669799805],[1761,50.59805679321289],[1767,51.39152908325195],
  [1769,52.86448287963867],[1773,54.488868713378906],[1777,55.361942291259766],
  [1781,56.06644821166992],[1787,56.81816101074219],[1789,57.8392333984375]]
function leave(i){
  const frame=i+1654
  const x=turns.findLast(([at])=>at<=frame)?.[1]??94
  const power=frame>=1659&&frame<1717||frame>=1725&&frame<1765||frame>=1771&&frame<1785
  return {key:power?gas:'',right:(x-94)/(128*.345)}
}
test('B1 clears the van under power, then lifting for six ticks coasts instead of applying the service brake',t=>{
  const run=mode=>drive(mode,leave,1791-1654,{parked:true})
  const before=run('rack'),after=run('inertia'),hit=before.findIndex(r=>r.damage>0)
  assert.equal(hit+1655,1700)
  assert.ok(Math.abs(before[hit].closing-3.026)<.001)
  const lift=1785-1655
  assert.deepEqual(after.slice(0,lift+1),before.slice(0,lift+1))
  const stats=rows=>({loss:(rows[lift].speed-rows.at(-1).speed)*3.6,
    jerk:Math.abs(rows[lift+1].speed-2*rows[lift].speed+rows[lift-1].speed)/(dt*dt),
    damage:rows.at(-1).damage})
  const a=stats(before),b=stats(after)
  t.diagnostic(JSON.stringify({rack:a,inertia:b}))
  assert.equal(a.damage,b.damage)
  assert.ok(after.slice(lift).every(r=>!r.impulse))
  assert.ok(a.loss>2.5&&b.loss>0&&b.loss<1,'free lift deceleration must be distinct from braking')
  assert.ok(b.jerk<a.jerk*.65)
})

test('after clearing the van only a deliberate brake gives a sustained nose dive',t=>{
  // Extend the six recorded ticks at rest on the pedal with a controlled
  // half-second release or brake. Both start from the same corner exit.
  const run=(mode,key)=>drive(mode,i=>i+1654<1791?leave(i):{key},1791-1654+30,{parked:true})
  const coast=run('inertia',''),stop=run('inertia',brake),prior=run('rack','')
  const dive=rows=>Math.max(...rows.slice(-30).map(r=>r.pitch))*180/Math.PI
  t.diagnostic(JSON.stringify({rackLift:dive(prior),inertiaLift:dive(coast),inertiaBrake:dive(stop)}))
  assert.ok(dive(coast)<1&&dive(prior)>2&&dive(stop)>2)
  assert.ok(coast.at(-1).speed>3&&stop.at(-1).speed===0)
})

test('taking the foot off during impact still arrests the car and preserves held reverse and release',t=>{
  function input(i){
    const frame=i+1654
    if(frame<1717)return leave(i)
    return {key:frame>=1800&&frame<1900?brake:''}
  }
  const run=mode=>drive(mode,input,300,{parked:true})
  const rows=run('inertia')
  assert.deepEqual(rows,run('rack'))
  const hit=rows.findIndex(r=>r.damage>0),stop=rows.findIndex((r,i)=>i>hit&&r.speed===0)
  const reverse=rows.findIndex(r=>r.reverse)
  assert.ok(hit>0&&stop>hit&&stop+1655<1800)
  assert.ok(reverse+1655>=1817&&rows[reverse+50].speed< -1)
  assert.equal(rows.at(-1).speed,0)
  assert.equal(rows.at(-1).damage,rows[hit].damage)
  t.diagnostic(JSON.stringify({stop:stop+1655,reverse:reverse+1655,damage:rows[hit].damage}))
})

for(const kph of [10,30,50])test(kph+' km/h throttle, cold turn, lift and dry/wet emergency stops retain rack response',t=>{
  const report={kph}
  for(const wet of [0,1]){
    const same=(keys,ticks)=>{
      const run=mode=>drive(mode,keys,ticks,{kph,wet})
      const a=run('rack'),b=run('inertia')
      assert.deepEqual(b,a)
      return b
    }
    const correction=same(i=>({right:i<15?.2:0}),60)
    const power=same(i=>({key:i<24?gas:''}),60)
    const stop=same(()=>({key:brake}),210)
    const rest=stop.findIndex(r=>r.speed===0),reverse=stop.findIndex(r=>r.reverse)
    assert.ok(rest>0&&reverse>=rest+16&&stop[reverse].speed<0)
    assert.ok(power[23].speed>kph/3.6&&power.at(-1).speed<power[23].speed)
    assert.ok(correction[14].yaw<0&&correction.at(-1).steer===0)
    assert.ok(-stop[0].ax>4*Math.abs(power[24].ax))
    report[wet?'wet':'dry']={steer:correction[14].steer,heading:correction[32].yaw,
      power:power[23].speed*3.6,coast:power[24].ax,brake:stop[0].ax,distance:stop[rest].z,
      hold:reverse-rest,pitch:Math.max(...stop.slice(0,reverse).map(r=>r.pitch))}
  }
  assert.ok(report.wet.distance>report.dry.distance)
  t.diagnostic(JSON.stringify(report))
})

test('cold full-lock departure and straight top speed stay unchanged',t=>{
  for(const right of [1,0]){
    const run=mode=>drive(mode,()=>({key:gas,right}),right?60:500)
    const rows=run('inertia'),end=rows.at(-1)
    assert.deepEqual(rows,run('rack'))
    if(right)assert.ok(end.yaw<-.1&&end.steer<0)
    else assert.ok(end.speed>25)
    t.diagnostic(JSON.stringify({right,speed:end.speed*3.6,heading:end.yaw,roll:end.roll}))
  }
})

test('powering through clear of the van before the damage timer expires restores normal coast',()=>{
  // Same bay and strike. Continue driving straight from contact until the
  // chassis has advanced over half a wheelbase, then lift the accelerator.
  const lift=1725-1655
  const run=(mode,axis=0)=>drive(mode,i=>{
    const f=i+1654
    return f<1700?leave(i):f<1725?{key:gas}:{forward:f<1727?axis:0}
  },lift+46,{parked:true})
  const coast=run('inertia'),previous=run('rack')
  assert.ok(previous[lift+1].ax< -6)
  assert.ok(coast[lift+1].ax> -1&&coast[lift+1].ax<0)
  assert.ok(coast.at(-1).speed>5&&previous.at(-1).speed===0)
  for(const axis of [-.03,.03])assert.deepEqual(run('inertia',axis),coast)
})

test('a one-pixel pad drift cannot take over the accelerator or cancel a post-impact stop',()=>{
  const run=forward=>drive('inertia',i=>i+1654<1717?leave(i):{forward},155,{parked:true})
  const rest=run(0)
  assert.equal(rest.at(-1).speed,0)
  for(const drift of [-.03,.03])assert.deepEqual(run(drift),rest)
})

test('a second strike followed by a closing gap is not an escape, even across free ticks',()=>{
  // Closed course: preserve every relative pose and steering input. These
  // synthetic coordinates at Roma itself would put car 3 inside the school.
  // Move the whole convoy outside the real sidewalk and its 105 mm drop.
  const second={...bays.find(b=>b.seed===6602),seed:6603,x:46.4,z:10.76,yaw:.57654}
  const rows=drive('inertia',i=>i+1654<1700?leave(i):{key:i+1654<1850?gas:''},1880-1654,
    {parked:true,extra:[second],offsetX:200})
  assert.equal(rows.findIndex(r=>r.seed===6603&&r.impulse>200)+1655,1801)
  assert.ok(rows[1851-1655].ax< -6)
  assert.equal(rows.at(-1).speed,0)
})

test('handbrake plus gas does not count as a clean exit from a collision',()=>{
  const run=mode=>drive(mode,i=>i+1654<1700?leave(i):i+1654<1734?{key:gas,handbrake:true}:{},156,{parked:true})
  assert.deepEqual(run('inertia'),run('rack'))
})
