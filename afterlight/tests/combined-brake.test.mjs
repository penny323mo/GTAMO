import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Pedals} from '../src/ui/pedals.ts'
import {Controls} from '../src/ui/input.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'

await Physics.init()
const brake='BrakeReverse',gas='ShiftLeft'
function rig(t,kind='car',hz=60){
 const physics=new Physics(),motor=new Motor(physics,kind,0,0,0),pedals=new Pedals()
 t.after(()=>physics.dispose())
 motor.seated=true
 const pad={right:0,forward:0,held:new Set(),pressed:new Set(),
  down:Controls.prototype.down,take:Controls.prototype.take}
 const press=key=>{pad.held.add(key);pad.pressed.add(key)}
 const release=key=>pad.held.delete(key)
 const dt=1/hz
 function tick(n=1){
  let cmd
  while(n-->0){
   const before=motor.speed
   cmd=pedals.command(pad,before,dt)
   assert.equal(cmd.right,pad.right)
   motor.step(cmd,dt)
   assert.ok(before*motor.speed>=0,'changed direction without a stopped sample')
  }
  return cmd
 }
 function stop(){
  for(let i=0;motor.speed!==0&&i<3*hz;i++){
   const before=Math.abs(motor.speed),cmd=tick()
   assert.equal(cmd.brake,true)
   assert.equal(cmd.forward,0)
   assert.ok(Math.abs(motor.speed)<before)
  }
  assert.equal(motor.speed,0)
 }
 function reverseDelay(){
  assert.equal(motor.speed,0)
  let ticks=0
  while(ticks<hz){
   const cmd=tick()
   if(motor.speed<0){
    assert.equal(cmd.brake,false)
    assert.equal(cmd.forward,-1)
    break
   }
   assert.equal(motor.speed,0)
   assert.equal(cmd.brake,true)
   ticks++
  }
  const wait=ticks*dt
  assert.ok(wait>=.25&&wait<=.32,'stationary hold in seconds '+wait)
  assert.ok(motor.speed<0)
  return wait
 }
 return {motor,pedals,pad,press,release,tick,stop,reverseDelay}
}

for(const kind of ['car','bike','bus'])for(const hz of [30,60,120]){
 test(kind+' at '+hz+' Hz counts only stopped time and brakes again on release',t=>{
  const {motor,press,release,tick,stop,reverseDelay}=rig(t,kind,hz)
  press(gas);tick(hz*2)
  assert.ok(motor.speed>6)
  release(gas);press(brake);stop()
  reverseDelay()
  tick(hz)
  assert.ok(motor.speed< -1)
  release(brake);stop()
  const z=motor.z
  tick(hz)
  assert.equal(motor.z,z)
  assert.equal(motor.speed,0)
 })
}

for(const kind of ['car','bike','bus'])test(kind+' throttle first brakes out of reverse, then moves forward',t=>{
 const {motor,press,release,tick,stop,reverseDelay}=rig(t,kind)
 press(brake);reverseDelay();tick(50)
 assert.ok(motor.speed< -1)
 release(brake);press(gas);stop()
 assert.equal(tick().brake,true)
 assert.equal(motor.speed,0)
 tick(55)
 assert.ok(motor.speed>1)
})

test('short taps, cancellation, a new touch between ticks and reset cannot pool stopped time',t=>{
 const {motor,pedals,press,release,tick,reverseDelay}=rig(t)
 for(let i=0;i<5;i++){
  press(brake);tick(14);release(brake);tick()
  assert.equal(motor.speed,0)
 }
 press(brake);tick(14)
 release(brake);press(brake) // pointercancel + pointerdown before the next physics step
 tick(14)
 assert.equal(motor.speed,0)
 pedals.reset()
 reverseDelay()
 release(brake);press(brake)
 assert.equal(tick().brake,true)
 assert.equal(motor.speed,0)
 reverseDelay()
})

test('brake taps while rolling slow the vehicle and never produce reverse after release',t=>{
 const {motor,press,release,tick}=rig(t)
 press(gas);tick(60);release(gas)
 const speed=motor.speed
 press(brake)
 assert.equal(tick(4).brake,true)
 assert.ok(motor.speed>0&&motor.speed<speed)
 release(brake)
 for(let i=0;i<90;i++){tick();assert.ok(motor.speed>=0)}
 assert.equal(motor.speed,0)
})

test('two pedals or a keyboard brake hold neutral and discard the previous countdown',t=>{
 const {motor,press,release,tick,reverseDelay,stop}=rig(t)
 press(brake)
 for(const other of [gas,'Space','KeyW','KeyS','Reverse']){
  tick(14);press(other)
  assert.equal(tick(80).brake,true)
  assert.equal(motor.speed,0)
  release(other)
  reverseDelay()
  press(other);stop();tick(32)
  assert.equal(motor.speed,0)
  release(other)
 }
 release(brake);press('Space');tick(90)
 assert.equal(motor.speed,0)
})

for(const side of [-1,1])test('steering '+side+' remains independent of a held brake and returns to one-handed control',t=>{
 const {motor,pad,press,release,tick,reverseDelay,stop}=rig(t)
 pad.right=.71*side;pad.forward=.9
 press(brake);reverseDelay();tick(46)
 assert.ok(motor.yaw*side>0&&motor.x*side<0)
 release(brake);stop();tick(60)
 assert.equal(motor.speed,0)
 pad.forward=0;tick()
 pad.forward=.63
 assert.equal(tick().forward,.63)
})
