import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {separation} from '../src/sim/parking-impact.ts'
import {contacts,turnClips} from '../src/life/contacts.ts'

await Physics.init()
const dt=1/60
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}

function run(obstacle){
  const world=new Physics(),motor=new Motor(world,'car',600,230,0)
  const drive=new StreetDrive(new VehicleSupport(),'rack')
  motor.y=2;motor.speed=-.5;motor.seated=true
  const isCar=obstacle.kind==='car'
  if(!isCar)world.replace([obstacle])
  let minGap=Infinity
  try{
    for(let i=0;i<120;i++){
      const from={x:motor.x,z:motor.z}
      const clear=isCar?(v,yaw,path)=>!turnClips(v,yaw,obstacle,path):undefined
      motor.step({forward:-1,right:-1,stick:true},dt,deck,clear,drive)
      if(isCar)contacts({cars:[obstacle],people:[]},[],{},motor,from)
      minGap=Math.min(minGap,separation({x:motor.x,z:motor.z,yaw:motor.yaw,
        width:motor.width,depth:motor.length},obstacle))
    }
    return {retreat:230-motor.z,yaw:motor.yaw,speed:motor.speed,minGap,damage:motor.damage}
  }finally{world.dispose()}
}

test('rack can begin a short escape arc before a static wall behind',t=>{
  const wall={x:598.9,z:226.5,width:.4,depth:2,height:3,base:0,yaw:0}
  const result=run(wall)
  t.diagnostic(JSON.stringify(result))
  assert.ok(result.minGap>=0,'must not cross wall')
  assert.ok(result.retreat>3&&result.speed< -2,'short safe arc should escape rear wall')
})

test('rack can steer out from a real angled car behind',t=>{
  const car={kind:'car',x:596.85,z:226.55,y:2,yaw:.8,speed:0,
    stoppedFor:'signal',width:1.87,depth:4.5}
  const result=run(car)
  t.diagnostic(JSON.stringify(result))
  assert.ok(result.minGap>.024,'must keep traffic clearance')
  assert.ok(result.retreat>3&&result.speed< -2,'short safe arc should escape rear car')
})
