import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Pedals} from '../src/ui/pedals.ts'
import {createParked} from '../src/roma/parked.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {wrap} from '../src/sim/walk.ts'

const dt=1/60,deg=180/Math.PI
const pad=(right,key='ShiftLeft')=>({right,forward:0,down:(...keys)=>keys.includes(key)})

test('a touring thumb keeps immediate ordered response, neutral, reverse, key and large-turn authority',()=>{
 const p=new Pedals(true)
 const input=(x,s=14,car=true,key)=>p.command(pad(x,key),s,dt,car).right
 let previous=0
 for(let i=1;i<=100;i++){
  const x=i/100,adjusted=input(x)
  assert.ok(adjusted>previous&&adjusted<=x)
  assert.equal(input(-x),-adjusted)
  if(x<=.06||x>=.74)assert.equal(adjusted,x)
  for(const speed of [-8,0,10/3.6])assert.equal(input(x,speed),x)
  assert.equal(input(x,14,false),x)
  assert.equal(input(x,14,true,'ArrowRight'),x)
  previous=adjusted
 }
 assert.ok(input(.07)>.06&&input(.2)<.16)
 assert.equal(input(0),0)
})

await Physics.init()
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
 altitude:new Map([[1,2],[2,2]])}

// One 400 ms thumb correction and 800 ms of coasting. A reversal crosses
// the centre in zero or twelve ticks before the second 400 ms hold.
function drive(kph,wet,lane,right,cross){
 const world=new Physics(),support=new VehicleSupport(),drive=new StreetDrive(support,'touring')
 const pedals=new Pedals(lane),fleet=createParked([{kind:'car',x:600,y:2,z:230,seed:6601,yaw:0}])
 const car=fleet.take(6601),m=new Motor(world,'car',600,230,0,car.target)
 const end=cross===undefined?24:48+cross
 let heading=0,first=0,ay=0,jerk=0,peak=0
 try{
  world.replace([]);drive.wet=wet
  m.seated=true;m.y=2;m.speed=kph/3.6
  support.update(m,deck,dt,car.root)
  for(let i=0;i<end+48;i++){
   const x=i<24?right:i>=end?0:i<24+cross?right*(1-2*(i-23)/(cross+1)):-right
   const cmd=pedals.command(pad(x,i<end?'ShiftLeft':''),m.speed,dt,true)
   const yaw=m.yaw
   m.step(cmd,dt,deck,undefined,drive)
   support.update(m,deck,dt,car.root);car.sync(m,cmd.brake);support.apply(m,car.root)
   const b=m.ride
   assert.ok(b.sampleCount===4&&b.loads.every(n=>n>0)&&b.gripUse<=1+1e-10)
   heading+=wrap(yaw-m.yaw)*deg
   if(!i)first=heading
   peak=Math.max(peak,heading)
   if(i>=24)jerk=Math.max(jerk,Math.abs(b.ay-ay)/dt)
   ay=b.ay
  }
  return {x:600-m.x,z:m.z-230,heading,first,peak,jerk,speed:m.speed}
 }finally{fleet.dispose();world.dispose()}
}

for(const kph of [10,30,50])test('6601 at '+kph+' km/h keeps full bends and fine steering separate',()=>{
 for(const wet of [0,1]){
  const pair=(axis,cross)=>[false,true].map(on=>drive(kph,wet,on,axis,cross))
  const [base,lane]=pair(8/39)
  if(kph===10)assert.deepEqual(lane,base)
  else {
   assert.ok(lane.first>0&&lane.x>.45*base.x&&lane.x<.7*base.x)
   assert.ok(lane.heading<base.heading*.7&&lane.jerk<base.jerk*.72)
   assert.ok(Math.abs(lane.speed-base.speed)<.01)
  }
  for(const cross of [undefined,0,12]){
   const [a,b]=pair(1,cross)
   if(cross!==12)assert.deepEqual(b,a)
   else {
    assert.ok(Math.abs(a.heading-b.heading)<.03&&Math.abs(a.x-b.x)<.02)
    assert.ok(b.jerk<=a.jerk+.05)
   }
  }
 }
})

test('Pages touring uses fine touch correction by default and keeps the fallback explicit',async()=>{
 const {streetSteering}=await import('../src/gameplay-profile.ts')
 const pick=(query,pages)=>streetSteering(new URLSearchParams(query),pages)
 assert.equal(pick('',true),'lane')
 assert.equal(pick('',false),'classic')
 assert.equal(pick('steering=classic',true),'classic')
 assert.equal(pick('steering=precision',true),'precision')
 assert.equal(pick('steering=lane',false),'lane')
 assert.equal(pick('steering=typo',true),'lane')
})
