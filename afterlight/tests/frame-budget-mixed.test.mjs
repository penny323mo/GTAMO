import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget} from '../src/render/frame-budget.ts'

function sequence(intervals,cycles,touch=true,automatic=true){
  const b=new FrameBudget(),changes=[]
  b.configure(3,touch,automatic)
  let now=0
  b.sample(now)
  for(let n=0;n<cycles;n++)for(const dt of intervals){
    const old=b.ratio
    const resize=b.sample(now+=dt)
    assert.equal(resize,old!==b.ratio)
    if(resize)changes.push(b.ratio)
  }
  return changes
}

test('alternating 60 and 15 Hz presents just 24 frames a second, even when half are on budget',()=>{
  for(const order of [[1000/60,1000/15],[1000/15,1000/60],[16,67],[67,16]]){
    assert.deepEqual(sequence(order,48),[1.65,1.35,1.1])
  }
})

test('one or two rendered frames between repeated foreground hangs do not mean recovery',()=>{
  for(const order of [[800,200],[200,800],[800,16,16],[16,1500],[750,751]]){
    assert.deepEqual(sequence(order,2),[])
    assert.deepEqual(sequence(order,10),[1.65,1.35,1.1])
  }
})

test('ignore a single outlier on a rounded 30 Hz timeline and do not join separate hangs',()=>{
  const second=Array.from({length:30},(_,i)=>i%3===0?34:33)
  for(const spike of [100,200,740,840,2500]){
    assert.deepEqual(sequence([...second,spike],12),[])
  }
  assert.deepEqual(sequence([16,17,17,16,800,800],8),[])
  assert.deepEqual(sequence([1000/60,50],100),[])
  assert.deepEqual(sequence([1000/60,1000/15],100,true,false),[])
  assert.deepEqual(sequence([1000/60,1000/15],100,false,true),[])
})

test('four or more slow intervals between long foreground hangs do not erase pressure',()=>{
  for(const gap of [800,2000,3000])for(const slow of [
    [50,50,50,50],[80,80,80,80,80],[16,67,16,67],[60,44,60,44,60,44,60,44],
  ]){
    const burst=[gap,...slow]
    assert.deepEqual(sequence(burst,2),[])
    assert.deepEqual(sequence(burst,3),[1.65])
    assert.deepEqual(sequence(burst,12),[1.65,1.35,1.1])
    assert.deepEqual(sequence(burst,12,true,false),[])
    assert.deepEqual(sequence(burst,12,false,true),[])
  }
})

test('four frames back on budget separate isolated interruptions, as do resets',()=>{
  for(const stable of [[33,33,34,33],[16,17,16,17],[34,34,34,34]]){
    assert.deepEqual(sequence([2000,...stable],12),[])
    assert.deepEqual(sequence([2000,50,50,50,50,...stable],12),[])
  }
  assert.deepEqual(sequence([3001,50,50,50,50],12),[])
  assert.deepEqual(sequence([2000,50,50,50,50,2000,50,50,50,50,4000],12),[])
})
