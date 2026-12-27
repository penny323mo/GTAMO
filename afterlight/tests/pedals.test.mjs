import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Pedals} from '../src/ui/pedals.ts'
import {Motor} from '../src/sim/motor.ts'
const dt=1/60
function rig(kind='car'){
 const motor=new Motor({move:(_,step)=>({...step,normalLoss:0})},kind,0,0,0)
 motor.seated=true
 const pedal=new Pedals(),keys=new Set()
 const pad={right:0,forward:0,down:(...codes)=>codes.some(k=>keys.has(k))}
 function tick(n=1){
   let cmd
   while(n-->0){
     cmd=pedal.command(pad,motor.speed,dt)
     motor.step(cmd,dt)
   }
   return cmd
 }
 return {pad,motor,keys,pedal,tick}
}
test('foot brake and two competing directions have priority, never silently select reverse',()=>{
 const {motor,keys,tick}=rig()
 keys.add('ShiftLeft');tick(40)
 assert.ok(motor.speed>3)
 keys.add('Reverse');tick(80)
 assert.equal(motor.speed,0)
 keys.delete('ShiftLeft');keys.add('Space')
 tick(75)
 assert.equal(motor.speed,0)
 keys.delete('Reverse');tick(65)
 assert.equal(motor.speed,0)
})
for(const kind of ['car','bike','bus'])test(kind+' fully stops on each change and releasing the reverse pedal stops it',()=>{
 const {motor,keys,tick}=rig(kind)
 keys.add('ShiftLeft');tick(90);keys.clear()
 function swap(key,sign){
   keys.add(key)
   let n=0
   for(let i=0;i<180;i++){
     tick()
     if(motor.speed===0)n++
     if(motor.speed*sign>0)break
   }
   assert.ok(n>=7&&n<20,'stationary ticks '+n)
   tick(60)
   assert.ok(motor.speed*sign>1)
   keys.delete(key)
 }
 swap('Reverse',-1);swap('ShiftLeft',1);swap('Reverse',-1)
 assert.equal(tick().brake,true)
 tick(30)
 assert.equal(motor.speed,0)
})
test('steering is independent of a held touch pedal, releasing it cannot lurch forward',()=>{
 const {motor,pad,keys,tick}=rig()
 pad.forward=.71;pad.right=.67
 keys.add('Reverse')
 const steer=tick(50)
 assert.ok(steer.forward<0&&steer.right===.67&&motor.speed< -1)
 assert.ok(motor.yaw>0&&motor.x<0,'rear should curve right in the forward-facing view')
 keys.clear();tick(100)
 assert.equal(motor.speed,0)
 pad.forward=0;tick();pad.forward=.71
 assert.equal(tick().forward,.71)
})
test('one-handed analogue forward and intentional reverse, S, arrows, reset and aborted changes',()=>{
 const {motor,pad,keys,pedal,tick}=rig()
 pad.forward=.883;assert.equal(tick().forward,.883)
 pad.forward=0;tick(45)
 pad.forward=-.6;assert.equal(tick().forward,-.6)
 pad.forward=0;tick(45)
 for(const k of ['KeyS','ArrowDown']){
   keys.add(k);tick(15);assert.ok(motor.speed<-.5)
   keys.clear();keys.add('Space');tick(45);keys.clear()
 }
 keys.add('KeyW');tick(45);keys.clear()
 keys.add('Reverse');tick(5);keys.clear()
 tick(120)
 assert.equal(motor.speed,0)
 pedal.reset()
 pad.forward=.85
 assert.equal(tick().forward,.85)
})
