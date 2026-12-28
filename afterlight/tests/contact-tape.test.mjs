import {test} from 'node:test'
import assert from 'node:assert/strict'
import {timeline,verifyTiming} from '../tools/hero/contact-tape.mjs'

function run(){
 const frames=[],shots=[],punches=[]
 for(let i=0;i<52;i++){
  const frame=3+i,age=(i+Math.trunc(i/7))/60
  const chain=i%9===3&&i<45?(i-3)/9+1:0
  const hit=chain?{id:68,kind:'strike',chain}:null
  frames.push({frame,age,streetPlay:{impact:hit,pose:chain?'strike':null,stage:chain?'active':null,other:{pose:i>44?'down':'guard'}},
    contact:{surface:chain?{gap:.003}:null}})
  shots.push({frame,age,ms:578.45+i*16.6+Math.trunc(i/7)*13,width:669,height:867})
  if(chain)punches.push({id:68,frame,chain,gap:.003})
 }
 return {frames,shots,punches}
}

test('the complete rendered interval keeps its own timestamps, including longer gaps',()=>{
 const r=run(),d=timeline(r)
 assert.equal(d.length,52)
 assert.deepEqual(d.map(t=>t.ms),r.shots.map(s=>Math.round(s.ms-578.45)))
 assert.deepEqual(d.filter(t=>t.chain).map(t=>t.frame),r.punches.map(p=>p.frame))
 // 29.6 ms rounds to 30. The absolute endpoints round independently.
 assert.equal(Math.round(r.shots[7].ms-r.shots[6].ms),30)
 assert.deepEqual([d[6].ms,d[7].ms],[100,129])
 verifyTiming(d,d.map(v=>v.ms/1000))
})
test('one missing contact or one altered draw invalidates the interval',()=>{
 for(const change of [
  r=>r.shots.shift(),r=>r.shots.pop(),r=>r.shots.splice(12,1),
  r=>r.shots[15].frame++,r=>r.frames[11].age+=1/60,r=>r.shots[10].ms=r.shots[9].ms,
  r=>r.shots[26].width=0,r=>r.punches[2].id=13,r=>r.punches[1].frame++,
  r=>r.punches[0].gap=.004,r=>r.punches.pop(),r=>r.frames[12].streetPlay.impact.kind='throw',
  r=>r.frames[21].contact.surface.gap=null,r=>r.frames.forEach(f=>f.streetPlay.other.pose='guard'),
 ]){
  const r=run();change(r);assert.throws(()=>timeline(r),undefined,change.toString())
 }
})
test('reject a 25 fps resample, a cut or a displaced source frame',()=>{
 const d=timeline(run()),a=d.map(t=>t.ms/1000)
 assert.throws(()=>verifyTiming(d,d.map((_,i)=>i/25)))
 assert.throws(()=>verifyTiming(d,a.slice(1)))
 a[20]+=.002
 assert.throws(()=>verifyTiming(d,a))
})
