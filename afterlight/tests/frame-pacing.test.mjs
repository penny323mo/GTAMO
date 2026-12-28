import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentSteps} from '../src/sim/presentation.ts'
const dt=1/60

function simulate(samples,latches=[]){
 let time=0,tick=0,balance=0,last=0,early=0,previous=0
 const counts=[],drawn=[],posed=[]
 for(const gap of samples){
  const elapsed=gap/1000
  time+=elapsed
  balance=presentSteps(balance+elapsed,dt,()=>latches.includes(++tick),()=>posed.push(tick),elapsed,previous)
  previous=elapsed
  counts.push(tick-last)
  if(tick!==last){drawn.push(tick);posed.push(tick)}
  last=tick
  assert.ok(Math.abs(tick*dt+balance-time)<1e-9)
  early=Math.max(early,-balance)
 }
 assert.ok(early<=dt/4+1e-9)
 assert.deepEqual(posed,Array.from({length:tick},(_,i)=>i+1))
 for(const id of latches)assert.ok(drawn.includes(id),'contact not presented '+id)
 return {tick,counts,balance}
}

for(const [ms,n] of [[[14,25,11],1],[[16,17,17],1],[[33,34,33],2]]){
 test('present even strides at '+ms+' ms without changing game time',()=>{
  const {counts,tick}=simulate(Array(60).fill(ms).flat())
  assert.equal(tick,180*n)
  assert.equal(counts.filter(x=>x!==n).length,0)
 })
}

test('a 120 Hz display, variable intervals and a dropped frame preserve contact and intermediate poses',()=>{
 const fast=simulate(Array(360).fill(1000/120))
 assert.equal(fast.tick,180)
 assert.equal(fast.counts.filter(n=>n===0).length,180)
 const {tick,balance}=simulate([14,25,11,146,7,9,16,35,25,12,29,24,17,20,8,7,18,31,34,33],[4,5,10,13])
 assert.ok(tick>=30&&balance<dt)
})

test('fractional refresh rates never accumulate lost time or a burst of catch-up steps',()=>{
 for(const fps of [24,29.97,40,48,50,59.94,60.05,75,80,90,100,119.88,144]){
  const {tick,counts,balance}=simulate(Array(720).fill(1000/fps))
  assert.ok(Math.abs(tick-720*60/fps)<1+1e-8)
  assert.ok(balance<dt+1e-8)
  assert.ok(Math.max(...counts)<=Math.ceil(60/fps),fps+' Hz')
 }
})

test('a 25 ms callback followed by a short frame cannot double the running step at a late starting phase',()=>{
 // First receive a real multi-tick gap, leaving 10 ms until the next frame.
 const {counts}=simulate([60,25,11,14,25,11,14,25,11,14])
 assert.deepEqual(counts,[3,1,1,1,1,1,1,1,1,1])
})

test('a sustained 40 Hz display presents impact tick 3 without a three-step catch-up',()=>{
 const {counts}=simulate(Array(40).fill(25),[3])
 assert.deepEqual(counts,Array(20).fill([1,2]).flat())
})

for(const span of [[22,28],[21,29],[23,27],[24,26]])test('sustained 40 Hz paired callbacks keep both ticks at impact '+span,()=>{
 const {counts}=simulate(Array(20).fill(span).flat(),[3])
 assert.deepEqual(counts,Array(20).fill([1,2]).flat())
})

for(const span of [[18,25,32],[17,25,33],[20,23,32]])for(const impact of [[],[3]]){
 test('three part 40 Hz pattern must fit each callback '+span+' latch '+impact,()=>{
  const {counts,tick}=simulate(Array(40).fill(span).flat(),impact)
  assert.equal(tick,180)
  assert.ok(Math.max(...counts)<=2,'three-step burst '+counts.slice(0,12))
 })
}

for(const impact of [[],[3]])test('three callbacks up to two ticks do not produce a three-tick burst '+impact,()=>{
 // Entire integer 40 Hz family, including 16/26/33. The initial contact
 // is at the third tick. Check the quiet steady state after contact too.
 for(let a=10;a<=33;a++)for(let b=10;b<=33;b++){
  const c=75-a-b
  if(c<10||c>33)continue
  const span=[a,b,c],idle=simulate(Array(16).fill(span).flat(),impact)
  assert.ok(Math.max(...idle.counts.slice(6))<=2,span+' bursts '+idle.counts.slice(0,12))
 }
})
