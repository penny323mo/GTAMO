import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {ChaseCamera} from '../src/render/chase.ts'
import {WalkLevel,walking} from '../src/render/walk-level.ts'

const dt=1/60,wall=[{x:0,z:-.75,width:30,depth:.8,height:14,yaw:0}]
function rig(tight){
 const chase=new ChaseCamera(tight),camera=new PerspectiveCamera(56,844/390,.055,800),focus=new Vector3()
 const p={x:0,y:0,z:0,ground:0,yaw:0,speed:0}
 camera.position.set(0,1.9,3.8)
 return {p,camera,chase,step(yaw){chase.update(camera,focus,p,{yaw,pitch:.1},1,wall,dt)
  return {down:Math.asin(camera.getWorldDirection(new Vector3()).y)*180/Math.PI,at:camera.position.clone()}}}
}
test('with a wall right behind, the lens slides along it instead of climbing overhead',()=>{
 const run=tight=>{
  const r=rig(tight);let steep=0,jump=0,last
  // From looking at the wall, round to looking straight out from it, and rest there.
  for(let i=0;i<260;i++){
   const v=r.step(Math.PI*(1-Math.min(1,i/140)));steep=Math.min(steep,v.down)
   assert.ok(r.chase.safe,'frame '+i);assert.ok(v.at.z>-.35+.055,'inside the wall at '+i)
   if(last)jump=Math.max(jump,last.distanceTo(v.at));last=v.at
  }
  return {steep,jump}
 }
 const now=run(true),before=run(false)
 assert.ok(before.steep<-45,JSON.stringify(before))
 assert.ok(now.steep>-20,JSON.stringify(now));assert.ok(now.jump<.8,JSON.stringify(now))
})
test('walking away from the wall brings the full view back',()=>{
 const r=rig(true);let v
 for(let i=0;i<80;i++)r.step(0)
 for(let i=0;i<240;i++){r.p.z+=1.5*dt;r.p.speed=1.5;v=r.step(0)}
 assert.ok(Math.hypot(v.at.x-r.p.x,v.at.z-r.p.z)>3.4);assert.ok(Math.abs(v.at.x-r.p.x)<.6)
})
test('a picture taken from knee height rises once the walk begins, never against the player',()=>{
 const run=(open,speed,touched)=>{const l=new WalkLevel();l.open(open);let p=open;for(let i=0;i<180;i++)p+=l.step(dt,speed,p,touched&&i===20);return p}
 assert.equal(run(-.3,0,false),-.3)
 assert.ok(Math.abs(run(-.3,1.5,false)-walking)<.01)
 assert.ok(run(-.3,1.5,true)<0)
 assert.equal(run(.3,1.5,false),.3)
})
test('left standing beside a parked car, the lens comes down into the gap beside it',()=>{
 // The hero has just got out: the car stands between them and the view behind.
 const car=[{x:-.98,z:-1.1,width:1.8,depth:4.6,height:1.9,yaw:0}]
 const run=tight=>{
  const chase=new ChaseCamera(tight),camera=new PerspectiveCamera(56,844/390,.055,800),focus=new Vector3()
  const p={x:.1,y:0,z:0,ground:0,yaw:0,speed:0}
  camera.position.set(.1,3.4,-1.2)
  let v
  for(let i=0;i<300;i++)chase.update(camera,focus,p,{yaw:0,pitch:.1},1,car,dt)
  v=camera.getWorldDirection(new Vector3());assert.ok(chase.safe)
  return Math.asin(v.y)*180/Math.PI
 }
 const now=run(true),before=run(false)
 assert.ok(before<-25,JSON.stringify({now,before}));assert.ok(now>-15,JSON.stringify({now,before}))
})
