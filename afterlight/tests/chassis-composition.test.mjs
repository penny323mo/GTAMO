import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MotorCamera} from '../src/render/motor-camera.ts'
import {rearScreen} from '../src/render/rear-screen.ts'

const empty=[]
function rig(hz,aspect=951/585){
 const fov=aspect<.78?69:aspect>1.85?56:59
 const camera=new PerspectiveCamera(fov,aspect,.055,6200),focus=new Vector3(),point=new Vector3()
 const lens=new MotorCamera(),v={kind:'car',length:4.72,width:1.794,x:0,y:0,z:0,yaw:0,speed:0}
 function step(speed,held=false,lift=0){
  v.speed=speed;v.z+=speed/hz
  camera.fov=fov+lift;camera.updateProjectionMatrix()
  lens.follow(camera,focus,v,empty,empty,1/hz,empty,undefined,held)
  const eye=camera.position,ray=camera.getWorldDirection(point)
  assert.ok(lens.safe&&Math.abs(ray.x)<1e-8&&ray.z>0)
  assert.equal(camera.fov,fov+lift)
  assert.equal(camera.zoom,1)
  const tilt=-Math.asin(ray.y)
  const width=Math.abs(point.set(.897,.5,v.z-2.36).project(camera).x)
  const road=point.set(0,0,v.z-5.36).project(camera).y
  const rider={x:0,y:0,z:v.z-4.2,yaw:0,speed:0}
  return {width,road,tilt,eye:eye.y,behind:v.z-eye.z,coverage:rearScreen(camera).coverage(rider)}
 }
 return {step}
}

test('a full-throttle pull and hard brake keep the rear lamps large and the horizon steady at the actual lens angle',()=>{
 for(const hz of [30,60,120])for(const aspect of [951/585,844/390,390/844]){
  const {step}=rig(hz,aspect),start=step(0)
  if(aspect===951/585)assert.ok(start.width>.19&&start.width<.24)
  let lift=0,last=start,peak=0
  for(let i=1;i<=hz*7;i++){
   const speed=Math.max(0,Math.min(6.4*i/hz,23,23-(i/hz-4)*9.6))
   const goal=Math.min(4.5,Math.max(0,(speed-6)*.29))
   lift=goal+(lift-goal)*Math.exp(-4/hz)
   const view=step(speed,false,lift)
   assert.ok(Math.abs(view.width/start.width-1)<.005)
   assert.ok(Math.abs(view.tilt-start.tilt)<1e-6)
   assert.ok(Math.abs(view.eye-start.eye)<.13&&view.coverage===1)
   peak=Math.max(peak,Math.abs(view.behind-last.behind)*hz)
   last=view
  }
  assert.ok(peak<.4)
 }
})

test('brief contact roll keeps the driving view, then deliberate reverse reveals the road with or without a combined pedal',()=>{
 for(const hz of [30,60,120])for(const combined of [false,true]){
  const {step}=rig(hz),start=step(0)
  for(let i=0;i<.3*hz;i++){
   const bounce=step(-.25,combined)
   assert.equal(bounce.eye,start.eye)
   assert.ok(Math.abs(bounce.behind-start.behind)<1e-8)
   assert.equal(bounce.coverage,1)
  }
  step(0)
  if(combined){
   for(let i=0;i<.26*hz;i++)step(0,true)
   assert.equal(step(-.025,true).coverage,0,'unmask the first deliberate reverse frame')
  }
  let back
  for(let i=1;i<=hz*1.3;i++)back=step(-Math.min(2.4,3.2*i/hz),combined)
  assert.ok(back.road>-.8&&back.road<0&&back.width/start.width>.82)
  assert.equal(back.coverage,0)
 }
})

test('sustained slow reverse by stick or keyboard still reveals the road',()=>{
 for(const hz of [30,60,120]){
  const {step}=rig(hz)
  step(0)
  let back
  for(let i=0;i<hz*2;i++)back=step(-.25)
  assert.ok(back.road>-.8&&back.road<0&&back.coverage===0)
 }
})
