import test from 'node:test'
import assert from 'node:assert/strict'
import {collide,slide,rocking} from '../src/life/crash.ts'
import {AxleBody} from '../src/sim/axle-dynamics.ts'
import {TougeDrive} from '../src/sim/touge-drive.ts'
const body=(kind,x,z,yaw,speed)=>({kind,x,y:0,z,yaw,speed,damage:0,impact:0})
test('a hard shove throws the other car clear and turns it, and its body rocks',()=>{
  const a=body('car',0,0,0,17),b=body('car',.3,4.5,0,8);collide(a,b,0,-1)
  assert.ok(b.knock.vz-a.speed>2.5,'gap opens');assert.ok(Math.abs(b.knock.spin)>.5)
  let lean=0,yaw=0
  for(let i=0;i<70;i++){slide(b,1/60);const r=rocking(b.knock);if(r)lean=Math.max(lean,Math.abs(r.pitch));yaw=Math.max(yaw,Math.abs(b.yaw))}
  assert.ok(lean>.03);assert.ok(yaw>.25,String(yaw))
  for(let i=0;i<90;i++)slide(b,1/60)
  assert.equal(rocking(b.knock),undefined)
})
test('a nudge neither rocks nor twists the car in front',()=>{
  const a=body('car',0,0,0,1.2),b=body('car',0,4.5,0,0);collide(a,b,0,-1)
  assert.ok(!b.knock?.rock);assert.ok(Math.abs(b.knock?.spin??0)<.05)
})
test('after a blow the player keeps the spin for a moment and then has grip again',()=>{
  const run=struck=>{const b=new AxleBody(),d=new TougeDrive();b.u=14;b.r=1.6;b.struck=struck;let yaw=0;const at=[]
    for(let i=0;i<120;i++){d.step(b,yaw,{forward:1},1/60);yaw+=b.r/60;if(i===20)at.push(yaw)}
    return [at[0],yaw,b.r,d.loose]}
  const [plain]=run(0),[hit,,rate,loose]=run(9)
  assert.ok(hit>plain*1.6,hit+' '+plain);assert.ok(Math.abs(rate)<.1);assert.equal(loose,0)
})
test('a person thrown by a car is drawn soundly from the first frame, turns over and lands flat',async()=>{
  const {DriverEscape}=await import('../src/life/driver-escape.ts'),{Object3D}=await import('three')
  const root=new Object3D(),bones=new Object3D();root.add(bones);root.userData.id=5
  const person={root,pose(){},act(){},setLod(){},dispose(){}}
  const e=new DriverEscape({kind:'bike',x:0,y:0,z:0,yaw:0,speed:0},person,{isClear:()=>true},()=>0)
  e.x=e.y=e.z=0;e.yaw=Math.PI;e.flees=true;e.thrown={vx:0,vz:13,lift:.12,rise:5,age:0,span:6};e.overlay={apply(){},dispose(){}}
  let high=0,most=0
  for(let i=0;i<150;i++){
    e.draw(i/60)
    assert.ok([...root.position.toArray(),root.rotation.x].every(Number.isFinite),'frame '+i)
    high=Math.max(high,root.position.y);most=Math.max(most,Math.abs(root.rotation.x));e.update(1/60,[],[])
  }
  assert.ok(high>1.2&&most>5);assert.equal(root.rotation.x,0);assert.ok(Math.abs(root.position.y)<.01);assert.ok(e.z>8&&e.z<32,String(e.z))
})
test('somebody thrown by a car stays on the road for a minute before getting up',async()=>{
  const {DriverEscape}=await import('../src/life/driver-escape.ts'),{Object3D}=await import('three')
  const root=new Object3D();root.userData.id=5;const person={root,pose(){},act(){},setLod(){},dispose(){}}
  const time=rest=>{const e=new DriverEscape({kind:'bike',x:0,y:0,z:0,yaw:0,speed:0},person,{isClear:()=>true},()=>0);e.x=e.y=e.z=0;e.thrown={vx:0,vz:9,lift:.12,rise:3,age:0,span:5,rest};let t=0;while(e.thrown&&t<200){e.update(1/60,[],[]);t+=1/60}return t}
  assert.ok(time()<6);assert.ok(time(60)>62&&time(60)<68,String(time(60)))
})
