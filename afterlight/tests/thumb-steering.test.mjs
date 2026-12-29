import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {Controls} from '../src/ui/input.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {wrap} from '../src/sim/walk.ts'

await Physics.init()
const deg=180/Math.PI
function ride(t,{v=14,kind='car',hz=60}={}){
  const world=new Physics(),motor=new Motor(world,kind,0,0,0)
  t.after(()=>world.dispose())
  motor.seated=true;motor.speed=v
  const pad={right:0,forward:0,held:new Set(),pressed:new Set(),down:Controls.prototype.down,take:Controls.prototype.take}
  const pedals=new Pedals(),camera=new PerspectiveCamera(56,2,.055,6200),focus=new Vector3(),rig=new MotorCamera(),empty=[]
  function drive(right,seconds){
    pad.right=right
    let peak=0,bearing=motor.yaw,travel=0
    for(let i=0;i<Math.round(seconds*hz);i++){
      const yaw=motor.yaw
      motor.step(pedals.command(pad,motor.speed,1/hz),1/hz)
      rig.follow(camera,focus,motor,empty,empty,1/hz)
      bearing=Math.atan2(focus.x-camera.position.x,focus.z-camera.position.z)
      assert.ok(rig.safe&&Math.abs(wrap(bearing-motor.yaw))<1e-6)
      const change=wrap(motor.yaw-yaw)*deg
      peak=Math.max(peak,Math.abs(change)*hz)
      travel+=change
    }
    // Read exact neutral from the chassis. The projected camera is checked
    // every tick above, but translating both endpoints loses low bits.
    return {heading:-motor.yaw*deg,peak,travel}
  }
  return {motor,pad,drive}
}

test('at 50 km/h a small thumb correction, a lane change and a full bend stay distinct in the chase view',t=>{
  for(const [right,lo,hi] of [[.2,.3,2],[.5,2,5],[1,5,10],[.05,0,0]]){
    const {drive,motor}=ride(t)
    const turn=drive(right,.25),stop=drive(0,.30)
    t.diagnostic(JSON.stringify({right,peak:turn.peak,held:turn.heading,after:stop.heading,side:motor.x}))
    assert.ok(stop.heading>=lo&&stop.heading<=hi,'stick '+right+' moved camera '+stop.heading+' degrees')
    assert.equal(motor.steer,0)
    if(right===.05)assert.equal(motor.x,0)
  }
})

for(const kind of ['car','bike','bus']){
  test(kind+' steers symmetrically and recentres promptly after a 100 ms flick at urban speed',t=>{
    for(const hz of [30,60,120]){
      const headings=[]
      for(const side of [1,-1]){
        const {drive,motor}=ride(t,{kind,hz,v:16})
        const start=drive(side,.1)
        assert.ok(side*start.heading>.25&&start.peak<22)
        const end=drive(0,.1)
        assert.ok(side*end.heading<1.6&&side*end.heading>=side*start.heading)
        assert.equal(motor.steer,0)
        assert.ok(Math.abs(drive(0,.1).travel)<1e-6)
        headings.push(end.heading)
      }
      assert.ok(Math.abs(headings[0]+headings[1])<1e-5)
    }
  })

  test(kind+' preserves full parking lock and the pedal reverses the turn only after stopping',t=>{
    const {drive,pad,motor}=ride(t,{kind,v:0})
    const key=ride(t,{kind,v:0})
    key.pad.held.add('KeyD')
    drive(1,.4);key.drive(1,.4)
    assert.ok(Math.abs(motor.steer-key.motor.steer)<1e-6&&motor.steer<-.5)
    assert.equal(motor.yaw,0)
    pad.held.add('BrakeReverse');pad.pressed.add('BrakeReverse')
    drive(1,.2)
    assert.equal(motor.speed,0);assert.equal(motor.yaw,0)
    const back=drive(1,.8)
    assert.ok(back.travel>1&&motor.speed<0&&motor.x<0)
    pad.held.clear()
    drive(0,.6)
    assert.equal(motor.speed,0)
    assert.equal(motor.steer,0)
  })

  test(kind+' applies countersteer after unloading the first turn, with no delayed extra spin',t=>{
    const {drive,motor,pad}=ride(t,{kind,v:10})
    pad.held.add('ShiftLeft')
    const right=drive(1,.4)
    assert.ok(right.heading>8&&right.peak<70)
    assert.ok(motor.steer<0)
    const unwind=drive(-1,.12)
    assert.ok(motor.steer>0&&Math.abs(unwind.travel)<3.5)
    assert.ok(drive(-1,.22).travel>3)
    drive(0,.12)
    assert.equal(motor.steer,0)
  })
}

test('more speed leaves less cornering authority, with no preferred side or heading wrap jump',t=>{
  for(const side of [1,-1]){
    const peaks=[]
    for(const v of [9,14,22]){
      const {drive,motor}=ride(t,{v})
      motor.yaw=side*(-Math.PI+.001)
      const {peak,travel}=drive(side,.45)
      assert.ok(side*travel<0&&peak<63)
      peaks.push(peak)
    }
    assert.ok(peaks[0]>peaks[1]&&peaks[1]>peaks[2]&&peaks[2]<34)
  }
})
