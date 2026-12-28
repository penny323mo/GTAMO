import test from 'node:test'
import assert from 'node:assert/strict'
import {readOptions,storeOptions} from '../src/ui/journey.ts'

async function run(dpr=3,touch=true,auto=true){
  const {FrameBudget}=await import('../src/render/frame-budget.ts')
  const budget=new FrameBudget()
  let now=0
  budget.configure(dpr,touch,auto)
  assert.equal(budget.sample(now),false)
  const changes=[]
  const feed=(ms,n=1)=>{
    for(let i=0;i<n;i++){
      const before=budget.ratio
      const changed=budget.sample(now+=ms)
      assert.equal(changed,budget.ratio!==before,'request a resize only on a real density change')
      if(changed)changes.push(budget.ratio)
    }
    return budget.ratio
  }
  return {budget,feed,changes}
}

test('touch opens at the original capped DPR and stable 30/60/120 or isolated stalls keep it',async()=>{
  const {budget,feed,changes}=await run()
  assert.equal(budget.ratio,2)
  for(const hz of [30,60,120])feed(1000/hz,12*hz)
  for(let i=0;i<240;i++){feed(33,2);feed(34)}
  for(let i=0;i<10;i++){feed(1000/30,32);feed(122);feed(2500)}
  for(let i=0;i<60;i++){feed(1000/60,5);feed(1000/20)}
  assert.deepEqual(changes,[])
})

test('only sustained active touch misses step down, without dropping below the floor',async()=>{
  const {feed,changes}=await run()
  assert.equal(feed(50,19),2)
  assert.equal(feed(50),1.65)
  assert.equal(feed(50,18),1.65)
  assert.equal(feed(50,100),1.1)
  assert.deepEqual(changes,[1.65,1.35,1.1])
  const small=await run(1.5)
  assert.equal(small.feed(80,140),1)
  assert.ok(small.changes.every(r=>r>=1&&r<1.5))
  const slow=await run()
  assert.equal(slow.feed(180,10),1.65)
  const mixed=await run()
  for(let i=0;i<15;i++){mixed.feed(1000/30,2);mixed.feed(50)}
  assert.equal(mixed.budget.ratio,1.65)
})

test('non-touch, reduced native DPR and manual full resolution never adapt',async()=>{
  for(const [dpr,touch,auto] of [[3,false,true],[3,true,false],[1,true,true],[.9,true,true]]){
    const {feed,changes}=await run(dpr,touch,auto)
    assert.equal(feed(50,450),Math.min(2,dpr))
    assert.deepEqual(changes,[])
  }
})

test('resume, gaps, resize and opt-out clear stale pressure, preserving a live setting',async()=>{
  const {budget,feed}=await run()
  feed(50,18);budget.reset()
  assert.equal(feed(50,10),2)
  budget.configure(3,true,true)
  assert.equal(feed(50,18),2)
  feed(1800)
  assert.equal(feed(50,18),2)
  assert.equal(feed(50,4),1.65)
  budget.reset()
  budget.configure(3,true,true)
  assert.equal(feed(50,10),1.65)
  budget.configure(3,true,false)
  assert.equal(budget.ratio,2)
  assert.equal(feed(50,200),2)
  budget.configure(3,true,true)
  assert.equal(feed(50,12),2)
  assert.equal(feed(50,12),1.65)
  budget.configure(1.25,true,true)
  assert.equal(budget.ratio,1.25)
  budget.configure(2,false,true)
  assert.equal(feed(50,200),2)
})

test('return one step only after sustained headroom and avoid rapid retries',async()=>{
  const {feed,changes}=await run()
  assert.equal(feed(50,67),1.1)
  assert.equal(feed(1000/30,360),1.1)
  assert.equal(feed(1000/60,280),1.1)
  assert.equal(feed(1000/30,65),1.1)
  assert.equal(feed(1000/60,270),1.1)
  assert.equal(feed(1000/60,175),1.35)
  assert.equal(feed(50,43),1.1)
  assert.equal(feed(1000/60,460),1.1)
  assert.equal(feed(1000/60,2800),2)
  assert.deepEqual(changes,[1.65,1.35,1.1,1.35,1.1,1.35,1.65,2])
})

test('the existing v1 settings retain an explicit opt-out only and tolerate blocked storage',()=>{
  const basic={time:19.2,rain:1,look:.7}
  const manual={...basic,fullResolution:true}
  const db=new Map(),store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)}
  assert.equal(storeOptions(manual,store),true)
  assert.deepEqual(readOptions(store),manual)
  assert.equal(storeOptions(basic,store),true)
  assert.equal(db.get('gtamo.options.v1'),JSON.stringify(basic))
  assert.deepEqual(readOptions(store),basic)
  for(const fullResolution of ['true',1,false,null]){
    db.set('gtamo.options.v1',JSON.stringify({...basic,fullResolution}))
    assert.deepEqual(readOptions(store),basic)
  }
  assert.equal(storeOptions(manual,{setItem(){throw Error()}}),false)
  assert.deepEqual(readOptions({getItem(){throw Error()}}),{time:15.9,rain:0,look:1})
})

test('three consecutive second-long stalls in active play can still lower one level',async()=>{
  const {budget,feed,changes}=await run()
  assert.equal(feed(2000,2),2)
  assert.equal(feed(2000),1.65)
  assert.equal(feed(900,3),1.35)
  assert.equal(feed(1250,3),1.1)
  assert.equal(feed(2000,10),1.1)
  assert.deepEqual(changes,[1.65,1.35,1.1])
  assert.equal(feed(1000/60,390),1.35)
  budget.configure(3,true,false)
  assert.equal(feed(2000,20),2)
})

test('a foreground delay must not join a hidden interval or a separate isolated delay',async()=>{
  const {budget,feed,changes}=await run()
  for(let i=0;i<7;i++){
    feed(1100,2);budget.reset()
    feed(2200,2);feed(16,5)
    feed(1250,2);feed(4800)
    feed(1000,2);budget.configure(3,true,true)
  }
  assert.equal(budget.ratio,2)
  assert.deepEqual(changes,[])
  for(const [dpr,touch,auto] of [[2,false,true],[2,true,false],[1,true,true]]){
    const fixed=await run(dpr,touch,auto)
    assert.equal(fixed.feed(2000,12),dpr)
    assert.deepEqual(fixed.changes,[])
  }
})
