import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {FigureGait,mannerOf,readMotions} from '../src/actors/figure-gait.ts'
const load=n=>{const b=readFileSync(new URL('../public/assets/'+n+'.bin',import.meta.url));return readMotions(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))}
const moves=load('people-motion'),stands=load('people-stand')
const walk=(g,s,speed=1.35)=>{for(let t=0;t<s;t+=1/30)g.update({time:t,speed,yaw:0});return g}
const bone=n=>moves.bones.indexOf(n)
test('a crowd does not march: starts and arm swing are spread out',()=>{
  const all=Array.from({length:400},(_,i)=>mannerOf(i*7919+13)),bins=Array(10).fill(0);for(const m of all)bins[Math.floor(m.phase*10)]++
  assert.ok(Math.min(...bins)>18,'phases '+bins);assert.deepEqual(mannerOf(99),mannerOf(99))
  const calls=all.filter(m=>m.phone).length;assert.ok(calls>25&&calls<100,'telephones '+calls);for(const m of all)assert.ok(m.calm>=0&&m.calm<.75&&Math.abs(m.lean)<.1&&Math.abs(m.bow)<.12)
})
const swing=(calm)=>{const g=new FigureGait(moves,'m',0);if(calm!==undefined)g.manner={phase:0,calm,lean:0,bow:0};let lo=9,hi=-9,first;for(let t=0;t<4;t+=1/30){g.update({time:t,speed:1.35,yaw:0});if(t<1)continue;const q=g.rotation[bone('RightArm')];first??=q.clone();const a=q.angleTo(first);lo=Math.min(lo,a);hi=Math.max(hi,a)}return hi-lo}
test('a calm walker swings the arms less, over the same legs',()=>{
  assert.ok(swing(.7)<swing(0)*.6);assert.ok(Math.abs(swing(0)-swing())<1e-6)
  const a=walk(new FigureGait(moves,'f',1),2),b=new FigureGait(moves,'f',1);b.manner={phase:0,calm:.7,lean:.08,bow:.1};walk(b,2)
  for(const n of ['LeftUpLeg','LeftLeg','RightUpLeg','RightLeg','RightFoot'])assert.ok(a.rotation[bone(n)].angleTo(b.rotation[bone(n)])<1e-6,n)
})
test('a telephone is held while walking and put away to run',()=>{
  const g=new FigureGait(moves,'m',0);g.manner={phase:0,calm:0,lean:0,bow:0,phone:'phone_a'};g.call={set:stands,clip:stands.clips.get('phone_a'),offset:0}
  walk(g,2);assert.equal(g.calling,true);for(let t=2;t<4;t+=1/30)g.update({time:t,speed:5,yaw:0});assert.equal(g.calling,false)
})
test('far people take turns to move, and nobody misses a turn after being out of sight',async()=>{
  const {rested}=await import('../src/actors/figures.ts'),people=Array.from({length:40},()=>({})),seen=people.map(()=>0)
  for(let f=1;f<=60;f++){let now=0;people.forEach((p,i)=>{if(rested(p,f)){seen[i]++;now++}});if(f>2)assert.ok(now>=15&&now<=25,f+': '+now)}
  assert.ok(seen.every(n=>n>=30&&n<=32),seen.join());assert.ok(rested(people[0],90)&&rested(people[1],90),'back in view')
})
