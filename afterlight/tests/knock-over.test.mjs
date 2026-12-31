import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Motor} from '../src/sim/motor.ts'
import {enduring} from '../src/sim/wear.ts'
import {loose,posts} from '../src/city/street-placement.ts'
import {KerbFittings} from '../src/city/street-things.ts'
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
test('a bollard gives way at town speed and costs little; crawling, it still holds',()=>{
 const run=speed=>{const box={x:0,z:20,yaw:0,width:.2,depth:.2,height:.86};loose.set(box,{kind:'bollard',x:0,z:20,yaw:0,seed:1});return drive(speed,box,false,speed>3?3:1.2)}
 const fast=run(9.7);assert.equal(fast.felled?.thing?.kind,'bollard');assert.ok(fast.m.z>30&&fast.m.speed>8,fast.m.z+' '+fast.m.speed);assert.ok(fast.m.damage<.06)
 assert.equal(run(2.4).felled,undefined)
})
test('what is knocked over lands further on, lying down, and the rest stays put',()=>{
 const hit={kind:'bollard',x:0,z:20,yaw:0,seed:1},other={kind:'bin',x:6,z:20,yaw:0,seed:2},k=new KerbFittings([hit,other]);k.update(0,20)
 const read=()=>k.children.flatMap(m=>Array.from({length:m.count},(_,i)=>[m.name+i,...m.instanceMatrix.array.slice(i*16+12,i*16+15)]))
 const before=read();assert.ok(k.knock(hit,0,10));for(let i=0;i<60;i++)k.tumble(1/60);k.update(20,20)
 const after=read();let moved=0
 for(const [i,b] of before.entries()){const a=after[i];if(Math.abs(b[1])<3){moved++;assert.ok(a[3]-b[3]>2.5,'not thrown on');assert.ok(a[2]>=-.05&&a[2]<1)}else assert.deepEqual(a,b)}
 assert.ok(moved>0);k.dispose()
})
test('a railing met end on gives way to a fast car, and one alongside is left standing',()=>{
 const run=(x,speed,seconds)=>{const box={x,z:20,yaw:Math.PI/2,width:2.36,depth:.1,height:1.06};loose.set(box,{kind:'rail',x,z:20,yaw:Math.PI/2,seed:1});return drive(speed,box,false,seconds)}
 const end=run(.7,12);assert.equal(end.felled?.thing?.kind,'rail');assert.ok(end.m.z>30&&end.m.speed>9)
 const past=run(1.25,12);assert.equal(past.felled,undefined);assert.ok(past.m.z>30)
 assert.equal(run(.7,3,1.2).felled,undefined)
})
