import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {Pedals} from '../src/ui/pedals.ts'
import {nearSolids,intersects} from '../src/render/chase.ts'

const empty=[]
function rig(hz,aspect=951/585){
 const cam=new PerspectiveCamera(aspect<.78?69:aspect>1.85?56:59,aspect,.055,6200)
 const lens=new MotorCamera(),focus=new Vector3(),p=new Vector3()
 const v={x:0,y:0,z:0,yaw:0,kind:'car',length:4.72,width:1.794,speed:0}
 function step(held=false,offset,items=empty){
  lens.follow(cam,focus,v,items,empty,1/hz,empty,offset,held)
  const eye=cam.position,arm=eye.distanceTo(focus),pitch=Math.asin((eye.y-focus.y)/arm)
  assert.ok(lens.safe&&Math.abs(Math.atan2(focus.x-eye.x,focus.z-eye.z)-(offset?.yaw??0))<1e-6)
  const width=Math.abs(p.set(v.width/2,.5,v.z-v.length/2).project(cam).x)
  const road=p.set(0,0,v.z-v.length/2-3).project(cam).y
  return {arm,pitch,width,road,eye:eye.y,aim:focus.y}
 }
 return {v,step,cam,focus}
}

test('hold previews reverse only at rest, without changing the brake or the look direction',()=>{
 for(const hz of [30,60,120]){
  const {v,step}=rig(hz),pedals=new Pedals(),pad={right:0,forward:0,down:(...codes)=>codes.includes('BrakeReverse')}
  const neutral=step()
  for(let i=0;i<hz/2;i++){
   v.speed=(hz/2-i)*.08
   assert.ok(pedals.command(pad,v.speed,1/hz).brake)
   assert.equal(step(true).aim,neutral.aim)
  }
  v.speed=0
  let view
  for(let i=0;i<Math.floor(.25*hz);i++){
   assert.ok(pedals.command(pad,0,1/hz).brake)
   view=step(true)
  }
  assert.ok(view.arm>neutral.arm+.02&&view.arm<neutral.arm+.18,'a small lead before reverse engages')
  assert.ok(view.pitch>neutral.pitch&&view.pitch<neutral.pitch+.016)
  assert.equal(pedals.command(pad,0,1/hz).brake,true)
  let cmd=pedals.command(pad,0,1/hz)
  if(cmd.brake)cmd=pedals.command(pad,0,1/hz)
  assert.equal(cmd.forward,-1)
 }
})

test('a short reverse and brake release keep a large tail and damp boom velocity through the direction change',t=>{
 for(const hz of [30,60,120])for(const aspect of [951/585,844/390,390/844]){
  const {v,step}=rig(hz,aspect)
  const start=step()
  let last=start,rate=0,speed=0,accel=0,tilt=0,size=1
  for(let i=1;i<=hz*3;i++){
   const time=i/hz
   v.speed=-Math.max(0,Math.min(3.4*(time-.26),7.5*(1.08-time)))
   v.z+=v.speed/hz
   const c=step(time<.84),next=(c.arm-last.arm)*hz
   speed=Math.max(speed,Math.abs(next));accel=Math.max(accel,Math.abs(next-rate)*hz)
   tilt=Math.max(tilt,Math.abs(c.pitch-last.pitch)*hz);size=Math.min(size,c.width/start.width)
   rate=next;last=c
  }
  t.diagnostic(JSON.stringify({hz,aspect,speed,accel,tilt,size}))
  assert.ok(speed<2.1&&accel<26&&tilt<.19&&size>.82)
  assert.ok(Math.abs(last.arm-start.arm)<.003&&Math.abs(last.aim-start.aim)<.003)
  v.speed=-2.4
  for(let i=0;i<hz*2;i++)last=step(true)
  assert.ok(last.road>-.82&&last.road<0&&last.width/start.width>.82)
  step(true,{yaw:1.1,pitch:.12})
 }
})

test('a new wall constrains a reversing boom on the same frame',()=>{
 const {v,cam,focus,step}=rig(30)
 step()
 v.speed=-2.3
 for(let i=0;i<30;i++)step(true)
 const wall=[{x:0,z:-6.3,width:12,depth:.4,yaw:0,height:8}]
 step(true,undefined,wall)
 const b=nearSolids(wall,empty,v,12)[0],eye=cam.position
 assert.ok(eye.z> -5.85&&!intersects(b,eye,focus,focus.y-.1,focus.y+.1,.145))
})

test('a tall neighbour at a covered bay leaves more of the exit in shot',()=>{
 const {step,v,cam,focus}=rig(30)
 const canopy={x:0,z:-8.75,width:13,depth:6.5,base:2.8,height:.5,yaw:0}
 const van={x:2.7,z:.6,width:1.77,depth:4.81,base:0,height:1.91,yaw:0}
 const bay=[canopy,van],solids=nearSolids(bay,empty,v,16)
 const start=step(false,undefined,bay)
 let last=start,peak=0
 for(let i=0;i<30;i++){
  v.speed=Math.min(2.9,i*.22);v.z+=v.speed/30
  const c=step(false,undefined,bay),eye=cam.position
  assert.ok(!solids.some(b=>intersects(b,eye,focus,focus.y-.1,focus.y+.1,.145)||
    intersects(b,eye,eye,eye.y,eye.y,.2)))
  peak=Math.max(peak,Math.abs(c.arm-last.arm)*30);last=c
  if(i===11)assert.ok(c.arm>start.arm+.36&&c.width/start.width>.8,'improve clearance before the bay opens')
 }
 assert.ok(peak<3.2)
})
