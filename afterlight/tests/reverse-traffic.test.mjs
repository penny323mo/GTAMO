import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group} from 'three'
import {StreetLife} from '../src/life/street-life.ts'
import {createParked} from '../src/roma/parked.ts'
import {contacts,turnClips} from '../src/life/contacts.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {Motor} from '../src/sim/motor.ts'
import {reverseTurnBlocked} from '../src/sim/reverse-path.ts'
import {Physics} from '../src/sim/physics.ts'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'
import {StreetDrive} from '../src/sim/street-drive.ts'
import {separation} from '../src/sim/parking-impact.ts'

await Physics.init()
const dt=1/60
const deck={district:{roads:[{id:-1,nodes:[1,2],points:[[600,0],[600,1000]],width:150,layer:0}]},
  altitude:new Map([[1,2],[2,2]])}

function reverse(t,mode,{side,gap=0,offset=0,direct=false,axis=-1}){
  const physics=new Physics(),support=new VehicleSupport(),pedals=new Pedals()
  const drive=mode==='stock'?undefined:new StreetDrive(support,mode)
  const fleet=createParked([{kind:'car',x:600,y:2,z:230,seed:6601,yaw:0}])
  const model=fleet.take(6601),m=new Motor(physics,'car',600,230,0,model.target)
  const wall={x:600,z:233.55,width:4,depth:1,height:5,yaw:0}
  const bus={kind:'bus',x:600+side*(m.width/2+1.21+gap),z:230+offset,y:2,yaw:0,speed:0,stoppedFor:'signal'}
  const initial={...bus},life=new StreetLife(new Group(),[])
  life.traffic={cars:[bus],people:[]}
  const clear=direct?(v,yaw)=>!turnClips(v,yaw,bus):life.clearTurn
  try{
    physics.replace([wall])
    m.seated=true;m.speed=50/3.6;m.y=2
    support.update(m,deck,dt,model.root)
    let stop=-1,reverse=-1,start=0,damage=0,minGap=Infinity
    for(let i=0;i<200;i++){
      const key=i<9?'ShiftLeft':'BrakeReverse',right=i<9?0:axis*side
      const cmd=pedals.command({right,forward:0,down:(...keys)=>keys.includes(key)},m.speed,dt)
      const {x,z}=m
      m.step(cmd,dt,deck,clear,drive)
      contacts(life.traffic,[],{},m,{x,z})
      support.update(m,deck,dt,model.root);model.sync(m,cmd.brake);support.apply(m,model.root)
      const a={x:m.x,z:m.z,width:m.width,depth:m.length,yaw:m.yaw}
      assert.ok(separation(a,wall)>0)
      if(drive)assert.ok(m.ride.sampleCount===4&&m.ride.gripUse<=1+1e-10)
      minGap=Math.min(minGap,separation(a,{...bus,width:2.42,depth:9.3}))
      if(stop<0&&m.damage&&m.speed===0){stop=i;damage=m.damage}
      if(reverse<0&&cmd.forward===-1){reverse=i;start=m.z}
      if(reverse>=0&&i===reverse+135)break
    }
    t.diagnostic(JSON.stringify({stop,reverse,damage,minGap,retreat:start-m.z,speed:m.speed,yaw:m.yaw}))
    assert.ok(stop>0&&reverse>=stop+16&&damage>.5)
    assert.deepEqual(bus,initial)
    if(side===0){
      // Reach the brake-held bus directly behind and stay on its near side.
      assert.ok(start-m.z>2&&m.z>bus.z&&minGap>=.024&&minGap<.05)
    }else{
      assert.equal(m.damage,damage)
      assert.ok(start-m.z>4&&m.speed< -2&&minGap>.024)
    }
    return m.yaw
  }finally{life.dispose();fleet.dispose();physics.dispose()}
}

for(const side of [-1,1])for(const gap of [.08,.30])
test('rack backs off the wall with a signal bus alongside, side '+side+' gap '+gap,
  t=>reverse(t,'rack',{side,gap,direct:true}))

for(const mode of ['stock','compliant','rack']){
  test(mode+' clears an offset bus beside the rear corner',t=>{
    reverse(t,mode,{side:1,gap:.30,offset:-5.8})
  })
  test(mode+' retains steering when the nose swings away from an offset bus',t=>{
    const yaw=reverse(t,mode,{side:-1,gap:.08,offset:5.8})
    assert.ok(yaw>.9)
  })
  test(mode+' cannot back through a bus stopped behind',t=>{
    reverse(t,mode,{side:0,offset:-9.7})
  })
}

for(const [speed,x,z] of [[-5.4,-2.2,6],[-.6,-2.4,6]])
test('a front corner that clears the far probe still clips the bus at speed '+speed,()=>{
  const car={kind:'car',width:1.82,length:4.48,x:0,z:0,y:2,yaw:0,speed}
  const bus={kind:'bus',x,z,y:2,yaw:0,speed:0}
  const life=new StreetLife(new Group(),[])
  try{
    life.traffic={cars:[bus],people:[]}
    const angle=.59/(1+.071*Math.abs(speed))
    assert.ok(reverseTurnBlocked(car,life.clearTurn,angle,angle,2.654,0))
    assert.equal(reverseTurnBlocked(car,life.clearTurn,-angle,-angle,2.654,0),false)
  }finally{life.dispose()}
})

test('stock keeps backing out with full opposite lock beside the front edge of a rear bus',t=>{
  reverse(t,'stock',{side:1,gap:.08,offset:-5.8,axis:1})
})
