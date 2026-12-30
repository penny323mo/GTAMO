import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {enduring} from '../src/sim/wear.ts'
import {posts} from '../src/city/street-placement.ts'
import {runDown} from '../src/life/knock-over.ts'

await Physics.init()
const light={x:0,z:20,yaw:0,road:{}},post=()=>({x:0,z:20,yaw:0,width:.235,depth:.235,height:6.24})
function drive(speed,box,known=true,seconds=3){
 const physics=new Physics(),m=new Motor(physics,'car',0,0,0);let felled
 if(known)posts.set(box,light)
 physics.replace([box]);Object.assign(m,{seated:true,speed,wear:enduring})
 for(let i=0;i<60*seconds;i++){felled=runDown(m,physics,1/60)??felled;m.step({forward:speed>6?1:.3},1/60)}
 physics.dispose()
 return {m,felled}
}
test('a lamp post goes over in front of a fast car, which keeps most of its speed',()=>{
 const {m,felled}=drive(15,post())
 assert.equal(felled.light,light);assert.ok(Math.abs(felled.yaw)<.01)
 assert.ok(m.z>30&&m.speed>12,`${m.z} ${m.speed}`);assert.ok(m.damage>0&&m.damage<.1,String(m.damage))
})
test('a slow car is stopped by the post, and a tree stops any car',()=>{
 const slow=drive(3,post(),true,1.2);assert.equal(slow.felled,undefined)
 const tree=drive(15,{...post(),width:.3,depth:.3},false);assert.equal(tree.felled,undefined);assert.ok(tree.m.z<18.5)
})
