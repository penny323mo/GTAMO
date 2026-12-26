import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
await Physics.init()
const drive=(a,n,input)=>{for(let i=0;i<n;i++)a.step(input,1/60)}
const wall={x:0,z:3,width:8,depth:0.4,height:9,yaw:0}
test('walk/run is relative to the camera, keeps diagonal speed, and stops when released',()=>{
 const scene=new Physics(), a=new Walker(scene,0,0)
 drive(a,60,{forward:1,yaw:Math.PI/2})
 assert.ok(a.x>1.85&&a.x<2.25)
 assert.ok(Math.abs(a.z)<0.01)
 drive(a,15,{})
 const x=a.x
 drive(a,60,{forward:1,right:1,run:true,yaw:0})
 assert.ok(a.z>3.25&&a.z<3.95)
 assert.ok(Math.abs(a.x-x+a.z)<0.02)
 drive(a,30,{})
 assert.ok(a.speed<0.01)
 scene.dispose()
})
test('jump lands once within gravity limits and ignores repeat in the air',()=>{
 const scene=new Physics(),a=new Walker(scene,0,0)
 let top=0
 for(let i=0;i<65;i++){a.step({jump:i===0||i===20},1/60);top=Math.max(top,a.y)}
 assert.ok(top>.78 && top<1.34)
 assert.equal(a.y,0)
 assert.equal(a.action,'idle')
 scene.dispose()
})
test('walls obstruct runners, jumping, and camera rays until the district is replaced',()=>{
 const scene=new Physics(),a=new Walker(scene,0,0)
 scene.replace([wall])
 drive(a,60,{forward:1,run:true})
 assert.ok(a.z>2.34&&a.z<2.55)
 drive(a,1,{jump:true,forward:1,run:true})
 drive(a,70,{forward:1,run:true})
 assert.ok(a.z<2.55)
 const near=scene.sight({x:0,y:1.5,z:0},{x:0,y:2,z:6})
 assert.ok(near>2.5&&near<3.1)
 scene.replace([])
 drive(a,60,{forward:1,run:true})
 assert.ok(a.z>7)
 scene.dispose()
})
test('a single contextual jump vaults a waist-high rail without teleporting',()=>{
 const scene=new Physics(),a=new Walker(scene,0,0)
 scene.replace([{...wall,z:1,height:.85,depth:.18,vault:true}])
 a.step({forward:1,jump:true},1/60)
 assert.equal(a.action,'vault')
 assert.ok(a.z<.15)
 drive(a,55,{forward:1})
 assert.ok(a.z>1.6)
 assert.equal(a.y,0)
 scene.dispose()
})
