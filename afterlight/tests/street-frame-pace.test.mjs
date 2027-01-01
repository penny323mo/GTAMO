import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/render/frame-budget.ts'
/** A phone: each picture takes so long for the processor, or for so many pixels, whichever is more. */
function phone(cpu,gpuAtFull,seconds,brisk=true){
  const b=new FrameBudget();b.brisk=brisk;b.configure(3,true,true);let t=0;const seen=[]
  while(t<seconds*1000){t+=Math.max(1000/60,cpu,gpuAtFull*(b.ratio/2)**2);b.sample(t);seen.push(b.ratio)}
  return {b,seen,last:seen.slice(-200)}
}
test('between thirty and sixty pictures a second a few pixels are given up, never the sharpness',()=>{
  const old=phone(9,28,20,false),now=phone(9,28,20)
  assert.equal(old.b.ratio,2,'the old rule was content with 36 a second');assert.equal(now.b.ratio,1.5)
  for(const load of [40,90,200])assert.ok(Math.min(...phone(9,load,60).seen)>=1.5,'jagged under '+load)
})
test('when the processor is the slow one the picture is not blurred for nothing',()=>{
  const {seen}=phone(25,8,60);const low=seen.filter(r=>r<1.5).length/seen.length
  assert.ok(low<.12,'blurred '+Math.round(low*100)+'% of the time')
})
test('a phone with room to spare gets every pixel, and does not flicker between sizes',()=>{
  const {last,seen}=phone(8,10,60);assert.ok(last.every(r=>r===2));assert.ok(seen.filter((r,i)=>i&&r!==seen[i-1]).length<=2)
})
