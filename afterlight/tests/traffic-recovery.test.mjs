import assert from 'node:assert/strict'
import {test} from 'node:test'
import {contacts} from '../src/life/contacts.ts'
import {curbTarget} from '../src/roma/curb-access.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {Pedals} from '../src/ui/pedals.ts'

await Physics.init()
const dt=1/60
const deck={district:{roads:[{id:1,nodes:[1,2],points:[[600,0],[600,500]],width:15,layer:0}]},
  altitude:new Map([[1,0],[2,0]])}

// In runout54 the bumper stops on the red-light bus while the occupied
// cabin is still compressing. The driver releases power two ticks later.
for(const wet of [0,1])test('traffic recovery survives front rail compression and releases at rest, wet='+wet,t=>{
  const world=new Physics(),driver=new StreetDrive(new VehicleSupport(),'touring')
  t.after(()=>world.dispose())
  const fit=curbTarget({vehicle:{kind:'car',seed:6601,x:600,z:230,yaw:0},color:0,damage:0})
  const m=new Motor(world,'car',fit.x,fit.z,fit.yaw,fit),pedals=new Pedals()
  m.seated=true;m.speed=16.7457;driver.wet=wet
  const bus={kind:'bus',x:m.x,y:0,z:m.z+m.length/2+4.65+.186,yaw:0,speed:0,stoppedFor:'signal'}
  const traffic={cars:[bus],people:[]}
  function step(key=''){
    const cmd=pedals.command({forward:0,right:0,down:(...keys)=>keys.includes(key)},m.speed,dt,true)
    const {x,z}=m
    m.step(cmd,dt,deck,undefined,driver)
    const hit=contacts(traffic,[],{},m,{x,z})
    assert.ok(m.z+m.length/2<=bus.z-4.65-.024)
    assert.ok(m.ride.gripUse<=1+1e-10)
    return hit
  }
  assert.equal(step('ShiftLeft')?.car,bus)
  const anchor=m.z,damage=m.damage
  assert.ok(damage>.8&&damage<1)
  step('ShiftLeft')
  assert.ok(m.ride.cage.loading&&m.ride.u===0&&m.speed>0)
  assert.ok(driver.exchange.recovering,'a stationary bumper is not a stopped cabin')
  step('ShiftLeft')
  let peak=0,stop=0
  for(let i=1;i<=45;i++){
    step()
    peak=Math.min(peak,m.speed)
    if(!stop&&m.speed===0&&m.ride.contact.diagnostics.phase==='free')stop=i
  }
  assert.ok(peak<-.2&&stop>0&&stop<40,'retain a real rebound and stop on the tyres')
  assert.equal(driver.exchange.recovering,false)
  assert.equal(m.speed,0)
  assert.ok(anchor-m.z<.5)
  const rest=m.z
  for(let i=0;i<109;i++)step('BrakeReverse')
  assert.ok(m.speed<-.5&&rest-m.z>.5,'the combined pedal can reverse after settling')
  assert.equal(m.damage,damage)
  assert.equal(bus.speed,0)
  t.diagnostic(JSON.stringify({wet,peak,stop,passive:anchor-rest,powered:rest-m.z}))
})
