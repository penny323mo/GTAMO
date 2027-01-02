import test from 'node:test'
import assert from 'node:assert/strict'
import {Wedged} from '../src/sim/wedged.ts'
const run=(w,seconds,push,at=()=>({x:0,z:0}))=>{for(let t=0;t<seconds;t+=1/60)w.step(at(t),push,1/60)}
test('pushing against a wall for a few seconds counts as stuck',()=>{const w=new Wedged();run(w,1,1);assert.ok(!w.stuck);run(w,2,1);assert.ok(w.stuck)})
test('rocking to and fro in the same spot counts as well',()=>{const w=new Wedged();for(let i=0;i<8;i++)run(w,.5,i%2?1:-1,t=>({x:Math.sin(t*6)*.15,z:0}));assert.ok(w.stuck)})
test('standing at a light, or crawling along, does not',()=>{const a=new Wedged();run(a,20,0);assert.ok(!a.stuck);const b=new Wedged();let far=0;run(b,20,1,()=>({x:far+=.012,z:0}));assert.ok(!b.stuck)})
test('the offer goes away once the car is free, or nobody drives',()=>{const w=new Wedged();run(w,4,1);w.step({x:3,z:0},1,1/60);assert.ok(!w.stuck);run(w,4,1,()=>({x:3,z:0}));w.step(undefined,0,1/60);assert.ok(!w.stuck)})
