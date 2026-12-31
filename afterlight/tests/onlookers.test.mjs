import test from 'node:test'
import assert from 'node:assert/strict'
import {Resident} from '../src/life/traffic.ts'
import {witness} from '../src/life/onlookers.ts'
const crowd=()=>Array.from({length:60},(_,i)=>({id:i+1,x:(i+1)*.7,y:0,z:0,did:'',alarm(){this.did='run'},watch(){this.did='look'}}))
const tally=(grave,victim)=>{const c=crowd();witness(c,{x:0,y:0,z:0},grave,victim);return c}
test('people beside a blow run, others stop to look, and far away life goes on',()=>{
 const c=tally(true);assert.ok(c.filter(n=>n.x<7).every(n=>n.did==='run'));assert.ok(c.filter(n=>n.x>14&&n.x<34&&n.did==='look').length>18)
 assert.ok(c.filter(n=>n.x>34.1).every(n=>!n.did));assert.ok(c.some(n=>n.x>14&&n.x<34&&!n.did),'not everybody turns')
})
test('a slap moves fewer people than a body on the ground, and the victim always leaves',()=>{
 const run=c=>c.filter(n=>n.did==='run').length;assert.ok(run(tally(true))>run(tally(false))*1.6);assert.equal(tally(false,40)[39].did,'run')
})
test('people at a bus stop run from a blow too, keep away for a while, and come back to their place',()=>{
 const plan={id:7,kind:'platform',x:0,z:0,ux:1,uz:0,length:0,min:0,max:0,score:0,stopId:1},n=new Resident(plan),me={x:0,y:0,z:1,yaw:0,speed:0,driving:false}
 const wall=(x,y,z)=>x<4,open=wall
 const run=t=>{for(let i=0;i<t*30;i++)if(!n.dodge(1/30,[],open))n.advance(1/30,i/30,me,[],[n],[])}
 run(1);assert.ok(Math.hypot(n.x,n.z)<.01)
 n.alarm(me,9);let fast=0;for(let i=0;i<60;i++){n.dodge(1/30,[],open);fast=Math.max(fast,n.speed)}
 assert.ok(fast>2.5&&n.z<-3,'runs '+n.z);run(9);assert.ok(Math.hypot(n.x,n.z)<18.5&&n.z<-8);run(6);assert.ok(n.z<-8,'too soon')
 run(35);assert.ok(Math.hypot(n.x,n.z)<.2,'back '+n.x+','+n.z)
 const shut=new Resident({...plan,id:9});shut.alarm(me,5);for(let i=0;i<90;i++)shut.dodge(1/30,[],()=>false);assert.ok(Math.hypot(shut.x,shut.z)<.01,'never through a wall')
})
