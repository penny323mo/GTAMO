import test from 'node:test'
import assert from 'node:assert/strict'
import {RunIn,near} from '../src/life/run-in.ts'
const man=(x,z)=>({x,y:0,z,visible:true}),me=()=>({x:0,y:0,z:0}),yes=()=>true
test('a press three metres short runs in, then strikes within reach',()=>{
 const r=new RunIn(),p=me(),foe=man(0,3.6);assert.ok(r.begin(p,[foe],false,undefined,yes))
 let t=0,out;for(;t<2;t+=1/60){out=r.step(p,1/60,undefined,false);if(out!=='run')break;const a=r.heading(p);p.x+=Math.sin(a)*5/60;p.z+=Math.cos(a)*5/60}
 assert.equal(out,'strike');assert.ok(foe.z-p.z<=near&&t<.6,[p.z,t].join())
})
test('nobody runs at a man in reach, out of sight, too far off or away from the stick',()=>{
 const r=new RunIn(),b=(foes,stick,clear=yes)=>r.begin(me(),foes,false,stick,clear)
 assert.ok(!b([man(0,1.5),man(0,3)]));assert.ok(!b([man(0,3)],undefined,()=>false));assert.ok(!b([man(0,6)]));assert.ok(!b([man(0,3)],Math.PI));assert.ok(!b([{...man(0,3),y:2}]))
 assert.ok(b([man(0,3),man(3,0)],Math.PI/2));assert.equal(r.who.x,3,'the stick picks the man')
})
test('the stick, a guard or a wall in the way calls it off, and time runs out',()=>{
 const go=()=>{const r=new RunIn();r.begin(me(),[man(0,3)],true,undefined,yes);return r}
 assert.equal(go().step(me(),1/60,Math.PI,false),undefined);assert.equal(go().step(me(),1/60,undefined,true),undefined)
 const r=go();let n=0;while(r.step(me(),1/60,undefined,false)==='run')n++;assert.ok(n>30&&n<70);assert.equal(r.who,undefined)
})
