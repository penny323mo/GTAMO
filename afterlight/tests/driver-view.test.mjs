import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {PerspectiveCamera,Vector3} from 'three'
import {DriverLook} from '../src/ui/driver-look.ts'
import {MotorCamera} from '../src/render/motor-camera.ts'

const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n))
for(const hz of [30,60,120]){
 test('steering alone, pointer jitter and reverse stay chassis locked at '+hz,()=>{
  const o=new DriverLook(),p=new PerspectiveCamera(59,1.5,.055,4000),focus=new Vector3()
  const cam=new MotorCamera()
  const v={kind:'car',width:1.86,height:1.56,length:4.56,x:0,y:0,z:0,yaw:0,speed:4}
  const solids=[]
  o.press()
  o.drag(2,3,1)
  for(let i=0;i<hz*4;i++){
   v.yaw=wrap(.8*i/hz+2.4)
   v.speed=i<hz?-.75:10
   o.step(v.yaw,1/hz)
   cam.follow(p,focus,v,solids,[],1/hz,[],o)
   const bearing=Math.atan2(focus.x-p.position.x,focus.z-p.position.z)
   assert.ok(cam.safe&&Math.abs(wrap(bearing-v.yaw))<1e-6)
  }
  assert.equal(o.active,false)
 })
 test('deliberate orbit holds world view across steering, then eases back at '+hz,()=>{
  const o=new DriverLook()
  let car=3.1
  o.step(car,1/hz)
  o.press();o.drag(-410,109,1);o.step(car,1/hz)
  for(let i=0;i<hz*.3;i++)o.step(car,1/hz)
  assert.ok(o.active&&o.yaw>1.68&&o.pitch>0)
  const held=car+o.yaw
  for(let i=0;i<hz/2;i++){
   car=wrap(car+.44/hz);o.step(car,1/hz)
   assert.ok(Math.abs(wrap(held-car-o.yaw))<.026)
  }
  o.release()
  const end=o.yaw
  let peak=0
  for(let i=0;i<hz*2;i++){
   const prior=o.yaw
   o.step(car,1/hz)
   if(i<hz*.4)assert.ok(Math.abs(end-o.yaw)<.001)
   peak=Math.max(peak,Math.abs(wrap(o.yaw-prior))*hz)
   assert.ok(o.yaw>=0&&o.yaw<=prior+.0001)
  }
  assert.ok(o.yaw===0&&o.pitch===0&&!o.active&&peak<5.6)
  o.press();o.drag(-370,85,1);o.step(car,1/hz)
  o.reset()
  assert.ok(!o.active&&o.yaw===0)
 })
}
