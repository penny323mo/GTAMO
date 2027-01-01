import test from 'node:test'
import assert from 'node:assert/strict'
import {Boat,hull} from '../src/sim/boat.ts'
import {Marina} from '../src/life/marina.ts'
const open={wet:()=>true},run=(b,helm,water,s)=>{for(let i=0;i<s*60;i++)b.step(helm,water,1/60)}
test('a launch gathers way, turns with its helm and coasts on without brakes',()=>{
  const b=new Boat(0,0,0,-1.5);b.manned=true
  run(b,{throttle:1,turn:0},open,2);assert.ok(b.u>3&&b.u<11,String(b.u))
  run(b,{throttle:1,turn:0},open,8);const top=b.u;assert.ok(top>13&&top<20,String(top))
  run(b,{throttle:1,turn:1},open,1.5);assert.ok(b.yaw>.5,'left is left');assert.ok(Math.abs(b.v)>.3,'the stern slides out')
  run(b,{throttle:0,turn:0},open,1.5);assert.ok(b.u>top*.3,'still carrying way');run(b,{throttle:0,turn:0},open,30);assert.ok(b.speed<1)
})
test('a quay stops the hull and the boat can leave it again',()=>{
  const shore={wet:(x,z)=>z<20},b=new Boat(0,0,0,-1.5);b.manned=true
  run(b,{throttle:1,turn:0},shore,12);assert.ok(b.z+hull.length/2<20.2,String(b.z));assert.ok(Math.abs(b.u)<4)
  const z=b.z;run(b,{throttle:-1,turn:0},shore,5);assert.ok(b.z<z-3,'backs away: '+(z-b.z))
})
test('leaving a boat puts somebody on the quay beside it, or in the water away from one',()=>{
  const marks={ring(){},splash(){},throw(){}},sea=dry=>({floor:x=>x>2&&dry?{kind:'land',y:0}:{kind:'sea',y:-1.5},clear:()=>true,hull:(at,x,z)=>({x,z})})
  for(const dry of [true,false]){
    const m=new Marina([[0,0,0,-1.5]],sea(dry),marks),r=m.beside({x:2.6,y:0,z:0});assert.ok(r);m.board(r)
    const out=m.leave();assert.equal(out.wet,!dry);assert.equal(m.helm,undefined)
  }
})
