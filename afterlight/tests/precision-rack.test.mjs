import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createParked} from '../src/roma/parked.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {wrap} from '../src/sim/walk.ts'
import {Pedals} from '../src/ui/pedals.ts'

await Physics.init()
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}
const dt=1/60,deg=180/Math.PI

// The starting speed is set only at spawn. Travel, yaw and traction are
// measured from the curb saloon, four hubs and the normal two-pedal path.
function turn(steering,kph,wet,sign=1,hold=24,level=1){
  const scene=new Physics(),support=new VehicleSupport(),pedals=new Pedals()
  const drive=new StreetDrive(support,'touring',steering)
  const fleet=createParked([{kind:'car',x:600,y:2,z:230,seed:6601,yaw:0}])
  const car=fleet.take(6601),m=new Motor(scene,'car',600,230,0,car.target)
  try{
    drive.wet=wet;scene.replace([])
    m.seated=true;m.y=2;m.speed=kph/3.6
    support.update(m,deck,dt,car.root)
    let heading=0,rate=0,jerk=0
    const rows=[]
    for(let i=0;i<hold*2+60;i++){
      const right=i<hold?sign*level:i<2*hold?-sign*level:0
      const cmd=pedals.command({right,forward:0,down:(...keys)=>i<hold*2&&keys.includes('ShiftLeft')},m.speed,dt,true)
      const yaw=m.yaw,ay=m.ride?.ay??0,steer=m.steer
      m.step(cmd,dt,deck,undefined,drive)
      support.update(m,deck,dt,car.root);car.sync(m,cmd.brake);support.apply(m,car.root)
      const b=m.ride
      assert.ok(b.sprung&&b.cage&&b.sampleCount===4&&b.wheelCount===4&&b.loads.every(n=>n>0)&&b.gripUse<=1+1e-10)
      heading+=sign*wrap(yaw-m.yaw)*deg
      rows.push({heading,yawRate:-sign*b.r*deg,speed:m.speed*3.6})
      if(i>=hold){
        rate=Math.max(rate,Math.abs(m.steer-steer)*deg/dt)
        jerk=Math.max(jerk,Math.abs(b.ay-ay)/dt)
      }
    }
    const post=rows.slice(hold),entry=rows.slice(0,hold)
    return {entry,extra:Math.max(...post.map(r=>r.heading-entry.at(-1).heading)),
      cross:1+post.findIndex(r=>r.yawRate<=0),end:rows.at(-1),speed:rows[hold*2-1].speed,rate,jerk}
  }finally{fleet.dispose();scene.dispose()}
}

for(const kph of [10,30,50])test('touring '+kph+' km/h keeps the first turn and unwinds a loaded direction change',t=>{
  for(const wet of [0,1]){
    const old=turn(undefined,kph,wet),next=turn('precision',kph,wet)
    t.diagnostic(JSON.stringify({kph,wet,extra:[old.extra,next.extra],ticks:[old.cross,next.cross],
      speed:[old.speed,next.speed],jerk:[old.jerk,next.jerk],wheel:[old.rate,next.rate]}))
    // The wet 50 km/h entrance is grip limited even at full stick.
    const entry={10:[9.298,6.233],30:[9.425,5.144],50:[6.598,3.297]}[kph][wet]
    assert.ok(Math.abs(old.entry.at(-1).heading-entry)<.01&&old.cross>0)
    assert.deepEqual(next.entry,old.entry)
    if(kph===10){assert.deepEqual(next,old);continue}
    const left=turn('precision',kph,wet,-1)
    assert.ok(next.cross>0&&next.cross<old.cross&&next.extra>0&&next.extra<old.extra*.90)
    assert.ok(Math.abs(next.speed-old.speed)<.1&&Math.abs(next.end.heading)<Math.abs(old.end.heading))
    assert.ok(Math.abs(next.end.yawRate)<.05&&Math.abs(left.extra-next.extra)<1e-5&&next.cross===left.cross)
    assert.ok(next.rate<270&&next.jerk<215)
  }
})

test('a short tap or partial trim must not engage the loaded return',()=>{
  for(const kph of [30,50])for(const [hold,level] of [[6,1],[15,.2]]){
    assert.deepEqual(turn('precision',kph,0,1,hold,level),turn(undefined,kph,0,1,hold,level))
  }
})
